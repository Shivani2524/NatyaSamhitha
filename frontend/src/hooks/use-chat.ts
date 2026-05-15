"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { QueryResponse, Shloka, ChatMessage } from "@/types";
import { useAppStore } from "@/lib/store";

/**
 * Direct backend URL for streaming — bypasses Next.js rewrite proxy
 * to avoid response buffering in development.
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "";

export function useChat() {
  const { activeSessionId, sessions, addMessageToSession, updateMessageInSession } = useAppStore();
  const [isTyping, setIsTyping] = useState(false);

  const activeSession = activeSessionId ? sessions[activeSessionId] : null;
  const messages = activeSession ? activeSession.messages : [];

  const sendMessage = useCallback(async (query: string, overrideSessionId?: string) => {
    const currentSessionId = overrideSessionId || useAppStore.getState().activeSessionId;
    if (!query.trim() || !currentSessionId) return;

    // Snapshot history before adding the new messages
    const currentSession = useAppStore.getState().sessions[currentSessionId];
    const currentMessages = currentSession ? currentSession.messages : [];
    
    // Convert history for API (skip messages with no content)
    const currentHistory = currentMessages
      .filter((m) => m.content || m.role === "user")
      .map((m) => ({
        role: m.role,
        content: m.role === "user" ? m.content : m.content || "",
      }));

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: query,
    };

    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      isLoading: true,
      slokas: [],
    };

    const store = useAppStore.getState();
    store.addMessageToSession(currentSessionId, userMessage);
    store.addMessageToSession(currentSessionId, assistantMessage);
    setIsTyping(true);

    // Track streamed content outside promises so the fallback can read it
    let streamedContent = "";
    let streamSucceeded = false;

    try {
      const abortController = new AbortController();

      // ── STEP 1: Stream the explanation (direct to FastAPI) ──────────
      try {
        const streamRes = await fetch(`${API_BASE}/api/v1/query/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, history: currentHistory }),
          signal: abortController.signal,
        });

        if (streamRes.ok && streamRes.body) {
          const reader = streamRes.body.getReader();
          const decoder = new TextDecoder("utf-8");
          let done = false;
          let buffer = "";
          let phase: "init" | "shlokas" | "explanation" = "init";

          while (!done) {
            const { value, done: doneReading } = await reader.read();
            done = doneReading;
            if (value) {
              buffer += decoder.decode(value, { stream: true });

              // Phase: waiting for SHLOKAS marker
              if (phase === "init" && buffer.includes("---SHLOKAS---\n")) {
                buffer = buffer.split("---SHLOKAS---\n")[1] || "";
                phase = "shlokas";
              }

              // Phase: accumulate shloka JSON until EXPLANATION marker
              if (phase === "shlokas" && buffer.includes("\n---EXPLANATION---\n")) {
                const parts = buffer.split("\n---EXPLANATION---\n");
                const shlokasJson = parts[0];
                try {
                  const streamedShlokas: Shloka[] = JSON.parse(shlokasJson);
                  // Deduplicate based on text
                  const seen = new Set();
                  const uniqueShlokas = streamedShlokas.filter((s) => {
                    const text = (s.shloka_iast || s.sanskrit || "").trim();
                    if (!text) return true;
                    if (seen.has(text)) return false;
                    seen.add(text);
                    return true;
                  });

                  useAppStore.getState().updateMessageInSession(currentSessionId, assistantMessageId, {
                    slokas: uniqueShlokas,
                  });
                } catch (e) {
                  console.error("Failed to parse streamed shlokas:", e);
                }
                buffer = parts[1] || "";
                phase = "explanation";
              }

              // Phase: stream explanation text as it arrives
              if (phase === "explanation" && buffer.length > 0) {
                streamedContent += buffer;
                useAppStore.getState().updateMessageInSession(currentSessionId, assistantMessageId, {
                  content: streamedContent,
                });
                buffer = "";
              }
            }
          }

          // Flush any remaining buffer after stream ends
          if (phase === "explanation" && buffer.length > 0) {
            streamedContent += buffer;
            useAppStore.getState().updateMessageInSession(currentSessionId, assistantMessageId, {
              content: streamedContent,
            });
          }

          streamSucceeded = streamedContent.length > 0;
        }
      } catch (streamErr: any) {
        if (streamErr.name !== "AbortError") {
          console.error("Stream failed, will fall back to JSON response:", streamErr);
        }
      }

      // ── STEP 2: Fetch structured JSON (sequential — hits Redis cache) ─
      // This runs AFTER streaming completes, so the backend has already
      // cached the result. This call is instant and provides query_id.
      try {
        const res = await fetch(`${API_BASE}/api/v1/query`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, history: currentHistory }),
          signal: abortController.signal,
        });

        if (res.ok) {
          const json: QueryResponse = await res.json();

          const seen = new Set();
          const uniqueJsonShlokas = (json.shlokas || []).filter((s) => {
            const text = (s.shloka_iast || s.sanskrit || "").trim();
            if (!text) return true;
            if (seen.has(text)) return false;
            seen.add(text);
            return true;
          });

          const currentMsg = useAppStore.getState().sessions[currentSessionId]?.messages.find(
            (m) => m.id === assistantMessageId
          );

          useAppStore.getState().updateMessageInSession(currentSessionId, assistantMessageId, {
            // Preserve streamed shlokas if available; else use JSON shlokas
            slokas: currentMsg?.slokas?.length ? currentMsg.slokas : uniqueJsonShlokas,
            // Preserve streamed content if available; else use JSON explanation
            content: streamedContent || json.explanation,
            isLoading: false,
            queryId: json.query_id,
          });
        } else {
          // JSON endpoint failed — finalize with whatever we streamed
          useAppStore.getState().updateMessageInSession(currentSessionId, assistantMessageId, {
            content: streamedContent || "Unable to retrieve a response. Please try again.",
            isLoading: false,
          });
        }
      } catch (jsonErr: any) {
        if (jsonErr.name !== "AbortError") {
          console.error("JSON fallback also failed:", jsonErr);
        }
        // Still finalize with streamed content if we have it
        useAppStore.getState().updateMessageInSession(currentSessionId, assistantMessageId, {
          content: streamedContent || "Unable to retrieve a response. Please try again.",
          isLoading: false,
        });
      }
    } catch (error) {
      console.error("Chat error:", error);
      useAppStore.getState().updateMessageInSession(currentSessionId, assistantMessageId, {
        isLoading: false,
        content: "I apologize, but I encountered an error communicating with the Shastra.",
      });
    } finally {
      setIsTyping(false);
    }
  }, []);

  return { messages, sendMessage, isTyping };
}

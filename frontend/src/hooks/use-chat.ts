"use client";

import { useState, useCallback } from "react";
import type { QueryResponse, Shloka, ChatMessage } from "@/types";
import { useAppStore } from "@/lib/store";
import { getUserId } from "@/lib/user-id";

/**
 * Direct backend URL for streaming — bypasses Next.js rewrite proxy
 * to avoid response buffering in development.
 */
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export function useChat() {
  const { activeSessionId, sessions, addMessageToSession, updateMessageInSession } = useAppStore();
  const [isTyping, setIsTyping] = useState(false);

  const activeSession = activeSessionId ? sessions[activeSessionId] : null;
  const messages = activeSession ? activeSession.messages : [];

  const sendMessage = useCallback(async (query: string, overrideSessionId?: string) => {
    const currentSessionId = overrideSessionId || useAppStore.getState().activeSessionId;
    if (!query.trim() || !currentSessionId) return;

    const store = useAppStore.getState();
    const userId = getUserId();
    const session = store.sessions[currentSessionId];
    const history = session
      ? session.messages
          .filter((m) => !m.isLoading && (m.role === "user" || m.role === "assistant"))
          .map((m) => ({ role: m.role, content: m.content }))
      : [];

    const userMessage: ChatMessage = { id: Date.now().toString(), role: "user", content: query };
    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: ChatMessage = { id: assistantMessageId, role: "assistant", content: "", isLoading: true, slokas: [] };
    store.addMessageToSession(currentSessionId, userMessage);
    store.addMessageToSession(currentSessionId, assistantMessage);
    setIsTyping(true);

    try {
      console.log("[useChat] Sending streaming query to", `${API_BASE}/api/v1/query/stream`);
      const res = await fetch(`${API_BASE}/api/v1/query/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, history, user_id: userId }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        console.error("[useChat] Backend error:", res.status, res.statusText, errText);
        store.updateMessageInSession(currentSessionId, assistantMessageId, {
          content: `Unable to retrieve a response (HTTP ${res.status}). Please ensure the backend is running and try again.`,
          isLoading: false,
        });
        return;
      }

      if (!res.body) {
        // Fallback: non-streaming response (shouldn't happen, but safety net)
        const text = await res.text();
        store.updateMessageInSession(currentSessionId, assistantMessageId, {
          content: text || "No explanation was returned. Please try again.",
          isLoading: false,
        });
        return;
      }

      // Parse the streaming response
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let queryId = "";
      let slokas: Shloka[] = [];
      let explanation = "";
      let currentSection: "query_id" | "shlokas" | "explanation" | "none" = "none";
      let slokasRaw = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process the buffer for section markers
        while (buffer.length > 0) {
          if (currentSection === "none") {
            // Look for first section marker
            const qidIdx = buffer.indexOf("---QUERY_ID---\n");
            const shlIdx = buffer.indexOf("---SHLOKAS---\n");

            if (qidIdx === 0) {
              buffer = buffer.slice("---QUERY_ID---\n".length);
              currentSection = "query_id";
              continue;
            } else if (shlIdx === 0) {
              buffer = buffer.slice("---SHLOKAS---\n".length);
              currentSection = "shlokas";
              continue;
            } else if (qidIdx > 0) {
              // Skip any content before the marker
              buffer = buffer.slice(qidIdx);
              continue;
            } else if (shlIdx > 0) {
              buffer = buffer.slice(shlIdx);
              continue;
            } else {
              // No marker found yet, wait for more data
              break;
            }
          }

          if (currentSection === "query_id") {
            const newlineIdx = buffer.indexOf("\n");
            if (newlineIdx !== -1) {
              queryId = buffer.slice(0, newlineIdx).trim();
              buffer = buffer.slice(newlineIdx + 1);
              currentSection = "none";
              console.log("[useChat] Got query_id:", queryId);
              continue;
            }
            break; // Wait for more data
          }

          if (currentSection === "shlokas") {
            const explIdx = buffer.indexOf("\n---EXPLANATION---\n");
            if (explIdx !== -1) {
              slokasRaw += buffer.slice(0, explIdx);
              buffer = buffer.slice(explIdx + "\n---EXPLANATION---\n".length);
              currentSection = "explanation";

              // Parse shlokas JSON
              try {
                slokas = JSON.parse(slokasRaw);
              } catch (e) {
                console.warn("[useChat] Failed to parse shlokas JSON:", e);
                slokas = [];
              }

              // Update the message with shlokas immediately (before explanation streams)
              store.updateMessageInSession(currentSessionId, assistantMessageId, {
                slokas,
                queryId,
                isLoading: true,
                content: "",
              });

              console.log("[useChat] Got shlokas:", slokas.length, "— now streaming explanation");
              continue;
            } else {
              // Accumulate shlokas JSON
              slokasRaw += buffer;
              buffer = "";
              break;
            }
          }

          if (currentSection === "explanation") {
            // Stream explanation text to UI incrementally
            explanation += buffer;
            buffer = "";

            store.updateMessageInSession(currentSessionId, assistantMessageId, {
              content: explanation,
              slokas,
              queryId,
              isLoading: true,
            });
            break;
          }

          break;
        }
      }

      // Finalize the message
      store.updateMessageInSession(currentSessionId, assistantMessageId, {
        content: explanation || "No explanation was returned. Please try again.",
        slokas,
        queryId,
        isLoading: false,
      });

      console.log("[useChat] Stream complete. Explanation length:", explanation.length);

    } catch (e: any) {
      // AbortError = the request was cancelled (e.g. user navigated away). Suppress silently.
      if (e?.name === "AbortError") {
        console.log("[useChat] Stream request was aborted (navigation)");
        store.updateMessageInSession(currentSessionId, assistantMessageId, {
          content: "",
          isLoading: false,
        });
        return;
      }
      console.error("[useChat] Network/fetch error:", e);
      store.updateMessageInSession(currentSessionId, assistantMessageId, {
        content: "Could not reach the backend. Please check your connection and try again.",
        isLoading: false,
      });
    } finally {
      setIsTyping(false);
    }
  }, []);

  const editMessage = useCallback(async (messageId: string, newQuery: string) => {
    const currentSessionId = useAppStore.getState().activeSessionId;
    if (!newQuery.trim() || !currentSessionId) return;

    const store = useAppStore.getState();
    
    // Capture history before this edited message
    const session = store.sessions[currentSessionId];
    const messageIndex = session ? session.messages.findIndex((m) => m.id === messageId) : -1;
    const historyMessages = messageIndex !== -1 ? session.messages.slice(0, messageIndex) : [];
    const history = historyMessages
      .filter((msg) => !msg.isLoading && (msg.role === "user" || msg.role === "assistant"))
      .map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

    // 1. Truncate session messages up to this user message (inclusive)
    store.truncateSessionMessages(currentSessionId, messageId);
    
    // 2. Update the user message content with the new query
    store.updateMessageInSession(currentSessionId, messageId, { content: newQuery });

    // 3. Create and append a new assistant message placeholder
    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: ChatMessage = { id: assistantMessageId, role: "assistant", content: "", isLoading: true, slokas: [] };
    store.addMessageToSession(currentSessionId, assistantMessage);
    setIsTyping(true);

    try {
      const res = await fetch(`${API_BASE}/api/v1/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: newQuery, history }),
      });
      if (res.ok) {
        const json: QueryResponse = await res.json();
        store.updateMessageInSession(currentSessionId, assistantMessageId, {
          content: json.explanation || "No explanation was returned. Please try again.",
          slokas: json.shlokas || [],
          isLoading: false,
          queryId: json.query_id,
        });
      } else {
        const errText = await res.text().catch(() => "");
        store.updateMessageInSession(currentSessionId, assistantMessageId, {
          content: `Unable to retrieve a response (HTTP ${res.status}). Please ensure the backend is running and try again.`,
          isLoading: false,
        });
      }
    } catch (e) {
      console.error("[useChat] Network/fetch error during edit:", e);
      store.updateMessageInSession(currentSessionId, assistantMessageId, {
        content: "Could not connect to the backend. Please make sure the backend server is running on port 8000.",
        isLoading: false,
      });
    } finally {
      setIsTyping(false);
    }
  }, []);

  return { messages, sendMessage, editMessage, isTyping };
}

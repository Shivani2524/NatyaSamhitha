"use client";

import { useState, useCallback } from "react";
import type { QueryResponse, ChatMessage } from "@/types";
import { useAppStore } from "@/lib/store";

/**
 * Direct backend URL for streaming — bypasses Next.js rewrite proxy
 * to avoid response buffering in development.
 */
const API_BASE = (() => {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  return "http://localhost:8000";
})();

export function useChat() {
  const { activeSessionId, sessions, addMessageToSession, updateMessageInSession } = useAppStore();
  const [isTyping, setIsTyping] = useState(false);

  const activeSession = activeSessionId ? sessions[activeSessionId] : null;
  const messages = activeSession ? activeSession.messages : [];

  const sendMessage = useCallback(async (query: string, overrideSessionId?: string) => {
    const currentSessionId = overrideSessionId || useAppStore.getState().activeSessionId;
    if (!query.trim() || !currentSessionId) return;

    const store = useAppStore.getState();
    const userMessage: ChatMessage = { id: Date.now().toString(), role: "user", content: query };
    const assistantMessageId = (Date.now() + 1).toString();
    const assistantMessage: ChatMessage = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      isLoading: true,
      slokas: [],
    };
    store.addMessageToSession(currentSessionId, userMessage);
    store.addMessageToSession(currentSessionId, assistantMessage);
    setIsTyping(true);

    // Build history from existing messages in the session (exclude the two we just added)
    const currentSession = useAppStore.getState().sessions[currentSessionId];
    const existingMessages = currentSession?.messages || [];
    const history = existingMessages
      .slice(0, -2) // exclude the user+assistant messages we just added
      .map((m) => ({ role: m.role, content: m.content }))
      .filter((m) => m.content); // skip empty assistant placeholders

    try {
      console.log("[useChat] Streaming query to", `${API_BASE}/api/v1/query/stream`);

      const res = await fetch(`${API_BASE}/api/v1/query/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, history }),
      });

      if (!res.ok || !res.body) {
        // Streaming failed — fall back to non-streaming endpoint
        console.warn("[useChat] Stream endpoint failed, falling back to non-streaming");
        const fallbackRes = await fetch(`${API_BASE}/api/v1/query`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, history }),
        });
        if (fallbackRes.ok) {
          const json: QueryResponse = await fallbackRes.json();
          store.updateMessageInSession(currentSessionId, assistantMessageId, {
            content: json.explanation || "No explanation was returned. Please try again.",
            slokas: json.shlokas || [],
            isLoading: false,
            queryId: json.query_id,
          });
        } else {
          const errText = await fallbackRes.text().catch(() => "");
          console.error("[useChat] Fallback error:", fallbackRes.status, errText);
          store.updateMessageInSession(currentSessionId, assistantMessageId, {
            content: `Unable to retrieve a response (HTTP ${fallbackRes.status}). Please ensure the backend is running and try again.`,
            isLoading: false,
          });
        }
        return;
      }

      // ── Parse streaming response ────────────────────────────────────────
      // Strategy: accumulate all chunks into one string, then split on markers.
      // This avoids every line-boundary bug that plagued the previous parser.
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const EXPLANATION_MARKER = "---EXPLANATION---";
      let rawResponse = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        rawResponse += chunk;

        // Live-stream the explanation portion as it arrives so the user sees
        // tokens appearing in real time. Extract whatever comes after the
        // ---EXPLANATION--- marker in the accumulated text so far.
        const explanationMarkerIdx = rawResponse.indexOf(EXPLANATION_MARKER);
        if (explanationMarkerIdx !== -1) {
          const liveExplanation = rawResponse
            .slice(explanationMarkerIdx + EXPLANATION_MARKER.length)
            .trimStart();

          if (liveExplanation) {
            store.updateMessageInSession(currentSessionId, assistantMessageId, {
              content: liveExplanation,
              isLoading: true,
            });
          }
        }
      }

      // ── Parse the fully-accumulated response ───────────────────────────
      const SHLOKA_MARKER = "---SHLOKAS---";

      const shlokaStart = rawResponse.indexOf(SHLOKA_MARKER);
      const explanationStart = rawResponse.indexOf(EXPLANATION_MARKER);

      let parsedSlokas: any[] = [];
      let explanation = "";

      if (shlokaStart !== -1 && explanationStart !== -1) {
        const slokasJson = rawResponse
          .slice(shlokaStart + SHLOKA_MARKER.length, explanationStart)
          .trim();
        explanation = rawResponse
          .slice(explanationStart + EXPLANATION_MARKER.length)
          .trim();

        try {
          parsedSlokas = slokasJson ? JSON.parse(slokasJson) : [];
        } catch (e) {
          console.warn("[useChat] Could not parse shlokas JSON:", e, slokasJson.slice(0, 200));
        }
      } else if (explanationStart !== -1) {
        // No shloka marker — just grab the explanation
        explanation = rawResponse.slice(explanationStart + EXPLANATION_MARKER.length).trim();
      } else {
        // No markers at all — treat the whole response as explanation (graceful fallback)
        explanation = rawResponse.trim();
        console.warn("[useChat] No protocol markers found in response. Raw length:", rawResponse.length);
      }

      console.log("[useChat] Stream complete. Explanation length:", explanation.length, "Slokas:", parsedSlokas.length);

      // Finalize the message
      store.updateMessageInSession(currentSessionId, assistantMessageId, {
        content: explanation || "No explanation was returned. Please try again.",
        slokas: parsedSlokas,
        isLoading: false,
      });

    } catch (e) {
      console.error("[useChat] Network/fetch error:", e);
      store.updateMessageInSession(currentSessionId, assistantMessageId, {
        content: "Could not connect to the backend. Please make sure the backend server is running on port 8000.",
        isLoading: false,
      });
    } finally {
      setIsTyping(false);
    }
  }, []);

  return { messages, sendMessage, isTyping };
}

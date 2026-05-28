"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import type { QueryResponse, Shloka, ChatMessage } from "@/types";
import { useAppStore } from "@/lib/store";

/**
 * Direct backend URL for streaming — bypasses Next.js rewrite proxy
 * to avoid response buffering in development.
 */
const API_BASE = typeof window !== "undefined" ? "" : (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000");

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
    const assistantMessage: ChatMessage = { id: assistantMessageId, role: "assistant", content: "", isLoading: true, slokas: [] };
    store.addMessageToSession(currentSessionId, userMessage);
    store.addMessageToSession(currentSessionId, assistantMessage);
    setIsTyping(true);

    try {
      console.log("[useChat] Sending query to", `${API_BASE}/api/v1/query`);
      const res = await fetch(`${API_BASE}/api/v1/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query, history: [] }),
      });
      if (res.ok) {
        const json: QueryResponse = await res.json();
        console.log("[useChat] Response received, explanation length:", json.explanation?.length ?? 0);
        store.updateMessageInSession(currentSessionId, assistantMessageId, {
          content: json.explanation || "No explanation was returned. Please try again.",
          slokas: json.shlokas || [],
          isLoading: false,
          queryId: json.query_id,
        });
      } else {
        const errText = await res.text().catch(() => "");
        console.error("[useChat] Backend error:", res.status, res.statusText, errText);
        store.updateMessageInSession(currentSessionId, assistantMessageId, {
          content: `Unable to retrieve a response (HTTP ${res.status}). Please ensure the backend is running and try again.`,
          isLoading: false,
        });
      }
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

  const editMessage = useCallback(async (messageId: string, newQuery: string) => {
    const currentSessionId = useAppStore.getState().activeSessionId;
    if (!newQuery.trim() || !currentSessionId) return;

    const store = useAppStore.getState();
    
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
        body: JSON.stringify({ query: newQuery, history: [] }),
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

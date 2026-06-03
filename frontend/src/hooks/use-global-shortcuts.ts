"use client";

import { useEffect, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAppStore } from "@/lib/store";
import { exportChatAsPDF } from "@/lib/export-pdf";

export function useGlobalShortcuts() {
  const router = useRouter();
  const pathname = usePathname();
  const {
    toggleScriptMode,
    toggleSidebar,
    setSidebarOpen,
    sessions,
    activeSessionId,
    userSettings,
    updateUserSettings,
  } = useAppStore();

  const handler = useCallback(
    (e: KeyboardEvent) => {
      if (!e.key) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const key = (e.key ?? "").toLowerCase();

      // Don't intercept if typing in an input/textarea
      const tag = (e.target as HTMLElement)?.tagName;
      const isInput = tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable;

      // ? — shortcuts modal (only when not typing)
      if (key === "?" && !ctrl && !isInput) {
        e.preventDefault();
        window.dispatchEvent(new CustomEvent("toggle-shortcuts-modal"));
        return;
      }

      if (!ctrl) return;

      // Ctrl + N — new chat
      if (key === "n") {
        e.preventDefault();
        router.push("/");
        return;
      }

      // Ctrl + , — open settings
      if (key === ",") {
        e.preventDefault();
        router.push("/settings");
        return;
      }

      // Ctrl + / — toggle script
      if (key === "/") {
        e.preventDefault();
        toggleScriptMode();
        return;
      }

      // Ctrl + D — toggle theme
      if (key === "d" && !shift) {
        e.preventDefault();
        const next = userSettings.theme === "dark" ? "light" : "dark";
        updateUserSettings({ theme: next });
        return;
      }

      // Ctrl + K — focus search bar
      if (key === "k") {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>('[data-search-input]');
        searchInput?.focus();
        return;
      }

      // Ctrl + P — open PDF export modal
      if (key === "p") {
        e.preventDefault();
        const state = useAppStore.getState();
        const sessionId = state.activeSessionId;
        const session = sessionId ? state.sessions[sessionId] : null;
        const hasMessages = session && session.messages && session.messages.length > 0;
        if (!hasMessages) {
          alert("No conversation to export");
        } else {
          window.dispatchEvent(new CustomEvent("open-export-modal", { detail: { sessionId } }));
        }
        return;
      }

      // Ctrl + Shift + F — increase font size
      if (key === "f" && shift) {
        e.preventDefault();
        const sizes = ["small", "medium", "large"] as const;
        const idx = sizes.indexOf(userSettings.fontSize);
        if (idx < sizes.length - 1) updateUserSettings({ fontSize: sizes[idx + 1] });
        return;
      }

      // Ctrl + - — decrease font size
      if (key === "-") {
        e.preventDefault();
        const sizes = ["small", "medium", "large"] as const;
        const idx = sizes.indexOf(userSettings.fontSize);
        if (idx > 0) updateUserSettings({ fontSize: sizes[idx - 1] });
        return;
      }

      // Ctrl + E — export current chat as PDF
      if (key === "e" && !shift) {
        e.preventDefault();
        const state = useAppStore.getState();
        const sessionId = state.activeSessionId;
        const session = sessionId ? state.sessions[sessionId] : null;
        const hasMessages = session && session.messages && session.messages.length > 0;
        if (!hasMessages) {
          alert("No conversation to export");
        } else {
          window.dispatchEvent(new CustomEvent("open-export-modal", { detail: { sessionId } }));
        }
        return;
      }

      // Ctrl + S — save current conversation (prevent browser default)
      if (key === "s" && !shift) {
        e.preventDefault();
        // Conversations auto-save to the store — this just blocks the browser dialog
        return;
      }

      // Ctrl + L — clear chat (future implementation)
      if (key === "l" && !shift) {
        e.preventDefault();
        return;
      }
    },
    [router, toggleScriptMode, userSettings, updateUserSettings]
  );

  // Esc — close sidebar/modal
  const escHandler = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSidebarOpen(false);
      }
    },
    [setSidebarOpen]
  );

  useEffect(() => {
    window.addEventListener("keydown", handler);
    window.addEventListener("keydown", escHandler);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("keydown", escHandler);
    };
  }, [handler, escHandler]);
}

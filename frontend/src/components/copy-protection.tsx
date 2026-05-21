"use client";

import { useEffect } from "react";

/**
 * Anti-Plagiarism Protection Component
 * Blocks keyboard shortcuts for copy, paste, print, and save.
 * Also blocks right-click context menu on protected areas.
 * Mount once in the app shell or providers.
 */
export function CopyProtection() {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!e.key) return;
      const ctrl = e.ctrlKey || e.metaKey;
      const key = (e.key ?? "").toLowerCase();

      // Block Ctrl+P (print) GLOBALLY — redirect to secure PDF export
      if (ctrl && key === "p") {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      // Block Ctrl+Shift+I (DevTools) on production
      if (ctrl && e.shiftKey && key === "i") {
        if (process.env.NODE_ENV === "production") {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }

      // Block Ctrl+U (view source) on production
      if (ctrl && key === "u") {
        if (process.env.NODE_ENV === "production") {
          e.preventDefault();
          e.stopPropagation();
        }
        return;
      }

      // Block Ctrl+C, Ctrl+A, Ctrl+S within protected content areas
      if (ctrl && ["c", "a", "s"].includes(key)) {
        const target = e.target as HTMLElement;
        const isInProtected =
          target.closest(".sacred-content") ||
          target.closest(".ai-response") ||
          target.closest(".manuscript-page");

        if (isInProtected) {
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const isInProtected =
        target.closest(".sacred-content") ||
        target.closest(".ai-response") ||
        target.closest(".manuscript-page");

      if (isInProtected) {
        e.preventDefault();
      }
    };

    // Block drag events on protected content
    const handleDragStart = (e: DragEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest(".sacred-content") ||
        target.closest(".ai-response") ||
        target.closest(".manuscript-page")
      ) {
        e.preventDefault();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("contextmenu", handleContextMenu, true);
    document.addEventListener("dragstart", handleDragStart, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("contextmenu", handleContextMenu, true);
      document.removeEventListener("dragstart", handleDragStart, true);
    };
  }, []);

  return null; // No visual output
}

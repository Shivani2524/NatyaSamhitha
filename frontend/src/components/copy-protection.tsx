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
      // Block: Ctrl+C, Ctrl+A, Ctrl+P, Ctrl+S, Ctrl+Shift+I
      if (
        e.ctrlKey &&
        ["c", "a", "p", "s", "u"].includes(e.key.toLowerCase())
      ) {
        // Only block if the target is within protected content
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

      // Block Ctrl+P (print) globally on results
      if (e.ctrlKey && e.key.toLowerCase() === "p") {
        const isOnResults = window.location.pathname.includes("/results");
        if (isOnResults) {
          e.preventDefault();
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

    document.addEventListener("keydown", handleKeyDown, true);
    document.addEventListener("contextmenu", handleContextMenu, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.removeEventListener("contextmenu", handleContextMenu, true);
    };
  }, []);

  return null; // No visual output
}

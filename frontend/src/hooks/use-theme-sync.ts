"use client";

import { useEffect } from "react";
import { useAppStore } from "@/lib/store";

const FONT_SCALE_MAP: Record<string, string> = {
  small: "0.875",
  medium: "1",
  large: "1.15",
};

/**
 * Syncs the user's theme preference AND font size to the <html> element.
 * - Theme: applies "dark" or "light" class
 * - Font size: sets `data-font-size` attribute and `--font-scale` CSS variable
 * Mount once in the providers.
 */
export function useThemeSync() {
  const theme = useAppStore((s) => s.userSettings.theme);
  const fontSize = useAppStore((s) => s.userSettings.fontSize);
  const updateUserSettings = useAppStore((s) => s.updateUserSettings);

  // Default font size migration: automatically set to medium if small is loaded
  useEffect(() => {
    if (fontSize === "small") {
      updateUserSettings({ fontSize: "medium" });
    }
  }, []);

  // Theme sync
  useEffect(() => {
    const root = document.documentElement;

    function applyTheme(mode: "dark" | "light") {
      root.classList.remove("dark", "light");
      root.classList.add(mode);
      // Also update the meta theme-color for mobile browsers
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) {
        meta.setAttribute("content", mode === "dark" ? "#3B0505" : "#FBF3E4");
      }
    }

    if (theme === "system") {
      const mq = window.matchMedia("(prefers-color-scheme: dark)");
      applyTheme(mq.matches ? "dark" : "light");
      const handler = (e: MediaQueryListEvent) => applyTheme(e.matches ? "dark" : "light");
      mq.addEventListener("change", handler);
      return () => mq.removeEventListener("change", handler);
    } else {
      applyTheme(theme);
    }
  }, [theme]);

  // Font size sync
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-font-size", fontSize);
    root.style.setProperty("--font-scale", FONT_SCALE_MAP[fontSize] || "1");
  }, [fontSize]);
}

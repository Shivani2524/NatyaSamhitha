"use client";

import { motion } from "framer-motion";
import { useAppStore } from "@/lib/store";
import { Languages } from "lucide-react";

/**
 * Script mode toggle button — switches between Devanagari (pure Sanskrit)
 * and IAST (romanized transliteration) display for shlokas.
 */
export function ScriptToggle() {
  const { scriptMode, toggleScriptMode } = useAppStore();

  return (
    <motion.button
      type="button"
      onClick={toggleScriptMode}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      className="
        flex items-center gap-2
        px-3 py-1.5
        rounded-lg
        border border-[var(--gold-royal)]/30
        bg-[var(--glass-gold)]
        text-[0.7rem] font-nav tracking-[0.1em]
        text-[var(--gold-bright)]
        hover:border-[var(--gold-bright)]/50
        hover:bg-[var(--gold-bright)]/10
        transition-all duration-200
        uppercase
      "
      title={`Switch to ${scriptMode === "devanagari" ? "IAST (Romanized)" : "Devanagari (Sanskrit)"}`}
      aria-label={`Currently showing ${scriptMode === "devanagari" ? "Devanagari" : "IAST"}. Click to toggle.`}
    >
      <Languages className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">
        {scriptMode === "devanagari" ? "संस्कृत" : "IAST"}
      </span>
      <span className="sm:hidden">
        {scriptMode === "devanagari" ? "SA" : "IA"}
      </span>
    </motion.button>
  );
}

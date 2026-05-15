"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import { useAppStore } from "@/lib/store";

/**
 * Watches for userSettings changes in the store and shows
 * a brief "Settings saved" toast notification.
 */
export function SettingsToast() {
  const [show, setShow] = useState(false);
  const userSettings = useAppStore((s) => s.userSettings);
  const [initial, setInitial] = useState(true);

  useEffect(() => {
    // Skip the initial mount
    if (initial) {
      setInitial(false);
      return;
    }
    setShow(true);
    const timer = setTimeout(() => setShow(false), 1500);
    return () => clearTimeout(timer);
  }, [
    userSettings.fontSize,
    userSettings.theme,
    userSettings.defaultScript,
    userSettings.dailyShloka,
    userSettings.inlineTranslation,
  ]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          className="fixed bottom-6 right-6 z-[99] flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--gold-royal)]/20 border border-[var(--gold-royal)]/30 backdrop-blur-md shadow-lg"
        >
          <Check className="w-4 h-4 text-green-400" />
          <span className="text-sm font-body text-[var(--gold-pale)]">Settings saved</span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

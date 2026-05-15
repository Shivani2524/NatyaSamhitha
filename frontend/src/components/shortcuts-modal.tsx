"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

const groups = [
  { title: "Chat", items: [["Enter", "Send"], ["Shift+Enter", "New line"], ["Ctrl+Shift+R", "Regenerate"]] },
  { title: "Navigation", items: [["Ctrl+N", "New chat"], ["Ctrl+K", "Search"], ["Alt+←/→", "Prev/Next chat"], ["Esc", "Close"]] },
  { title: "Reading", items: [["Ctrl+/", "Toggle script"], ["Ctrl+B", "Bookmark"], ["Ctrl+Shift+F", "Font ↑"], ["Ctrl+-", "Font ↓"]] },
  { title: "App", items: [["Ctrl+,", "Settings"], ["Ctrl+D", "Theme"], ["Ctrl+S", "Save"], ["Ctrl+E", "Export PDF"], ["?", "This modal"]] },
];

export function ShortcutsModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const toggle = () => setOpen((v) => !v);
    window.addEventListener("toggle-shortcuts-modal", toggle);
    return () => window.removeEventListener("toggle-shortcuts-modal", toggle);
  }, []);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[101] flex items-center justify-center p-4"
          >
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl max-w-lg w-full max-h-[80vh] overflow-y-auto p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-nav text-lg tracking-[0.1em] uppercase text-[var(--gold-bright)]">Keyboard Shortcuts</h2>
                <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg text-[var(--muted-foreground)]/60 hover:text-[var(--foreground)] hover:bg-[var(--accent)] transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              {groups.map((g) => (
                <div key={g.title} className="space-y-2">
                  <h3 className="text-xs text-[var(--gold-royal)] uppercase tracking-[0.2em] font-nav font-semibold">{g.title}</h3>
                  <div className="grid grid-cols-1 gap-1">
                    {g.items.map(([keys, action]) => (
                      <div key={keys} className="flex items-center justify-between px-3 py-2 rounded-lg bg-[var(--accent)]/30">
                        <span className="text-sm text-[var(--muted-foreground)] font-body">{action}</span>
                        <kbd className="px-2 py-0.5 rounded bg-[var(--accent)] text-[var(--gold-pale)] text-xs font-mono border border-[var(--border)]">{keys}</kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              <p className="text-center text-xs text-[var(--muted-foreground)]/50 font-body pt-2">Press <kbd className="px-1 py-0.5 rounded bg-[var(--accent)] text-xs font-mono">?</kbd> or <kbd className="px-1 py-0.5 rounded bg-[var(--accent)] text-xs font-mono">Esc</kbd> to close</p>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

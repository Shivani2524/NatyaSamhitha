"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, FileDown, ShieldCheck, Languages, Check } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { exportChatAsPDF } from "@/lib/export-pdf";

export function ExportPdfModal() {
  const [open, setOpen] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const [options, setOptions] = useState({
    includeDevanagari: true,
    includeEnglish: true,
    addSecurityWatermarks: true,
  });

  const { sessions, userSettings } = useAppStore();

  useEffect(() => {
    const handleOpen = (e: Event) => {
      const customEvent = e as CustomEvent<{ sessionId: string }>;
      setSessionId(customEvent.detail.sessionId);
      setOpen(true);
    };

    window.addEventListener("open-export-modal", handleOpen);
    return () => window.removeEventListener("open-export-modal", handleOpen);
  }, []);

  const handleExport = async () => {
    if (!sessionId || !sessions[sessionId]) return;
    
    setIsExporting(true);
    try {
      const session = sessions[sessionId];
      await exportChatAsPDF(session.messages, session.title, {
        ...options,
        email: userSettings.email || "user@example.com",
      });
      setOpen(false);
    } catch (error) {
      console.error("Failed to export PDF", error);
      // Could show an error toast here
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-[101] flex items-center justify-center p-4"
          >
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-2xl max-w-md w-full p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-nav text-lg tracking-[0.1em] uppercase text-[var(--gold-bright)] flex items-center gap-2">
                  <FileDown className="w-5 h-5" />
                  Advanced Export
                </h2>
                <button
                  onClick={() => !isExporting && setOpen(false)}
                  disabled={isExporting}
                  className="p-1.5 rounded-lg text-[var(--muted-foreground)]/60 hover:text-[var(--foreground)] hover:bg-[var(--accent)] transition-colors disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <p className="text-sm text-[var(--muted-foreground)] font-body">
                  Export this conversation as a secure, high-resolution PDF.
                </p>

                <div className="space-y-3">
                  <label className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--accent)]/10 cursor-pointer hover:bg-[var(--accent)]/30 transition-colors">
                    <div className={`w-5 h-5 rounded-md flex items-center justify-center border ${options.includeDevanagari ? "bg-[var(--gold-bright)] border-[var(--gold-bright)] text-black" : "border-[var(--muted-foreground)]/40"}`}>
                      {options.includeDevanagari && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <input type="checkbox" className="hidden" checked={options.includeDevanagari} onChange={(e) => setOptions(o => ({ ...o, includeDevanagari: e.target.checked }))} />
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-[var(--foreground)]">Include Devanagari</span>
                      <span className="text-xs text-[var(--muted-foreground)]">Render original Sanskrit text</span>
                    </div>
                    <Languages className="w-4 h-4 ml-auto text-[var(--muted-foreground)]/50" />
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--accent)]/10 cursor-pointer hover:bg-[var(--accent)]/30 transition-colors">
                    <div className={`w-5 h-5 rounded-md flex items-center justify-center border ${options.includeEnglish ? "bg-[var(--gold-bright)] border-[var(--gold-bright)] text-black" : "border-[var(--muted-foreground)]/40"}`}>
                      {options.includeEnglish && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <input type="checkbox" className="hidden" checked={options.includeEnglish} onChange={(e) => setOptions(o => ({ ...o, includeEnglish: e.target.checked }))} />
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-[var(--foreground)]">Include English Translation</span>
                      <span className="text-xs text-[var(--muted-foreground)]">Render IAST and English meaning</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--accent)]/10 cursor-pointer hover:bg-[var(--accent)]/30 transition-colors">
                    <div className={`w-5 h-5 rounded-md flex items-center justify-center border ${options.addSecurityWatermarks ? "bg-[var(--gold-bright)] border-[var(--gold-bright)] text-black" : "border-[var(--muted-foreground)]/40"}`}>
                      {options.addSecurityWatermarks && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <input type="checkbox" className="hidden" checked={options.addSecurityWatermarks} onChange={(e) => setOptions(o => ({ ...o, addSecurityWatermarks: e.target.checked }))} />
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-[var(--foreground)]">Security Watermarks</span>
                      <span className="text-xs text-[var(--muted-foreground)]">Embed invisible tracking & anti-OCR noise</span>
                    </div>
                    <ShieldCheck className="w-4 h-4 ml-auto text-[var(--muted-foreground)]/50" />
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => setOpen(false)}
                  disabled={isExporting}
                  className="px-4 py-2 text-sm font-medium text-[var(--foreground)] hover:bg-[var(--accent)] rounded-lg transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleExport}
                  disabled={isExporting || (!options.includeDevanagari && !options.includeEnglish)}
                  className="px-6 py-2 text-sm font-medium bg-[var(--gold-bright)] text-black rounded-lg hover:bg-[var(--gold-royal)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isExporting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                      Generating...
                    </>
                  ) : (
                    "Export PDF"
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

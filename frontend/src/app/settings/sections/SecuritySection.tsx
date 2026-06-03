"use client";

import { ShieldAlert, FileDown, Trash2 } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useState } from "react";

export function SecuritySection() {
  const { sessions } = useAppStore();
  const [confirmClear, setConfirmClear] = useState(false);
  const sessionCount = Object.keys(sessions).length;

  const handleClearAll = () => {
    if (!confirmClear) { setConfirmClear(true); return; }
    // Clear all sessions from store
    Object.keys(sessions).forEach((id) => useAppStore.getState().removeSession(id));
    setConfirmClear(false);
  };

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">Data Security</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Content protection and export settings</p>
      </div>

      {/* Protection Status */}
      <div className="p-5 rounded-xl bg-[var(--gold-royal)]/10 border border-[var(--gold-royal)]/20 space-y-4">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-[var(--gold-bright)]" />
          <h3 className="text-sm font-body font-semibold text-[var(--gold-bright)]">Content Protection Active</h3>
        </div>
        <ul className="space-y-2 text-xs text-[var(--foreground)]/60 font-body pl-8 list-disc">
          <li>Text selection and copy/paste are <span className="text-[var(--gold-pale)]">disabled</span> across the app</li>
          <li>Right-click context menus are <span className="text-[var(--gold-pale)]">blocked</span></li>
          <li>Print (Ctrl+P) is <span className="text-[var(--gold-pale)]">intercepted</span> and redirected to secure PDF export</li>
          <li>Anti-screenshot CSS overlays are <span className="text-[var(--gold-pale)]">active</span></li>
        </ul>
      </div>

      {/* PDF Export */}
      <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-3">
        <div className="flex items-center gap-3">
          <FileDown className="w-5 h-5 text-[var(--gold-bright)]" />
          <h3 className="text-sm font-body font-semibold text-[var(--foreground)]/90">Secure PDF Export</h3>
        </div>
        <p className="text-xs text-[var(--muted-foreground)] font-body">
          Exported PDFs include visible and invisible watermarks with your email and user ID.
          These watermarks are algorithmically designed to resist AI removal and OCR stripping.
        </p>
        <div className="flex gap-2 text-xs text-[var(--muted-foreground)] font-body">
          <span className="px-3 py-1 rounded-full bg-[var(--muted)] border border-[var(--border)]">Page Size: A4</span>
          <span className="px-3 py-1 rounded-full bg-[var(--muted)] border border-[var(--border)]">Watermarked</span>
        </div>
        <button
          onClick={() => {
            const state = useAppStore.getState();
            const sid = state.activeSessionId;
            const session = sid ? state.sessions[sid] : null;
            const hasMessages = session && session.messages && session.messages.length > 0;
            if (!hasMessages) {
              alert("No conversation to export");
            } else {
              window.dispatchEvent(new CustomEvent("open-export-modal", { detail: { sessionId: sid } }));
            }
          }}
          className="mt-2 flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-body border border-[var(--gold-royal)]/30 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/10 transition-colors"
        >
          <FileDown className="w-4 h-4" />
          Export Current Chat
          <span className="ml-auto text-[0.6rem] text-[var(--muted-foreground)] font-nav">Ctrl+E</span>
        </button>
      </div>

      {/* Clear Conversations */}
      <div className="pt-4 border-t border-[var(--border)] space-y-3">
        <h3 className="text-xs text-red-400/70 uppercase tracking-wider font-nav">Data Management</h3>
        <p className="text-xs text-[var(--muted-foreground)] font-body">
          You have <span className="text-[var(--foreground)]/70">{sessionCount}</span> saved conversation{sessionCount !== 1 && "s"}.
        </p>
        <button onClick={handleClearAll}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-body transition-colors ${
            confirmClear
              ? "bg-red-500/20 border border-red-500/40 text-red-400"
              : "border border-red-500/20 text-red-400/70 hover:bg-red-500/10"
          }`}
        >
          <Trash2 className="w-4 h-4" />
          {confirmClear ? "Click again to confirm" : "Clear All Conversations"}
        </button>
      </div>
    </div>
  );
}

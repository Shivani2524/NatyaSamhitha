"use client";
import { AlertTriangle, X } from "lucide-react";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmColor?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Confirmation dialog for destructive admin actions (delete, ban, etc.)
 */
export function ConfirmModal({
  open, title, message, confirmLabel = "Confirm", confirmColor = "var(--admin-red)",
  loading = false, onConfirm, onCancel,
}: ConfirmModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" onClick={onCancel}>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
      <div className="relative w-full max-w-sm rounded-2xl p-6 animate-fade-in admin-overlay-panel"
        onClick={e => e.stopPropagation()}>
        <button onClick={onCancel} className="absolute top-4 right-4 p-1 rounded-lg" style={{ color: "var(--admin-text-dim)" }}>
          <X className="w-4 h-4" />
        </button>
        <div className="flex items-start gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: `${confirmColor}15` }}>
            <AlertTriangle className="w-5 h-5" style={{ color: confirmColor }} />
          </div>
          <div>
            <h3 className="text-sm font-semibold" style={{ color: "var(--admin-text)" }}>{title}</h3>
            <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--admin-text-dim)" }}>{message}</p>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg text-xs font-medium"
            style={{ background: "var(--admin-surface-2)", color: "var(--admin-text-muted)", border: "1px solid var(--admin-border)" }}>
            Cancel
          </button>
          <button onClick={onConfirm} disabled={loading}
            className="px-4 py-2 rounded-lg text-xs font-medium text-white disabled:opacity-50"
            style={{ background: confirmColor }}>
            {loading ? "Processing..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

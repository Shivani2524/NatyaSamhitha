"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { useEffect, useState } from "react";
import { ScrollText, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { motion } from "framer-motion";

interface AuditEntry { id: string; action: string; target_type: string | null; target_id: string | null; details: any; created_at: string; admin_email: string | null; }

const ACTION_COLORS: Record<string, string> = {
  role_change: "#8b5cf6", ban: "#f59e0b", unban: "#22c55e", delete_user: "#ef4444",
  edit_shloka: "#3b82f6", cache_clear: "#06b6d4", export_shlokas: "#d4a020", export_feedback: "#d4a020",
};

export default function AuditLogPage() {
  const { token } = useAdmin();
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), per_page: "20", ...(actionFilter && { action_filter: actionFilter }) });
      const res = await adminFetch(`/audit-log?${q}`, token);
      setLogs(res.logs); setTotal(res.total);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { fetchLogs(); }, [token, page, actionFilter]);

  const totalPages = Math.ceil(total / 20);
  const actions = ["role_change", "ban", "unban", "delete_user", "edit_shloka", "cache_clear", "export_shlokas", "export_feedback"];

  return (
    <motion.div className="flex flex-col" style={{ gap: "24px" }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <div>
        <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>Audit Log</h1>
        <p className="text-sm mt-1" style={{ color: "var(--admin-text-dim)" }}>Complete audit trail of all administrative actions</p>
      </div>

      {/* Filter chips */}
      <div className="flex flex-wrap items-center" style={{ gap: "8px" }}>
        <Filter style={{ width: "16px", height: "16px", color: "var(--admin-text-dim)", marginRight: "4px" }} />
        <button onClick={() => { setActionFilter(""); setPage(1); }}
          className="rounded-full font-medium transition-all cursor-pointer"
          style={{ paddingLeft: "14px", paddingRight: "14px", paddingTop: "6px", paddingBottom: "6px", fontSize: "13px", background: !actionFilter ? "var(--admin-gold-dim)" : "var(--admin-surface)", color: !actionFilter ? "var(--admin-gold)" : "var(--admin-text-dim)", border: "1px solid var(--admin-border)" }}>
          All
        </button>
        {actions.map(a => (
          <button key={a} onClick={() => { setActionFilter(af => af === a ? "" : a); setPage(1); }}
            className="rounded-full font-medium capitalize transition-all cursor-pointer"
            style={{ paddingLeft: "14px", paddingRight: "14px", paddingTop: "6px", paddingBottom: "6px", fontSize: "13px", background: actionFilter === a ? (ACTION_COLORS[a] || "#64748b") + "20" : "var(--admin-surface)", color: actionFilter === a ? ACTION_COLORS[a] || "#94a3b8" : "var(--admin-text-dim)", border: "1px solid var(--admin-border)" }}>
            {a.replace("_", " ")}
          </button>
        ))}
      </div>

      {/* Log entries */}
      <div className="rounded-xl overflow-hidden glass-panel" style={{ border: "1px solid var(--admin-border)" }}>
        <div className="space-y-0">
          {loading ? Array.from({ length: 5 }).map((_, i) => (
            <div key={i} style={{ padding: "16px 20px", borderBottom: "1px solid var(--admin-border)" }}><div className="skeleton h-12" /></div>
          )) : logs.length === 0 ? (
            <div className="text-center flex flex-col items-center justify-center" style={{ padding: "48px 20px" }}>
              <ScrollText style={{ width: "32px", height: "32px", color: "var(--admin-text-dim)", marginBottom: "12px" }} />
              <p style={{ color: "var(--admin-text-dim)", fontSize: "14px" }}>No audit log entries found</p>
            </div>
          ) : logs.map(entry => (
            <div key={entry.id} className="table-row-hover"
              style={{ padding: "16px 20px", display: "flex", alignItems: "start", gap: "16px", borderBottom: "1px solid var(--admin-border)" }}>
              <div className="w-2.5 h-2.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: ACTION_COLORS[entry.action] || "#64748b" }} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-medium capitalize" style={{ color: "var(--admin-text)" }}>{entry.action.replace("_", " ")}</span>
                  {entry.target_type && <span className="text-xs px-2 py-0.5 rounded" style={{ background: "var(--admin-surface-2)", color: "var(--admin-text-dim)" }}>{entry.target_type}</span>}
                </div>
                <p className="text-xs mt-1" style={{ color: "var(--admin-text-muted)" }}>
                  by {entry.admin_email || "unknown"}
                  {entry.target_id && <span> • target: <span className="font-mono">{entry.target_id.substring(0, 12)}...</span></span>}
                </p>
                {entry.details && Object.keys(entry.details).length > 0 && (
                  <p className="text-xs mt-1 font-mono" style={{ color: "var(--admin-text-dim)" }}>{JSON.stringify(entry.details)}</p>
                )}
              </div>
              <span className="text-xs flex-shrink-0" style={{ color: "var(--admin-text-dim)" }}>{new Date(entry.created_at).toLocaleString()}</span>
            </div>
          ))}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3" style={{ borderTop: "1px solid var(--admin-border)" }}>
            <span className="text-xs" style={{ color: "var(--admin-text-dim)" }}>Page {page} of {totalPages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

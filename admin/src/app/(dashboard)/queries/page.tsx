"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { useEffect, useState } from "react";
import { Search, ChevronLeft, ChevronRight, AlertTriangle, Clock, ThumbsDown, TrendingUp } from "lucide-react";
import { motion } from "framer-motion";

interface QueryLog { id: string; query_text: string; response_preview: string; model_used: string; latency_ms: number; feedback: number | null; created_at: string; user_id: string | null; user_email: string | null; }
interface FlaggedData { slow_queries: number; negative_feedback: number; empty_responses: number; }

export default function QueriesPage() {
  const { token } = useAdmin();
  const [queries, setQueries] = useState<QueryLog[]>([]);
  const [popular, setPopular] = useState<{ query_text: string; count: number }[]>([]);
  const [flagged, setFlagged] = useState<FlaggedData>({ slow_queries: 0, negative_feedback: 0, empty_responses: 0 });
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), per_page: "20", ...(search && { search }), ...(filter && { filter_type: filter }) });
      const [qRes, pRes, fRes] = await Promise.all([
        adminFetch(`/queries?${q}`, token), adminFetch("/queries/popular", token), adminFetch("/queries/flagged", token),
      ]);
      setQueries(qRes.queries); setTotal(qRes.total); setPopular(pRes.popular); setFlagged(fRes);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, [token, page, filter]);

  const totalPages = Math.ceil(total / 20);

  return (
    <motion.div className="flex flex-col" style={{ gap: "24px" }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>Query Monitor</h1>

      {/* Flag cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: "Slow Queries (>5s)", value: flagged.slow_queries, icon: Clock, color: "#f59e0b", filterKey: "slow" },
          { label: "Negative Feedback", value: flagged.negative_feedback, icon: ThumbsDown, color: "#ef4444", filterKey: "negative" },
          { label: "Empty Responses", value: flagged.empty_responses, icon: AlertTriangle, color: "#f97316", filterKey: "empty" },
        ].map(c => (
          <button key={c.label} onClick={() => { setFilter(f => f === c.filterKey ? "" : c.filterKey); setPage(1); }}
            className="rounded-xl text-left transition-all gold-glow-hover flex flex-col cursor-pointer"
            style={{ 
              padding: "20px", 
              gap: "12px", 
              background: filter === c.filterKey ? `${c.color}15` : "var(--admin-surface)", 
              border: `1px solid ${filter === c.filterKey ? c.color + "40" : "var(--admin-border)"}` 
            }}>
            <div className="flex items-center" style={{ gap: "8px" }}>
              <c.icon style={{ width: "16px", height: "16px", color: c.color }} />
              <span style={{ color: "var(--admin-text-dim)", fontSize: "13px", fontWeight: "500" }}>{c.label}</span>
            </div>
            <p style={{ color: "var(--admin-text)", fontSize: "28px", fontWeight: "700", lineHeight: 1 }}>{c.value}</p>
          </button>
        ))}
      </div>

      {/* Search + Filters */}
      <div className="flex gap-2 flex-wrap">
        <form onSubmit={e => { e.preventDefault(); setPage(1); fetchAll(); }} className="relative flex-1 max-w-xl">
          <Search className="absolute" style={{ left: "16px", top: "50%", transform: "translateY(-50%)", width: "18px", height: "18px", color: "var(--admin-text-dim)", pointerEvents: "none" }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search queries..."
            className="w-full rounded-xl outline-none"
            style={{ paddingLeft: "48px", paddingRight: "18px", paddingTop: "12px", paddingBottom: "12px", background: "var(--admin-surface)", border: "1px solid var(--admin-border)", color: "var(--admin-text)", fontSize: "15px" }} />
        </form>
        <button onClick={() => { setFilter(f => f === "today" ? "" : "today"); setPage(1); }}
          className="font-medium"
          style={{ paddingLeft: "18px", paddingRight: "18px", paddingTop: "12px", paddingBottom: "12px", borderRadius: "12px", fontSize: "14px", cursor: "pointer", background: filter === "today" ? "var(--admin-gold-dim)" : "var(--admin-surface)", color: filter === "today" ? "var(--admin-gold)" : "var(--admin-text-dim)", border: "1px solid var(--admin-border)" }}>
          Today Only
        </button>
      </div>

      {/* Table */}
      <div className="rounded-xl overflow-hidden glass-panel" >
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid var(--admin-border)" }}>
              {["Query", "User", "Latency", "Feedback", "Model", "Time"].map(h => (
                <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? Array.from({ length: 5 }).map((_, i) => (
              <tr key={i}><td colSpan={6} className="px-4 py-3"><div className="skeleton h-5" /></td></tr>
            )) : queries.map(q => (
              <tr key={q.id} className="table-row-hover" style={{ borderBottom: "1px solid var(--admin-border)" }}>
                <td className="px-4 py-3 max-w-[300px] truncate" style={{ color: "var(--admin-text)" }}>{q.query_text}</td>
                <td className="px-4 py-3 text-xs" style={{ color: q.user_email ? "var(--admin-text-muted)" : "var(--admin-text-dim)" }}>
                  {q.user_email ? q.user_email : q.user_id ? `Anon (${q.user_id.substring(0, 8)})` : <span style={{ color: "var(--admin-text-dim)" }}>—</span>}
                </td>
                <td className="px-4 py-3 font-mono text-xs" style={{ color: (q.latency_ms || 0) > 5000 ? "var(--admin-red)" : "var(--admin-green)" }}>
                  {q.latency_ms != null ? `${(q.latency_ms / 1000).toFixed(1)}s` : "—"}
                </td>
                <td className="px-4 py-3">
                  {q.feedback === 1 ? "👍" : q.feedback === -1 ? "👎" : <span style={{ color: "var(--admin-text-dim)" }}>—</span>}
                </td>
                <td className="px-4 py-3 text-xs" style={{ color: "var(--admin-text-muted)" }}>{q.model_used || "—"}</td>
                <td className="px-4 py-3 text-xs" style={{ color: "var(--admin-text-dim)" }}>{new Date(q.created_at).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3" style={{ borderTop: "1px solid var(--admin-border)" }}>
            <span className="text-xs" style={{ color: "var(--admin-text-dim)" }}>Page {page} of {totalPages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        )}
      </div>

      {/* Popular queries sidebar */}
      {popular.length > 0 && (
        <div className="rounded-xl p-5 glass-panel" >
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2" style={{ color: "var(--admin-text)" }}>
            <TrendingUp className="w-4 h-4" style={{ color: "var(--admin-gold)" }} /> Most Popular Queries
          </h3>
          <div className="space-y-2">
            {popular.slice(0, 5).map((p, i) => (
              <div key={i} className="flex items-center gap-3 py-1.5">
                <span className="text-xs font-mono w-6 text-right" style={{ color: "var(--admin-gold)" }}>{p.count}×</span>
                <span className="text-sm truncate" style={{ color: "var(--admin-text-muted)" }}>{p.query_text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

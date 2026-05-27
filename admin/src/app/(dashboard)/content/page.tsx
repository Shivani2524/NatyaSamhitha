"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { hasPermission } from "@/lib/permissions";
import { useEffect, useState } from "react";
import { BookOpen, Search, ChevronLeft, ChevronRight, Edit3, X, Save, FileText, RefreshCw, Sparkles, Star } from "lucide-react";
import { ConfirmModal } from "@/components/ConfirmModal";
import { motion, AnimatePresence } from "framer-motion";

interface Shloka { id: string; shloka_index: string; chapter: string; category: string; sanskrit_preview: string; iast_preview: string; translation_preview: string; created_at: string; }
interface ShlokaDetail { id: string; shloka_index: string; sanskrit: string; shloka_iast: string; transliteration: string; translation: string; explanation: string; application: string; chapter: string; category: string; }
interface Doc { id: string; title: string; source_type: string; source_path: string; created_at: string; shloka_count: number; }
interface QualityScore { id: string; shloka_index: number; chapter: string | null; score: number; stars: number; issues: string[]; }

export default function ContentPage() {
  const { token, user } = useAdmin();
  const [tab, setTab] = useState<"shlokas" | "documents" | "quality">("shlokas");
  const [shlokas, setShlokas] = useState<Shloka[]>([]);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ShlokaDetail | null>(null);
  const [saving, setSaving] = useState(false);
  const [reEmbedding, setReEmbedding] = useState(false);
  const [chapters, setChapters] = useState<string[]>([]);
  const [chapter, setChapter] = useState("");

  // Quality scan state
  const [qualityScores, setQualityScores] = useState<QualityScore[]>([]);
  const [qualityLoading, setQualityLoading] = useState(false);
  const [qualityAvg, setQualityAvg] = useState({ score: 0, stars: 0 });

  const fetchShlokas = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const q = new URLSearchParams({ page: String(page), per_page: "25", ...(search && { search }), ...(chapter && { chapter }) });
      const res = await adminFetch(`/shlokas?${q}`, token);
      setShlokas(res.shlokas); setTotal(res.total);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const fetchDocs = async () => {
    if (!token) return;
    setLoading(true);
    try { const res = await adminFetch("/documents", token); setDocs(res.documents); } catch (e) { console.error(e); }
    setLoading(false);
  };

  const fetchChapters = async () => {
    if (!token) return;
    try { const res = await adminFetch("/shlokas/chapters", token); setChapters(res.chapters); } catch (e) { console.error(e); }
  };

  useEffect(() => { fetchChapters(); }, [token]);
  useEffect(() => {
    if (tab === "shlokas") fetchShlokas();
    else if (tab === "documents") fetchDocs();
  }, [token, page, tab]);

  const handleSearchSubmit = (e: React.FormEvent) => { e.preventDefault(); setPage(1); fetchShlokas(); };

  const openEdit = async (id: string) => {
    try {
      const detail = await adminFetch<ShlokaDetail>(`/shlokas/${id}`, token);
      setEditing(detail);
    } catch (e: any) { alert("Failed to load: " + e.message); }
  };

  const handleSave = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await adminFetch(`/shlokas/${editing.id}`, token, { method: "PUT", body: JSON.stringify(editing) });
      setEditing(null); fetchShlokas();
    } catch (e: any) { alert("Save failed: " + e.message); }
    setSaving(false);
  };

  const handleReEmbed = async () => {
    if (!editing) return;
    setReEmbedding(true);
    try {
      await adminFetch(`/shlokas/${editing.id}/embed`, token, { method: "POST" });
      alert("✅ Embedding regenerated successfully!");
    } catch (e: any) { alert("Re-embed failed: " + e.message); }
    setReEmbedding(false);
  };

  const handleQualityScan = async () => {
    setQualityLoading(true);
    try {
      const res = await adminFetch("/quality/scan", token, { method: "POST", body: JSON.stringify({ limit: 100 }) });
      setQualityScores(res.scores);
      setQualityAvg({ score: res.average_score, stars: res.average_stars });
    } catch (e: any) { alert("Scan failed: " + e.message); }
    setQualityLoading(false);
  };

  const totalPages = Math.ceil(total / 25);
  const canEdit = user && hasPermission(user.role, "admin");

  return (
    <motion.div className="flex flex-col" style={{ gap: "24px" }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <div>
        <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>Content Management</h1>
        <p className="text-sm mt-1" style={{ color: "var(--admin-text-dim)" }}>Manage shlokas, documents, and content quality</p>
      </div>

      {/* Tabs */}
      <div className="flex rounded-xl w-fit glass-panel" style={{ gap: "6px", padding: "4px" }}>
        {([
          { key: "shlokas", label: "Shlokas", icon: BookOpen },
          { key: "documents", label: "Documents", icon: FileText },
          { key: "quality", label: "Quality", icon: Sparkles },
        ] as const).map(t => (
          <button key={t.key} onClick={() => { setTab(t.key as any); setPage(1); }}
            className="font-medium transition-all flex items-center cursor-pointer"
            style={{ 
              paddingLeft: "16px", 
              paddingRight: "16px", 
              paddingTop: "8px", 
              paddingBottom: "8px", 
              borderRadius: "8px",
              gap: "8px",
              fontSize: "14px",
              background: tab === t.key ? "var(--admin-gold-dim)" : "transparent", 
              color: tab === t.key ? "var(--admin-gold)" : "var(--admin-text-dim)" 
            }}>
            <t.icon className="flex-shrink-0" style={{ width: "16px", height: "16px" }} />
            {t.label}
          </button>
        ))}
      </div>

      {tab === "shlokas" && (
        <>
          {/* Filters */}
          <div className="flex gap-2 flex-wrap">
            <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
              <Search className="absolute" style={{ left: "12px", top: "50%", transform: "translateY(-50%)", width: "16px", height: "16px", color: "var(--admin-text-dim)", pointerEvents: "none" }} />
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search shlokas..."
                className="w-full rounded-xl text-sm outline-none"
                style={{ paddingLeft: "40px", paddingRight: "16px", paddingTop: "10px", paddingBottom: "10px", background: "var(--admin-surface)", border: "1px solid var(--admin-border)", color: "var(--admin-text)" }} />
            </form>
            <select value={chapter} onChange={e => { setChapter(e.target.value); setPage(1); setTimeout(fetchShlokas, 0); }}
              className="px-3 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: "var(--admin-surface)", border: "1px solid var(--admin-border)", color: "var(--admin-text)" }}>
              <option value="">All Chapters</option>
              {chapters.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Table */}
          <div className="rounded-xl overflow-hidden glass-panel" >
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: "1px solid var(--admin-border)" }}>
                  {["Index", "Chapter", "Sanskrit", "Translation", ""].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)" }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}><td colSpan={5} className="px-4 py-3"><div className="skeleton h-5" /></td></tr>
                )) : shlokas.map(s => (
                  <tr key={s.id} className="table-row-hover cursor-pointer" onClick={() => openEdit(s.id)}
                    style={{ borderBottom: "1px solid var(--admin-border)" }}>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--admin-gold)" }}>{s.shloka_index}</td>
                    <td className="px-4 py-3" style={{ color: "var(--admin-text-muted)" }}>{s.chapter || "—"}</td>
                    <td className="px-4 py-3 max-w-[250px] truncate" style={{ color: "var(--admin-text)" }}>{s.sanskrit_preview || "—"}</td>
                    <td className="px-4 py-3 max-w-[300px] truncate" style={{ color: "var(--admin-text-muted)" }}>{s.translation_preview || "—"}</td>
                    <td className="px-4 py-3"><Edit3 className="w-4 h-4" style={{ color: "var(--admin-text-dim)" }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3" style={{ borderTop: "1px solid var(--admin-border)" }}>
                <span className="text-xs" style={{ color: "var(--admin-text-dim)" }}>Page {page} of {totalPages} • {total} total</span>
                <div className="flex gap-1">
                  <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}><ChevronLeft className="w-4 h-4" /></button>
                  <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}><ChevronRight className="w-4 h-4" /></button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "documents" && (
        <div className="rounded-xl overflow-hidden glass-panel" >
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--admin-border)" }}>
                {["Title", "Type", "Shlokas", "Ingested"].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={4} className="px-4 py-3"><div className="skeleton h-5" /></td></tr>
                : docs.map(d => (
                  <tr key={d.id} className="table-row-hover" style={{ borderBottom: "1px solid var(--admin-border)" }}>
                    <td className="px-4 py-3 font-medium" style={{ color: "var(--admin-text)" }}>{d.title || d.source_path}</td>
                    <td className="px-4 py-3" style={{ color: "var(--admin-text-muted)" }}>{d.source_type || "pdf"}</td>
                    <td className="px-4 py-3 font-mono" style={{ color: "var(--admin-gold)" }}>{d.shloka_count}</td>
                    <td className="px-4 py-3" style={{ color: "var(--admin-text-muted)" }}>{new Date(d.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Quality Scan Tab */}
      {tab === "quality" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold" style={{ color: "var(--admin-text)" }}>Content Quality Analysis</h3>
              <p className="text-xs mt-1" style={{ color: "var(--admin-text-dim)" }}>Scan shlokas for completeness, consistency, and translation quality</p>
            </div>
            <button onClick={handleQualityScan} disabled={qualityLoading || !canEdit}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, #d4a020, #b8860b)", color: "#0a0f1e" }}>
              {qualityLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {qualityLoading ? "Scanning..." : "Run Quality Scan"}
            </button>
          </div>

          {qualityScores.length > 0 && (
            <>
              {/* Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-xl p-5 glass-panel" >
                  <p className="text-xs uppercase tracking-wider mb-1" style={{ color: "var(--admin-text-dim)" }}>Scanned</p>
                  <p className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>{qualityScores.length}</p>
                </div>
                <div className="rounded-xl p-5 glass-panel" >
                  <p className="text-xs uppercase tracking-wider mb-1" style={{ color: "var(--admin-text-dim)" }}>Avg Score</p>
                  <p className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>{qualityAvg.score}/100</p>
                </div>
                <div className="rounded-xl p-5 glass-panel" >
                  <p className="text-xs uppercase tracking-wider mb-1" style={{ color: "var(--admin-text-dim)" }}>Avg Rating</p>
                  <p className="text-2xl font-bold flex items-center gap-1" style={{ color: "var(--admin-gold)" }}>
                    {qualityAvg.stars.toFixed(1)} <Star className="w-5 h-5 fill-current" />
                  </p>
                </div>
              </div>

              {/* Results table */}
              <div className="rounded-xl overflow-hidden glass-panel" >
                <table className="w-full text-sm">
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--admin-border)" }}>
                      {["Index", "Chapter", "Score", "Stars", "Issues"].map(h => (
                        <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {qualityScores.map(q => (
                      <tr key={q.id} className="table-row-hover" style={{ borderBottom: "1px solid var(--admin-border)" }}>
                        <td className="px-4 py-3 font-mono text-xs" style={{ color: "var(--admin-gold)" }}>{q.shloka_index}</td>
                        <td className="px-4 py-3" style={{ color: "var(--admin-text-muted)" }}>{q.chapter || "—"}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--admin-border)" }}>
                              <div className="h-full rounded-full" style={{
                                width: `${q.score}%`,
                                background: q.score >= 75 ? "var(--admin-green)" : q.score >= 50 ? "var(--admin-amber)" : "var(--admin-red)"
                              }} />
                            </div>
                            <span className="text-xs font-mono" style={{ color: "var(--admin-text-muted)" }}>{q.score}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className="w-3 h-3 inline" style={{
                              color: i < q.stars ? "var(--admin-gold)" : "var(--admin-border)",
                              fill: i < q.stars ? "var(--admin-gold)" : "none",
                            }} />
                          ))}
                        </td>
                        <td className="px-4 py-3 text-xs" style={{ color: "var(--admin-red)" }}>
                          {q.issues.length > 0 ? q.issues.join(", ") : <span style={{ color: "var(--admin-green)" }}>All good</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {!qualityLoading && qualityScores.length === 0 && (
            <div className="rounded-xl p-12 text-center glass-panel" >
              <Sparkles className="w-8 h-8 mx-auto mb-3" style={{ color: "var(--admin-text-dim)" }} />
              <p className="text-sm" style={{ color: "var(--admin-text-dim)" }}>Click "Run Quality Scan" to analyze content quality</p>
            </div>
          )}
        </div>
      )}

      {/* Edit Modal */}
      <AnimatePresence>
        {editing && (
          <motion.div className="fixed inset-0 z-50 flex items-center justify-center p-4"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setEditing(null)}>
            <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" />
            <motion.div className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl p-6"
              initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              onClick={e => e.stopPropagation()}
              style={{ background: "var(--admin-overlay-bg)", border: "1px solid var(--admin-border)" }}>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-lg font-bold" style={{ color: "var(--admin-text)" }}>Edit Shloka</h2>
                <button onClick={() => setEditing(null)}><X className="w-5 h-5" style={{ color: "var(--admin-text-dim)" }} /></button>
              </div>
              <div className="space-y-4">
                {(["sanskrit", "shloka_iast", "transliteration", "translation", "explanation", "application"] as const).map(field => (
                  <div key={field}>
                    <label className="block text-xs font-medium uppercase tracking-wider mb-1.5" style={{ color: "var(--admin-text-dim)" }}>{field.replace("_", " ")}</label>
                    <textarea value={(editing as any)[field] || ""} onChange={e => setEditing({ ...editing, [field]: e.target.value })}
                      rows={field === "explanation" || field === "application" ? 4 : 2}
                      className="w-full px-3 py-2 rounded-lg text-sm outline-none resize-y"
                      style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text)" }} />
                  </div>
                ))}
                <div className="flex gap-2 pt-2 flex-wrap">
                  <button onClick={handleSave} disabled={saving}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-50"
                    style={{ background: "linear-gradient(135deg, #d4a020, #b8860b)", color: "#0a0f1e" }}>
                    <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Changes"}
                  </button>
                  {canEdit && (
                    <button onClick={handleReEmbed} disabled={reEmbedding}
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium disabled:opacity-50"
                      style={{ background: "rgba(59,130,246,0.1)", color: "#60a5fa", border: "1px solid rgba(59,130,246,0.2)" }}>
                      <RefreshCw className={`w-4 h-4 ${reEmbedding ? "animate-spin" : ""}`} />
                      {reEmbedding ? "Re-embedding..." : "Re-embed Vector"}
                    </button>
                  )}
                  <button onClick={() => setEditing(null)} className="px-5 py-2.5 rounded-xl text-sm"
                    style={{ color: "var(--admin-text-muted)", border: "1px solid var(--admin-border)" }}>Cancel</button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

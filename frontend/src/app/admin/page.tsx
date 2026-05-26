"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BookOpen, MessageSquare, ThumbsUp, Trash2, RefreshCw, Activity, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

interface Stats {
  total_shlokas: number;
  total_feedback: number;
  approval_rate: number;
}

interface FeedbackEntry {
  query_id: string;
  feedback: number;
  created_at: string;
}

const API = (() => {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL;
  if (typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  return "http://localhost:8000";
})();

export default function AdminPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [feedback, setFeedback] = useState<FeedbackEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [user, setUser] = useState<any>(null);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) { router.push("/login?redirect=/admin"); return; }
      const role = data.user.app_metadata?.role;
      if (role !== "admin") { router.push("/"); return; }
      setUser(data.user);
    });
  }, [router, supabase.auth]);

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const token = session?.access_token;
      if (!token) return;
      const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
      try {
        const [statsRes, fbRes] = await Promise.all([
          fetch(`${API}/api/v1/admin/stats`, { headers }),
          fetch(`${API}/api/v1/admin/feedback`, { headers }),
        ]);
        if (statsRes.ok) setStats(await statsRes.json());
        if (fbRes.ok) { const d = await fbRes.json(); setFeedback(d.feedback || []); }
      } catch (e) { console.error("Admin fetch error:", e); }
      setLoading(false);
    };
    fetchData();
  }, [user, supabase.auth]);

  const handleClearCache = async () => {
    setClearing(true);
    const { data: { session } } = await supabase.auth.getSession();
    try {
      await fetch(`${API}/api/v1/admin/cache/clear`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session?.access_token}` },
      });
    } catch (e) { console.error(e); }
    setClearing(false);
  };

  if (loading || !user) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[var(--gold-royal)] animate-spin" />
      </div>
    );
  }

  const cardClass = "glass-card rounded-2xl p-6 border border-[var(--gold-royal)]/20 shadow-lg";

  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-8">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl text-gradient-gold">Admin Dashboard</h1>
            <p className="font-body text-sm text-[var(--gold-royal)]/60 mt-1">Platform management &amp; analytics</p>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-900/30 border border-emerald-500/30">
            <Activity className="w-3 h-3 text-emerald-400" />
            <span className="text-xs font-nav text-emerald-400">ONLINE</span>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cardClass}>
            <div className="flex items-center gap-3 mb-2">
              <BookOpen className="w-5 h-5 text-[var(--gold-bright)]" />
              <span className="font-nav text-[0.6rem] tracking-[0.12em] uppercase text-[var(--gold-royal)]/70">Total Shlokas</span>
            </div>
            <p className="font-display text-3xl text-[var(--gold-bright)]">{stats?.total_shlokas?.toLocaleString() || "—"}</p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={cardClass}>
            <div className="flex items-center gap-3 mb-2">
              <MessageSquare className="w-5 h-5 text-[var(--gold-bright)]" />
              <span className="font-nav text-[0.6rem] tracking-[0.12em] uppercase text-[var(--gold-royal)]/70">Total Feedback</span>
            </div>
            <p className="font-display text-3xl text-[var(--gold-bright)]">{stats?.total_feedback?.toLocaleString() || "—"}</p>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={cardClass}>
            <div className="flex items-center gap-3 mb-2">
              <ThumbsUp className="w-5 h-5 text-[var(--gold-bright)]" />
              <span className="font-nav text-[0.6rem] tracking-[0.12em] uppercase text-[var(--gold-royal)]/70">Approval Rate</span>
            </div>
            <p className="font-display text-3xl text-[var(--gold-bright)]">{stats?.approval_rate ?? "—"}%</p>
          </motion.div>
        </div>

        {/* Cache Management */}
        <div className={cardClass}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-nav text-xs tracking-[0.12em] uppercase text-[var(--gold-bright)] mb-1">Cache Management</h2>
              <p className="font-body text-xs text-[var(--gold-royal)]/60">Clear the Redis query cache to force fresh responses.</p>
            </div>
            <button onClick={handleClearCache} disabled={clearing} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-900/30 border border-red-500/30 text-red-300 text-xs font-nav tracking-widest uppercase hover:bg-red-900/50 transition-all disabled:opacity-50">
              {clearing ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              Clear Cache
            </button>
          </div>
        </div>

        {/* Feedback Log */}
        <div className={cardClass}>
          <h2 className="font-nav text-xs tracking-[0.12em] uppercase text-[var(--gold-bright)] mb-4">Recent Feedback</h2>
          {feedback.length === 0 ? (
            <p className="font-body text-sm text-[var(--gold-royal)]/50">No feedback entries yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--gold-royal)]/15">
                    <th className="text-left py-2 px-3 font-nav text-[0.6rem] tracking-widest uppercase text-[var(--gold-royal)]/60">Query ID</th>
                    <th className="text-center py-2 px-3 font-nav text-[0.6rem] tracking-widest uppercase text-[var(--gold-royal)]/60">Rating</th>
                    <th className="text-right py-2 px-3 font-nav text-[0.6rem] tracking-widest uppercase text-[var(--gold-royal)]/60">Time</th>
                  </tr>
                </thead>
                <tbody>
                  {feedback.slice(0, 20).map((fb, i) => (
                    <tr key={i} className="border-b border-[var(--gold-royal)]/10 hover:bg-[var(--gold-royal)]/5 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-xs text-[var(--text-cream)]/70 truncate max-w-[200px]">{fb.query_id}</td>
                      <td className="py-2.5 px-3 text-center">{fb.feedback === 1 ? "👍" : "👎"}</td>
                      <td className="py-2.5 px-3 text-right font-body text-xs text-[var(--gold-royal)]/50">{fb.created_at ? new Date(fb.created_at).toLocaleString() : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

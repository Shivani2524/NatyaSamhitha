"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { useEffect, useState, useRef } from "react";
import {
  BookOpen, FileText, Users, UserCheck, Search, TrendingUp,
  ThumbsUp, Zap, RefreshCw, Trash2, Download, Plus, Radio,
} from "lucide-react";
import { useRealtime } from "@/hooks/useRealtime";
import { motion } from "framer-motion";
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from "recharts";

interface DashboardData {
  stats: Record<string, number>;
  query_trend: { date: string; count: number }[];
  feedback_trend: { date: string; positive: number; negative: number }[];
  recent_activity: {
    queries: { text: string; time: string }[];
    feedback: { query_id: string; feedback: number; time: string }[];
  };
}

const STAT_CARDS = [
  { key: "shlokas", label: "Total Shlokas", icon: BookOpen, color: "#d4a020" },
  { key: "documents", label: "Documents", icon: FileText, color: "#3b82f6" },
  { key: "users", label: "Registered Users", icon: Users, color: "#8b5cf6" },
  { key: "active_today", label: "Active Today", icon: UserCheck, color: "#22c55e" },
  { key: "total_queries", label: "Total Queries", icon: Search, color: "#f59e0b" },
  { key: "queries_today", label: "Queries Today", icon: TrendingUp, color: "#06b6d4" },
  { key: "approval_rate", label: "Satisfaction %", icon: ThumbsUp, color: "#22c55e", suffix: "%" },
  { key: "total_feedback", label: "Total Feedback", icon: Zap, color: "#ec4899" },
];

function AnimatedNumber({ value, suffix = "" }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<number | undefined>(undefined);

  useEffect(() => {
    const duration = 800;
    const start = Date.now();
    const from = 0;
    const animate = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(from + (value - from) * eased));
      if (progress < 1) ref.current = requestAnimationFrame(animate);
    };
    ref.current = requestAnimationFrame(animate);
    return () => { if (ref.current) cancelAnimationFrame(ref.current); };
  }, [value]);

  return <>{display.toLocaleString()}{suffix}</>;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function DashboardPage() {
  const { token } = useAdmin();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const { events: realtimeEvents, connected: rtConnected } = useRealtime();

  const fetchData = async () => {
    if (!token) return;
    try {
      const res = await adminFetch<DashboardData>("/dashboard", token);
      setData(res);
    } catch (e) {
      console.error("Dashboard fetch failed:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [token]);

  const handleClearCache = async () => {
    if (!confirm("Clear all cached queries?")) return;
    setClearing(true);
    try {
      await adminFetch("/cache/clear", token, { method: "POST" });
      alert("Cache cleared successfully");
    } catch (e: any) {
      alert("Failed: " + e.message);
    } finally {
      setClearing(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="skeleton h-72 rounded-xl" />
          <div className="skeleton h-72 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <motion.div className="space-y-6" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>Dashboard</h1>
          <p className="text-sm mt-1" style={{ color: "var(--admin-text-dim)" }}>Platform overview and analytics</p>
        </div>
        <button onClick={fetchData}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all hover:opacity-80"
          style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text-muted)" }}>
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {STAT_CARDS.map((card, i) => (
          <div key={card.key}
            className={`rounded-xl p-6 animate-fade-in delay-${i + 1} glass-panel glass-panel-interactive`}>
            <div className="flex items-center justify-between mb-4">
              <span className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)" }}>{card.label}</span>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${card.color}15` }}>
                <card.icon className="w-5 h-5" style={{ color: card.color }} />
              </div>
            </div>
            <p className="text-3xl font-bold animate-count-up mt-1" style={{ color: "var(--admin-text)" }}>
              <AnimatedNumber value={data.stats[card.key] || 0} suffix={card.suffix} />
            </p>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Query Volume Chart */}
        <div className="rounded-xl p-6 animate-fade-in delay-5 glass-panel">
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--admin-text)" }}>Query Volume (30 days)</h3>
          {data.query_trend.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={data.query_trend}>
                <defs>
                  <linearGradient id="queryGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d4a020" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#d4a020" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={v => v.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                <Tooltip contentStyle={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="count" stroke="#d4a020" fill="url(#queryGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center" style={{ color: "var(--admin-text-dim)" }}>
              <p className="text-sm">No query data yet — queries will appear after users start searching.</p>
            </div>
          )}
        </div>

        {/* Feedback Chart */}
        <div className="rounded-xl p-6 animate-fade-in delay-6 glass-panel">
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--admin-text)" }}>Feedback Sentiment (30 days)</h3>
          {data.feedback_trend.length > 0 ? (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={data.feedback_trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={v => v.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                <Tooltip contentStyle={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="positive" fill="#22c55e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="negative" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[220px] flex items-center justify-center" style={{ color: "var(--admin-text-dim)" }}>
              <p className="text-sm">No feedback trend data yet.</p>
            </div>
          )}
        </div>
      </div>

      {/* Live Feed */}
      <div className="rounded-xl p-6 animate-fade-in delay-7 glass-panel">
        <div className="flex items-center gap-3 mb-4">
          <Radio className="w-5 h-5" style={{ color: rtConnected ? "var(--admin-green)" : "var(--admin-red)" }} />
          <h3 className="text-sm font-semibold" style={{ color: "var(--admin-text)" }}>Live Feed</h3>
          <div className={`w-2.5 h-2.5 rounded-full ${rtConnected ? "animate-pulse" : ""}`}
            style={{ background: rtConnected ? "var(--admin-green)" : "var(--admin-red)" }} />
          <span className="text-xs ml-auto" style={{ color: "var(--admin-text-dim)" }}>{rtConnected ? "Connected" : "Reconnecting..."}</span>
        </div>
        <div className="space-y-2 max-h-40 overflow-y-auto">
          {realtimeEvents.length > 0 ? realtimeEvents.map(evt => (
            <motion.div key={evt.id} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-2 py-1.5 text-xs">
              <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: evt.type === "query" ? "var(--admin-blue)" : "var(--admin-green)" }} />
              <span className="flex-1 truncate" style={{ color: "var(--admin-text-muted)" }}>{evt.text}</span>
              <span className="text-[10px] flex-shrink-0" style={{ color: "var(--admin-text-dim)" }}>{timeAgo(evt.time)}</span>
            </motion.div>
          )) : (
            <p className="text-xs py-3 text-center" style={{ color: "var(--admin-text-dim)" }}>
              {rtConnected ? "Listening for events..." : "Connecting to realtime..."}
            </p>
          )}
        </div>
      </div>

      {/* Activity + Quick Actions row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Activity */}
        <div className="lg:col-span-2 rounded-xl p-6 animate-fade-in delay-7 glass-panel">
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--admin-text)" }}>Recent Activity</h3>
          <div className="space-y-3 max-h-52 overflow-y-auto">
            {[...(data.recent_activity.queries || []).map(q => ({
              type: "query" as const, text: `"${q.text}"`, time: q.time
            })), ...(data.recent_activity.feedback || []).map(f => ({
              type: "feedback" as const, text: f.feedback === 1 ? "👍 Positive feedback" : "👎 Negative feedback", time: f.time
            }))]
              .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
              .slice(0, 8)
              .map((item, i) => (
                <div key={i} className="flex items-center gap-3 py-1.5">
                  <div className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                    style={{ background: item.type === "query" ? "var(--admin-blue)" : item.text.includes("👍") ? "var(--admin-green)" : "var(--admin-red)" }} />
                  <span className="text-sm flex-1 truncate" style={{ color: "var(--admin-text-muted)" }}>{item.text}</span>
                  <span className="text-xs flex-shrink-0" style={{ color: "var(--admin-text-dim)" }}>{timeAgo(item.time)}</span>
                </div>
              ))}
            {(data.recent_activity.queries?.length || 0) + (data.recent_activity.feedback?.length || 0) === 0 && (
              <p className="text-sm py-4 text-center" style={{ color: "var(--admin-text-dim)" }}>No recent activity</p>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="rounded-xl p-6 animate-fade-in delay-8 glass-panel">
          <h3 className="text-sm font-semibold mb-5" style={{ color: "var(--admin-text)" }}>Quick Actions</h3>
          <div className="space-y-3">
            <button onClick={handleClearCache} disabled={clearing}
              className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-medium transition-all hover:opacity-80 disabled:opacity-50"
              style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text-muted)" }}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "rgba(244,63,94,0.1)" }}>
                <Trash2 className="w-4 h-4" style={{ color: "var(--admin-red)" }} />
              </div>
              {clearing ? "Clearing..." : "Clear Cache"}
            </button>
            <button onClick={fetchData}
              className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-medium transition-all hover:opacity-80"
              style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text-muted)" }}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "rgba(14,165,233,0.1)" }}>
                <RefreshCw className="w-4 h-4" style={{ color: "var(--admin-blue)" }} />
              </div>
              Refresh Dashboard
            </button>
            <a href="/content"
              className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-medium transition-all hover:opacity-80"
              style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text-muted)" }}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
                <Plus className="w-4 h-4" style={{ color: "var(--admin-green)" }} />
              </div>
              Manage Content
            </a>
            <button onClick={async () => {
              try {
                const blob = await adminFetch("/export/shlokas", token, { method: "POST" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a"); a.href = url; a.download = "shlokas_export.csv"; a.click();
              } catch (e: any) { alert("Export failed: " + e.message); }
            }}
              className="w-full flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-medium transition-all hover:opacity-80"
              style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text-muted)" }}>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "var(--admin-gold-dim)" }}>
                <Download className="w-4 h-4" style={{ color: "var(--admin-gold)" }} />
              </div>
              Export Shlokas CSV
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

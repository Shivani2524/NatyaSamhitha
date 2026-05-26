"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { useEffect, useState } from "react";
import { ThumbsUp, ThumbsDown, TrendingUp, MessageSquare, Download } from "lucide-react";
import { motion } from "framer-motion";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, PieChart, Pie, Cell } from "recharts";

interface Summary { total: number; positive: number; negative: number; net_satisfaction: number; }
interface TrendItem { date: string; positive: number; negative: number; }

export default function FeedbackPage() {
  const { token } = useAdmin();
  const [summary, setSummary] = useState<Summary>({ total: 0, positive: 0, negative: 0, net_satisfaction: 0 });
  const [trend, setTrend] = useState<TrendItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    Promise.all([
      adminFetch<Summary>("/feedback/summary", token),
      adminFetch<{ trend: TrendItem[] }>("/feedback/trend", token),
    ]).then(([s, t]) => { setSummary(s); setTrend(t.trend); }).finally(() => setLoading(false));
  }, [token]);

  const pieData = [
    { name: "Positive", value: summary.positive, color: "#22c55e" },
    { name: "Negative", value: summary.negative, color: "#ef4444" },
  ].filter(d => d.value > 0);

  const handleExport = async () => {
    try {
      const blob = await adminFetch("/export/feedback", token, { method: "POST" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "feedback_export.csv"; a.click();
    } catch (e: any) { alert("Export failed: " + e.message); }
  };

  if (loading) return <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}</div>;

  return (
    <motion.div className="flex flex-col" style={{ gap: "24px" }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>Feedback Analytics</h1>
          <p className="text-sm mt-1" style={{ color: "var(--admin-text-dim)" }}>User sentiment and satisfaction metrics</p>
        </div>
        <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium"
          style={{ background: "var(--admin-gold-dim)", color: "var(--admin-gold)", border: "1px solid rgba(212,160,32,0.2)" }}>
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { label: "Total Feedback", value: summary.total, icon: MessageSquare, color: "#8b5cf6" },
          { label: "Positive", value: summary.positive, icon: ThumbsUp, color: "#22c55e" },
          { label: "Negative", value: summary.negative, icon: ThumbsDown, color: "#ef4444" },
          { label: "Net Satisfaction", value: `${summary.net_satisfaction}%`, icon: TrendingUp, color: summary.net_satisfaction >= 0 ? "#22c55e" : "#ef4444" },
        ].map(c => (
          <div key={c.label} className="rounded-xl animate-fade-in glass-panel flex flex-col"
            style={{ padding: "20px", gap: "12px" }}>
            <div className="flex items-center" style={{ gap: "8px" }}>
              <c.icon style={{ width: "16px", height: "16px", color: c.color }} />
              <span style={{ color: "var(--admin-text-dim)", fontSize: "11px", fontWeight: "600", textTransform: "uppercase", letterSpacing: "0.05em" }}>{c.label}</span>
            </div>
            <p style={{ color: "var(--admin-text)", fontSize: "28px", fontWeight: "700", lineHeight: 1 }}>{typeof c.value === "number" ? c.value.toLocaleString() : c.value}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-xl p-5 glass-panel" >
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--admin-text)" }}>Feedback Trend (30 days)</h3>
          {trend.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={v => v.slice(5)} />
                <YAxis tick={{ fontSize: 10, fill: "#64748b" }} />
                <Tooltip contentStyle={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }} />
                <Bar dataKey="positive" fill="#22c55e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="negative" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <p className="text-sm py-12 text-center" style={{ color: "var(--admin-text-dim)" }}>No feedback trend data yet</p>}
        </div>

        <div className="rounded-xl p-5 glass-panel" >
          <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--admin-text)" }}>Sentiment Breakdown</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={4}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#111827", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <p className="text-sm py-12 text-center" style={{ color: "var(--admin-text-dim)" }}>No feedback data yet</p>}
          <div className="flex justify-center gap-6 mt-2">
            {pieData.map(d => (
              <div key={d.name} className="flex items-center gap-2 text-xs" style={{ color: "var(--admin-text-muted)" }}>
                <div className="w-2.5 h-2.5 rounded-full" style={{ background: d.color }} />
                {d.name} ({d.value})
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

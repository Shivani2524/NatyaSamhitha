"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { useEffect, useState } from "react";
import { Activity, Database, Server, Cpu, RefreshCw, Trash2, Shield } from "lucide-react";
import { motion } from "framer-motion";

interface HealthData { [service: string]: { status: string; message: string; } }

export default function SystemPage() {
  const { token } = useAdmin();
  const [health, setHealth] = useState<HealthData>({});
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);

  const fetchHealth = async () => {
    if (!token) return;
    setLoading(true);
    try { setHealth(await adminFetch("/system/health", token)); } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { fetchHealth(); }, [token]);

  const handleClearCache = async () => {
    if (!confirm("Clear all cached queries?")) return;
    setClearing(true);
    try { await adminFetch("/cache/clear", token, { method: "POST" }); alert("Cache cleared!"); } catch (e: any) { alert("Failed: " + e.message); }
    setClearing(false);
  };

  const serviceIcons: Record<string, typeof Database> = { database: Database, redis: Server, supabase: Shield, llm_api: Cpu, backend: Activity };
  const statusColor = (s: string) => s === "healthy" ? "var(--admin-green)" : s === "unhealthy" ? "var(--admin-red)" : "var(--admin-amber)";

  return (
    <motion.div className="flex flex-col" style={{ gap: "24px" }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>System Health</h1>
          <p className="text-sm mt-1" style={{ color: "var(--admin-text-dim)" }}>Infrastructure status and operations</p>
        </div>
        <button onClick={fetchHealth} className="p-2 rounded-lg" style={{ color: "var(--admin-text-dim)" }}><RefreshCw className="w-4 h-4" /></button>
      </div>

      {/* Health cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" style={{ gap: "16px" }}>
        {loading ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)
          : Object.entries(health).map(([service, info]) => {
            const Icon = serviceIcons[service] || Activity;
            return (
              <div key={service} className="rounded-xl gold-glow-hover animate-fade-in glass-panel flex flex-col"
                style={{ padding: "20px", gap: "10px" }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center" style={{ gap: "8px" }}>
                    <Icon className="w-5 h-5" style={{ color: statusColor(info.status) }} />
                    <span className="text-sm font-semibold capitalize" style={{ color: "var(--admin-text)" }}>{service.replace("_", " ")}</span>
                  </div>
                  <div className={`w-3 h-3 rounded-full ${info.status === "healthy" ? "pulse-healthy" : ""}`}
                    style={{ background: statusColor(info.status) }} />
                </div>
                <div>
                  <p className="text-xs capitalize font-medium" style={{ color: statusColor(info.status) }}>{info.status}</p>
                  <p className="text-xs mt-1 truncate" style={{ color: "var(--admin-text-dim)" }}>{info.message}</p>
                </div>
              </div>
            );
          })}
      </div>

      {/* Operations */}
      <div className="rounded-xl glass-panel" style={{ padding: "20px" }}>
        <h3 className="text-sm font-semibold" style={{ color: "var(--admin-text)", marginBottom: "16px" }}>Operations</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2" style={{ gap: "16px" }}>
          <button onClick={handleClearCache} disabled={clearing}
            className="flex items-center rounded-xl text-sm text-left transition-all hover:opacity-80 disabled:opacity-50"
            style={{ padding: "16px", gap: "12px", background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.15)", color: "var(--admin-text)", cursor: "pointer" }}>
            <Trash2 className="w-5 h-5 flex-shrink-0" style={{ color: "var(--admin-red)" }} />
            <div>
              <p className="font-medium">{clearing ? "Clearing..." : "Clear Query Cache"}</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--admin-text-dim)" }}>Remove all cached query responses</p>
            </div>
          </button>
          <button onClick={fetchHealth}
            className="flex items-center rounded-xl text-sm text-left transition-all hover:opacity-80"
            style={{ padding: "16px", gap: "12px", background: "rgba(59,130,246,0.05)", border: "1px solid rgba(59,130,246,0.15)", color: "var(--admin-text)", cursor: "pointer" }}>
            <RefreshCw className="w-5 h-5 flex-shrink-0" style={{ color: "var(--admin-blue)" }} />
            <div>
              <p className="font-medium">Refresh Health Check</p>
              <p className="text-xs mt-0.5" style={{ color: "var(--admin-text-dim)" }}>Re-run all service health checks</p>
            </div>
          </button>
        </div>
      </div>
    </motion.div>
  );
}

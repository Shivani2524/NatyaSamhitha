"use client";
import { type LucideIcon } from "lucide-react";
import { useEffect, useState, useRef } from "react";

interface StatCardProps {
  label: string;
  value: number;
  suffix?: string;
  icon: LucideIcon;
  color: string;
  trend?: { value: number; label: string };
}

/**
 * Animated stat card with count-up animation and optional trend indicator.
 */
export function StatCard({ label, value, suffix = "", icon: Icon, color, trend }: StatCardProps) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<number | undefined>(undefined);

  useEffect(() => {
    const duration = 800;
    const start = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.floor(eased * value));
      if (progress < 1) ref.current = requestAnimationFrame(animate);
    };
    ref.current = requestAnimationFrame(animate);
    return () => { if (ref.current) cancelAnimationFrame(ref.current); };
  }, [value]);

  return (
    <div className="rounded-xl p-5 animate-fade-in glass-panel glass-panel-interactive">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-4 h-4" style={{ color }} />
        <span className="text-xs uppercase tracking-wider" style={{ color: "var(--admin-text-dim)" }}>{label}</span>
      </div>
      <p className="text-3xl font-bold tabular-nums" style={{ color: "var(--admin-text)" }}>
        {display.toLocaleString()}{suffix}
      </p>
      {trend && (
        <p className="text-xs mt-1.5 flex items-center gap-1"
          style={{ color: trend.value >= 0 ? "var(--admin-green)" : "var(--admin-red)" }}>
          {trend.value >= 0 ? "↑" : "↓"} {Math.abs(trend.value)}% {trend.label}
        </p>
      )}
    </div>
  );
}

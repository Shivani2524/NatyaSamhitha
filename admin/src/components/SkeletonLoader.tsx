"use client";

interface SkeletonLoaderProps {
  lines?: number;
  type?: "card" | "table-row" | "stat";
  className?: string;
}

/**
 * Shimmer skeleton loader for loading states.
 */
export function SkeletonLoader({ lines = 3, type = "card", className = "" }: SkeletonLoaderProps) {
  if (type === "stat") {
    return (
      <div className={`rounded-xl p-5 glass-panel ${className}`}>
        <div className="skeleton h-3 w-20 mb-3" />
        <div className="skeleton h-8 w-24" />
      </div>
    );
  }

  if (type === "table-row") {
    return (
      <div className={`flex items-center gap-4 px-4 py-3 ${className}`}
        style={{ borderBottom: "1px solid var(--admin-border)" }}>
        <div className="skeleton h-4 w-1/3" />
        <div className="skeleton h-4 w-16" />
        <div className="skeleton h-4 w-20" />
        <div className="skeleton h-4 w-24 ml-auto" />
      </div>
    );
  }

  return (
    <div className={`rounded-xl p-5 space-y-3 glass-panel ${className}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <div key={i} className="skeleton h-4" style={{ width: `${70 + Math.random() * 30}%` }} />
      ))}
    </div>
  );
}

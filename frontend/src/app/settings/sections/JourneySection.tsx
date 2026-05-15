"use client";

import { useAppStore } from "@/lib/store";
import { MessageSquare, BookOpen, Clock } from "lucide-react";

export function JourneySection() {
  const { sessions, savedItems } = useAppStore();
  const sessionCount = Object.keys(sessions).length;
  const totalMessages = Object.values(sessions).reduce((sum, s) => sum + s.messages.length, 0);
  const savedCount = savedItems.length;

  const stats = [
    { icon: BookOpen, label: "Shlokas Explored", value: String(Math.floor(totalMessages / 2)), color: "var(--gold-bright)" },
    { icon: MessageSquare, label: "Conversations", value: String(sessionCount), color: "var(--peacock-blue)" },
    { icon: Clock, label: "Saved Items", value: String(savedCount), color: "var(--orange-muted)" },
  ];

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">My Journey</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Your exploration progress</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] text-center space-y-2">
              <Icon className="w-6 h-6 mx-auto" style={{ color: stat.color }} />
              <p className="text-2xl font-nav font-bold text-[var(--foreground)]/90">{stat.value}</p>
              <p className="text-xs text-[var(--muted-foreground)] font-body">{stat.label}</p>
            </div>
          );
        })}
      </div>

      {/* Topics - placeholder */}
      <div className="p-5 rounded-xl bg-[var(--card)] border border-[var(--border)] space-y-4">
        <h3 className="text-sm font-body font-semibold text-[var(--foreground)]/80">Topics Explored</h3>
        {sessionCount === 0 ? (
          <p className="text-xs text-[var(--muted-foreground)] font-body text-center py-4">Start exploring to see your topic breakdown here</p>
        ) : (
          <div className="space-y-3">
            {Object.values(sessions).slice(0, 5).map((session) => (
              <div key={session.id} className="flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-xs text-[var(--foreground)]/70 font-body truncate capitalize">{session.title}</p>
                </div>
                <span className="text-[10px] text-[var(--muted-foreground)] font-body">{session.messages.length} msgs</span>
                <div className="w-20 h-1.5 rounded-full bg-[var(--muted)] overflow-hidden">
                  <div className="h-full rounded-full bg-[var(--gold-royal)]"
                    style={{ width: `${Math.min(100, (session.messages.length / Math.max(totalMessages, 1)) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

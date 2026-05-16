"use client";
import { useEffect, useState, useRef, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface RealtimeEvent {
  id: string;
  type: "query" | "feedback";
  text: string;
  time: string;
  data: any;
}

/**
 * Hook to subscribe to Supabase Realtime changes on specified tables.
 * Returns a live event feed (most recent first, capped at `maxEvents`).
 */
export function useRealtime(tables: string[] = ["query_logs", "feedback_log"], maxEvents = 20) {
  const [events, setEvents] = useState<RealtimeEvent[]>([]);
  const [connected, setConnected] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const addEvent = useCallback((event: RealtimeEvent) => {
    setEvents(prev => [event, ...prev].slice(0, maxEvents));
  }, [maxEvents]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase.channel("admin-realtime");

    tables.forEach(table => {
      channel.on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table },
        (payload) => {
          const row = payload.new as any;
          const event: RealtimeEvent = {
            id: row.id || `${table}-${Date.now()}`,
            type: table === "query_logs" ? "query" : "feedback",
            text: table === "query_logs"
              ? (row.query_text || "New query").substring(0, 100)
              : `Feedback: ${row.feedback === 1 ? "👍" : "👎"}`,
            time: row.created_at || new Date().toISOString(),
            data: row,
          };
          addEvent(event);
        }
      );
    });

    channel.subscribe((status) => {
      setConnected(status === "SUBSCRIBED");
    });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tables.join(","), addEvent]);

  return { events, connected };
}

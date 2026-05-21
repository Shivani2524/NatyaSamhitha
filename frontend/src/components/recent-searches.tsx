"use client";

import { motion } from "framer-motion";
import { Clock, X } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { useRouter } from "next/navigation";

export function RecentSearches() {
  const router = useRouter();
  const { recentSearches, clearRecentSearches, removeRecentSearch } = useAppStore();

  if (recentSearches.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.5, duration: 0.4 }}
      className="w-full max-w-lg"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-xs font-semibold text-[var(--text-muted-gold)] uppercase tracking-wider">
          Recent Searches
        </h2>
        <button
          type="button"
          onClick={clearRecentSearches}
          className="text-xs text-[var(--text-muted-gold)]/60 hover:text-[var(--gold-royal)] transition-colors cursor-pointer"
          aria-label="Clear recent searches"
        >
          Clear
        </button>
      </div>
      <ul className="space-y-1" role="list">
        {recentSearches.slice(0, 5).map((search, index) => (
          <motion.li
            key={`${search.query}-${search.timestamp}`}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.05 * index }}
            className="group relative"
          >
            <button
              type="button"
              onClick={() =>
                router.push(`/results?q=${encodeURIComponent(search.query)}`)
              }
              className="
                flex items-center gap-3 w-full
                px-3 py-2.5 rounded-xl
                text-left text-sm text-[var(--text-cream)]/70
                hover:bg-[var(--accent)]/30 hover:text-[var(--text-cream)]
                transition-colors duration-200
                cursor-pointer
                focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-royal)]
              "
            >
              <Clock className="w-3.5 h-3.5 text-[var(--text-muted-gold)]/50 flex-shrink-0" />
              <span className="truncate pr-6">{search.query}</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                removeRecentSearch(search.query);
              }}
              className="
                absolute top-1/2 -translate-y-1/2 right-2 p-1.5 rounded-md text-[var(--text-muted-gold)]/50
                hover:text-red-400 hover:bg-[var(--accent)]/50 opacity-0 group-hover:opacity-100
                transition-all duration-200 z-10
              "
              aria-label="Delete recent search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.li>
        ))}
      </ul>
    </motion.div>
  );
}

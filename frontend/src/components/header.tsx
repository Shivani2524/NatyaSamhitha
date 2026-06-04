"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import { useAppStore } from "@/lib/store";

interface HeaderProps {
  showBack?: boolean;
  backUrl?: string;
  title?: string;
}

export function Header({ showBack = false, backUrl = "/", title }: HeaderProps) {
  const sidebarOpen = useAppStore((s) => s.sidebarOpen);

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`
        sticky top-0 z-50
        flex items-center gap-3
        py-3.5 pr-4 transition-all duration-300
        bg-[var(--background)]/95 backdrop-blur-md
        border-b border-[var(--gold-royal)]/15
        ${!sidebarOpen ? "pl-20" : "pl-4"}
      `}
    >
      {showBack && (
        <Link
          href={backUrl}
          className="
            p-2 -ml-2 rounded-xl
            text-[var(--gold-royal)] hover:text-[var(--gold-bright)]
            hover:bg-[var(--glass-gold)]
            transition-all duration-300
            focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-bright)]/50
          "
          aria-label="Go back"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
      )}

      {/* Nataraja icon (subtle SVG) */}
      <div className="flex items-center gap-2">
        <span className="font-serif text-xl md:text-2xl font-semibold text-[var(--foreground)] tracking-wide">
          {title || "Natya Samhita"}
        </span>
      </div>
    </motion.header>
  );
}

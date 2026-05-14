"use client";

import { Menu } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { Sidebar } from "@/components/sidebar";

export function AppShell({ children }: { children: React.ReactNode }) {
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);

  return (
    <>
      {/* Sidebar */}
      <Sidebar />

      {/* Hamburger menu button — fixed top-left */}
      <button
        onClick={toggleSidebar}
        className="
          fixed top-4 left-4 z-30
          flex items-center justify-center
          w-10 h-10 rounded-xl
          bg-[var(--sidebar)]/80 backdrop-blur-md
          border border-[var(--sidebar-border)]
          shadow-md shadow-black/20
          text-[var(--text-muted-gold)] hover:text-[var(--gold-royal)]
          hover:bg-[var(--sidebar)] hover:border-[var(--gold-royal)]/40
          transition-all duration-200
          cursor-pointer
          focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-royal)]
        "
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Main content */}
      {children}
    </>
  );
}

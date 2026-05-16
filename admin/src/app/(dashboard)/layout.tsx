"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { hasPermission, getRoleLabel } from "@/lib/permissions";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard, Users, BookOpen, Search, MessageSquare,
  Settings, ScrollText, Shield, LogOut, ChevronLeft, Loader2, Menu, X, Command,
} from "lucide-react";
import { useState, useEffect, useCallback } from "react";

const NAV_ITEMS = [
  { href: "/", icon: LayoutDashboard, label: "Overview", minRole: "moderator" as const },
  { href: "/users", icon: Users, label: "Users", minRole: "moderator" as const },
  { href: "/content", icon: BookOpen, label: "Content", minRole: "moderator" as const },
  { href: "/queries", icon: Search, label: "Queries", minRole: "moderator" as const },
  { href: "/feedback", icon: MessageSquare, label: "Feedback", minRole: "moderator" as const },
  { href: "/system", icon: Settings, label: "System", minRole: "admin" as const },
  { href: "/logs", icon: ScrollText, label: "Audit Log", minRole: "super_admin" as const },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAdmin();
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  // Cmd+K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setCmdOpen(prev => !prev);
      }
      if (e.key === "Escape") setCmdOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--admin-bg)" }}>
        <Loader2 className="w-8 h-8 animate-spin" style={{ color: "var(--admin-gold)" }} />
      </div>
    );
  }

  if (!user) {
    router.replace("/login");
    return null;
  }

  return (
    <div className="min-h-screen flex" style={{ background: "var(--admin-bg)" }}>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} glass-panel`}
        style={{ borderRight: "1px solid var(--admin-border)", borderTop: "none", borderBottom: "none", borderLeft: "none" }}>

        {/* Logo */}
        <div className="flex items-center gap-3 px-5 py-5" style={{ borderBottom: "1px solid var(--admin-border)" }}>
          <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: "var(--admin-gold-dim)" }}>
            <Shield className="w-5 h-5" style={{ color: "var(--admin-gold)" }} />
          </div>
          <div>
            <h1 className="text-sm font-bold" style={{ color: "var(--admin-text)" }}>Natya Samhita</h1>
            <p className="text-[10px] uppercase tracking-wider" style={{ color: "var(--admin-gold)" }}>Admin Portal</p>
          </div>
          <button className="ml-auto lg:hidden" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" style={{ color: "var(--admin-text-dim)" }} />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {NAV_ITEMS.map(item => {
            if (!hasPermission(user.role, item.minRole)) return null;
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-200"
                style={{
                  background: active ? "var(--admin-gold-dim)" : "transparent",
                  color: active ? "var(--admin-gold)" : "var(--admin-text-muted)",
                  borderLeft: active ? "3px solid var(--admin-gold)" : "3px solid transparent",
                }}>
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User section */}
        <div className="px-3 py-4 space-y-3" style={{ borderTop: "1px solid var(--admin-border)" }}>
          <div className="px-3 py-2">
            <p className="text-xs font-medium truncate" style={{ color: "var(--admin-text)" }}>{user.email}</p>
            <p className="text-[11px] mt-1" style={{ color: "var(--admin-gold)" }}>{getRoleLabel(user.role)}</p>
          </div>
          <a href="http://localhost:3000" target="_blank" rel="noreferrer"
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all hover:opacity-80"
            style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text-muted)" }}>
            <ChevronLeft className="w-4 h-4 flex-shrink-0" />
            Back to App
          </a>
          <button onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium w-full transition-all hover:opacity-80"
            style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.15)", color: "var(--admin-red)" }}>
            <LogOut className="w-4 h-4 flex-shrink-0" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-w-0">
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex items-center gap-4 px-6 py-3 glass-panel"
          style={{ borderBottom: "1px solid var(--admin-border)", borderTop: "none", borderLeft: "none", borderRight: "none" }}>
          <button className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="w-5 h-5" style={{ color: "var(--admin-text-muted)" }} />
          </button>

          {/* Cmd+K trigger */}
          <button onClick={() => setCmdOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all"
            style={{ background: "var(--admin-surface-2)", border: "1px solid var(--admin-border)", color: "var(--admin-text-dim)" }}>
            <Search className="w-3.5 h-3.5" />
            <span>Search...</span>
            <kbd className="ml-4 px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: "var(--admin-border)" }}>⌘K</kbd>
          </button>

          <div className="ml-auto flex items-center gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: "var(--admin-gold-dim)", color: "var(--admin-gold)" }}>
              {user.email[0].toUpperCase()}
            </div>
          </div>
        </header>

        {/* Page content */}
        <div className="p-6 animate-fade-in">
          {children}
        </div>
      </main>

      {/* Command Palette Modal */}
      {cmdOpen && <CommandPalette onClose={() => setCmdOpen(false)} />}
    </div>
  );
}

function CommandPalette({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const router = useRouter();

  const actions = [
    { label: "Go to Overview", icon: LayoutDashboard, action: () => router.push("/") },
    { label: "Go to Users", icon: Users, action: () => router.push("/users") },
    { label: "Go to Content", icon: BookOpen, action: () => router.push("/content") },
    { label: "Go to Queries", icon: Search, action: () => router.push("/queries") },
    { label: "Go to Feedback", icon: MessageSquare, action: () => router.push("/feedback") },
    { label: "Go to System", icon: Settings, action: () => router.push("/system") },
    { label: "Go to Audit Log", icon: ScrollText, action: () => router.push("/logs") },
  ];

  const filtered = query
    ? actions.filter(a => a.label.toLowerCase().includes(query.toLowerCase()))
    : actions;

  return (
    <div className="fixed inset-0 z-[100] flex items-start justify-center pt-[20vh]" onClick={onClose}>
      <div className="fixed inset-0 bg-black/60" />
      <div className="relative w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl animate-fade-in glass-panel"
        onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 px-4 py-3" style={{ borderBottom: "1px solid var(--admin-border)" }}>
          <Command className="w-4 h-4" style={{ color: "var(--admin-text-dim)" }} />
          <input autoFocus value={query} onChange={e => setQuery(e.target.value)} placeholder="Type a command or search..."
            className="flex-1 bg-transparent text-sm outline-none" style={{ color: "var(--admin-text)" }} />
          <kbd className="px-1.5 py-0.5 rounded text-[10px] font-mono" style={{ background: "var(--admin-border)", color: "var(--admin-text-dim)" }}>ESC</kbd>
        </div>
        <div className="max-h-64 overflow-y-auto py-2">
          {filtered.map((action, i) => (
            <button key={i}
              onClick={() => { action.action(); onClose(); }}
              className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors table-row-hover"
              style={{ color: "var(--admin-text-muted)" }}>
              <action.icon className="w-4 h-4" style={{ color: "var(--admin-text-dim)" }} />
              {action.label}
            </button>
          ))}
          {filtered.length === 0 && (
            <p className="px-4 py-3 text-sm" style={{ color: "var(--admin-text-dim)" }}>No results found</p>
          )}
        </div>
      </div>
    </div>
  );
}

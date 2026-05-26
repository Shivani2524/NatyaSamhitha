"use client";
import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAdmin } from "@/hooks/useAdmin";
import { getRoleLabel } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/client";
import {
  LayoutDashboard, Users, BookOpen, MessageCircle,
  ThumbsUp, Activity, ScrollText, Download, Database,
  LogOut, ChevronLeft, Menu, Loader2,
} from "lucide-react";

const NAV_SECTIONS = [
  {
    title: "Platform",
    items: [
      { label: "Overview", href: "/", icon: LayoutDashboard },
      { label: "Users", href: "/users", icon: Users },
      { label: "Content", href: "/content", icon: BookOpen },
      { label: "Queries", href: "/queries", icon: MessageCircle },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Feedback", href: "/feedback", icon: ThumbsUp },
      { label: "System", href: "/system", icon: Activity },
      { label: "Audit Log", href: "/logs", icon: ScrollText },
    ],
  },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading } = useAdmin();
  const [collapsed, setCollapsed] = useState(false);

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
    return null; // Middleware will redirect
  }

  return (
    <div className="admin-shell">
      {/* Sidebar */}
      <aside className={`admin-sidebar ${collapsed ? "admin-sidebar--collapsed" : ""}`}>
        {/* Brand */}
        <div className="admin-sidebar__brand">
          {!collapsed && (
            <>
              <div className="admin-sidebar__brand-title">Natya Samhita</div>
              <div className="admin-sidebar__brand-subtitle">
                <span className="admin-sidebar__live-dot" />
                <span>Admin Portal</span>
              </div>
            </>
          )}
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="admin-sidebar__collapse-btn"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <Menu className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="admin-sidebar__nav">
          {NAV_SECTIONS.map((section) => (
            <div key={section.title} className="admin-sidebar__section">
              {!collapsed && (
                <div className="admin-sidebar__section-title">{section.title}</div>
              )}
              {section.items.map((item) => {
                const isActive = pathname === item.href || 
                  (item.href !== "/" && pathname.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`admin-sidebar__nav-item ${isActive ? "admin-sidebar__nav-item--active" : ""}`}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon className="w-[18px] h-[18px] flex-shrink-0" />
                    {!collapsed && <span>{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Footer / User */}
        <div className="admin-sidebar__footer">
          {!collapsed && (
            <div className="admin-sidebar__user">
              <div className="admin-sidebar__avatar">
                {user.email[0].toUpperCase()}
              </div>
              <div className="admin-sidebar__user-info">
                <div className="admin-sidebar__user-email">{user.email.split("@")[0]}</div>
                <div className="admin-sidebar__user-role">{getRoleLabel(user.role)}</div>
              </div>
            </div>
          )}
          <button onClick={handleLogout} className="admin-sidebar__logout" title="Sign out">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="admin-main">
        <div className="admin-main__content">
          {children}
        </div>
      </main>

      <style jsx>{`
        .admin-shell {
          display: flex;
          min-height: 100vh;
          background: var(--admin-bg);
        }

        /* ─── Sidebar ─── */
        .admin-sidebar {
          width: 240px;
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          border-right: 1px solid var(--admin-border);
          background: rgba(255, 255, 255, 0.01);
          backdrop-filter: blur(12px);
          transition: width 0.25s cubic-bezier(0.4, 0, 0.2, 1);
          position: sticky;
          top: 0;
          height: 100vh;
          overflow-y: auto;
          overflow-x: hidden;
        }

        .admin-sidebar--collapsed {
          width: 64px;
        }

        .admin-sidebar--collapsed .admin-sidebar__brand {
          padding: 20px 0 16px;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .admin-sidebar--collapsed .admin-sidebar__collapse-btn {
          position: relative;
          right: auto;
          top: auto;
        }

        .admin-sidebar--collapsed .admin-sidebar__footer {
          justify-content: center;
          padding: 12px 0;
        }

        /* Brand */
        .admin-sidebar__brand {
          padding: 20px 16px 16px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          border-bottom: 1px solid var(--admin-border);
          position: relative;
        }

        .admin-sidebar__brand-title {
          font-size: 26px;
          color: var(--admin-gold);
          font-weight: 500;
          font-family: var(--font-display), serif;
          line-height: 1.3;
        }

        .admin-sidebar__brand-subtitle {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          color: var(--admin-text-dim);
          text-transform: uppercase;
          letter-spacing: 0.1em;
        }

        .admin-sidebar__live-dot {
          width: 6px;
          height: 6px;
          background: var(--admin-green);
          border-radius: 50%;
          animation: admin-pulse 2s infinite ease-in-out;
        }

        @keyframes admin-pulse {
          0% { transform: scale(0.9); opacity: 0.7; }
          50% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(0.9); opacity: 0.7; }
        }

        .admin-sidebar__collapse-btn {
          position: absolute;
          top: 20px;
          right: 12px;
          background: none;
          border: none;
          color: var(--admin-text-dim);
          cursor: pointer;
          padding: 4px;
          border-radius: 6px;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .admin-sidebar__collapse-btn:hover {
          color: var(--admin-gold);
          background: var(--admin-gold-dim);
        }

        /* Navigation */
        .admin-sidebar__nav {
          flex: 1;
          padding: 12px 8px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .admin-sidebar__section-title {
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.12em;
          color: var(--admin-text-dim);
          padding: 0 10px;
          margin-bottom: 4px;
        }

        /* Footer / User */
        .admin-sidebar__footer {
          padding: 12px;
          border-top: 1px solid var(--admin-border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }

        .admin-sidebar__user {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex: 1;
        }

        .admin-sidebar__avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: var(--admin-gold-dim);
          color: var(--admin-gold);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 15px;
          font-weight: 600;
          flex-shrink: 0;
        }

        .admin-sidebar__user-info {
          min-width: 0;
        }

        .admin-sidebar__user-email {
          font-size: 15px;
          font-weight: 500;
          color: var(--admin-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .admin-sidebar__user-role {
          font-size: 13px;
          color: var(--admin-text-dim);
        }

        .admin-sidebar__logout {
          background: none;
          border: none;
          color: var(--admin-text-dim);
          cursor: pointer;
          padding: 6px;
          border-radius: 6px;
          transition: all 0.2s;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .admin-sidebar__logout:hover {
          color: var(--admin-red);
          background: rgba(244, 63, 94, 0.1);
        }

        /* ─── Main Content ─── */
        .admin-main {
          flex: 1;
          min-width: 0;
          display: flex;
          flex-direction: column;
        }

        .admin-main__content {
          flex: 1;
          padding: 28px 32px;
          overflow-y: auto;
        }

        /* ─── Responsive ─── */
        @media (max-width: 768px) {
          .admin-sidebar {
            width: 64px;
          }
          .admin-sidebar__brand-title,
          .admin-sidebar__brand-subtitle,
          .admin-sidebar__section-title,
          .admin-sidebar__user {
            display: none;
          }
          .admin-main__content {
            padding: 20px 16px;
          }
        }
      `}</style>

      {/* Nav item styles need to be global for Link components */}
      <style jsx global>{`
        .admin-sidebar__nav-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 12px;
          border-radius: 8px;
          font-size: 15px;
          color: var(--admin-text-dim);
          text-decoration: none;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          border: 1px solid transparent;
          white-space: nowrap;
        }

        .admin-sidebar__nav-item:hover {
          color: var(--admin-text);
          background: var(--admin-surface-2);
        }

        .admin-sidebar__nav-item--active {
          color: var(--admin-gold) !important;
          background: var(--admin-gold-dim) !important;
          border-color: rgba(184, 134, 11, 0.25);
        }

        .admin-sidebar--collapsed .admin-sidebar__nav-item {
          justify-content: center;
          padding: 8px 0;
        }
      `}</style>
    </div>
  );
}

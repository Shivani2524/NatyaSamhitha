"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { hasPermission, getRoleBadgeColor, getRoleLabel } from "@/lib/permissions";
import { useEffect, useState } from "react";
import { Users, Search, Shield, Ban, Trash2, X, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface User {
  id: string; email: string; provider: string; role: string;
  created_at: string; last_sign_in_at: string | null; banned_until: string | null;
}

function timeAgo(d: string | null): string {
  if (!d) return "Never";
  const diff = Date.now() - new Date(d).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function UsersPage() {
  const { user: admin, token } = useAdmin();
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<User | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchUsers = async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await adminFetch(`/users?page=${page}&per_page=20&search=${search}`, token);
      setUsers(res.users); setTotal(res.total);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { fetchUsers(); }, [token, page]);

  const handleSearch = (e: React.FormEvent) => { e.preventDefault(); setPage(1); fetchUsers(); };

  const handleRoleChange = async (userId: string, newRole: string) => {
    if (!confirm(`Change role to ${getRoleLabel(newRole)}?`)) return;
    setActionLoading(true);
    try {
      await adminFetch(`/users/${userId}/role`, token, { method: "POST", body: JSON.stringify({ role: newRole }) });
      await fetchUsers();
      setSelected(null);
    } catch (e: any) { alert("Failed: " + e.message); }
    setActionLoading(false);
  };

  const handleBan = async (userId: string, banned: boolean) => {
    if (!confirm(banned ? "Ban this user?" : "Unban this user?")) return;
    setActionLoading(true);
    try {
      await adminFetch(`/users/${userId}/ban`, token, { method: "POST", body: JSON.stringify({ banned }) });
      await fetchUsers(); setSelected(null);
    } catch (e: any) { alert("Failed: " + e.message); }
    setActionLoading(false);
  };

  const handleDelete = async (userId: string) => {
    if (!confirm("Permanently delete this user? This cannot be undone.")) return;
    setActionLoading(true);
    try {
      await adminFetch(`/users/${userId}`, token, { method: "DELETE" });
      await fetchUsers(); setSelected(null);
    } catch (e: any) { alert("Failed: " + e.message); }
    setActionLoading(false);
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <motion.div className="flex flex-col" style={{ gap: "24px" }} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
      <div>
        <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>User Management</h1>
        <p className="text-sm mt-1" style={{ color: "var(--admin-text-dim)" }}>{total} registered users</p>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute" style={{ left: "16px", top: "50%", transform: "translateY(-50%)", width: "18px", height: "18px", color: "var(--admin-text-dim)", pointerEvents: "none" }} />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by email..."
            className="w-full rounded-xl outline-none"
            style={{ paddingLeft: "48px", paddingRight: "18px", paddingTop: "12px", paddingBottom: "12px", background: "var(--admin-surface)", border: "1px solid var(--admin-border)", color: "var(--admin-text)", fontSize: "15px" }} />
        </div>
        <button type="submit" className="rounded-xl font-medium"
          style={{ paddingLeft: "24px", paddingRight: "24px", paddingTop: "12px", paddingBottom: "12px", background: "var(--admin-gold-dim)", color: "var(--admin-gold)", border: "1px solid rgba(212,160,32,0.2)", fontSize: "15px", cursor: "pointer" }}>
          Search
        </button>
      </form>

      {/* Table */}
      <div className="rounded-xl overflow-hidden glass-panel" >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid var(--admin-border)" }}>
                {["Email", "Provider", "Role", "Joined", "Last Active", "Status", ""].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}><td colSpan={7} className="px-4 py-3"><div className="skeleton h-5 w-full" /></td></tr>
              )) : users.map(u => (
                <tr key={u.id} className="table-row-hover cursor-pointer" onClick={() => setSelected(u)}
                  style={{ borderBottom: "1px solid var(--admin-border)" }}>
                  <td className="px-4 py-3 font-medium" style={{ color: "var(--admin-text)" }}>
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                        style={{ background: "var(--admin-gold-dim)", color: "var(--admin-gold)" }}>
                        {u.email[0].toUpperCase()}
                      </div>
                      <span className="truncate max-w-[200px]">{u.email}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--admin-text-muted)" }}>{u.provider}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getRoleBadgeColor(u.role)}`}>
                      {getRoleLabel(u.role)}
                    </span>
                  </td>
                  <td className="px-4 py-3" style={{ color: "var(--admin-text-muted)" }}>{timeAgo(u.created_at)}</td>
                  <td className="px-4 py-3" style={{ color: "var(--admin-text-muted)" }}>{timeAgo(u.last_sign_in_at)}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1.5 text-xs">
                      <div className={`w-2 h-2 rounded-full ${u.banned_until ? "" : "pulse-healthy"}`}
                        style={{ background: u.banned_until ? "var(--admin-red)" : "var(--admin-green)" }} />
                      {u.banned_until ? "Banned" : "Active"}
                    </span>
                  </td>
                  <td className="px-4 py-3"><ChevronRight className="w-4 h-4" style={{ color: "var(--admin-text-dim)" }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3" style={{ borderTop: "1px solid var(--admin-border)" }}>
            <span className="text-xs" style={{ color: "var(--admin-text-dim)" }}>Page {page} of {totalPages}</span>
            <div className="flex gap-1">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1}
                className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages}
                className="p-1.5 rounded-lg disabled:opacity-30" style={{ color: "var(--admin-text-muted)" }}>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* User Detail Slide-Over */}
      <AnimatePresence>
        {selected && (
          <motion.div className="fixed inset-0 z-50 flex justify-end"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}>
          <div className="fixed inset-0 bg-black/50" />
          <motion.div className="relative w-full max-w-md h-full overflow-y-auto"
            initial={{ x: 400 }} animate={{ x: 0 }} exit={{ x: 400 }} transition={{ type: "spring", damping: 25 }}
            onClick={e => e.stopPropagation()}
            style={{ background: "var(--admin-surface)", borderLeft: "1px solid var(--admin-border)" }}>
            <div className="p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold" style={{ color: "var(--admin-text)" }}>User Details</h2>
                <button onClick={() => setSelected(null)}><X className="w-5 h-5" style={{ color: "var(--admin-text-dim)" }} /></button>
              </div>

              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold"
                  style={{ background: "var(--admin-gold-dim)", color: "var(--admin-gold)" }}>
                  {selected.email[0].toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold" style={{ color: "var(--admin-text)" }}>{selected.email}</p>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${getRoleBadgeColor(selected.role)}`}>
                    {getRoleLabel(selected.role)}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                {[
                  { label: "Provider", value: selected.provider },
                  { label: "Joined", value: new Date(selected.created_at).toLocaleDateString() },
                  { label: "Last Active", value: selected.last_sign_in_at ? timeAgo(selected.last_sign_in_at) : "Never" },
                  { label: "Status", value: selected.banned_until ? "Banned" : "Active" },
                ].map(item => (
                  <div key={item.label} className="flex justify-between py-2" style={{ borderBottom: "1px solid var(--admin-border)" }}>
                    <span className="text-sm" style={{ color: "var(--admin-text-dim)" }}>{item.label}</span>
                    <span className="text-sm font-medium" style={{ color: "var(--admin-text)" }}>{item.value}</span>
                  </div>
                ))}
              </div>

              {/* Actions — super_admin only */}
              {hasPermission(admin?.role, "super_admin") && (
                <div className="space-y-2 pt-4" style={{ borderTop: "1px solid var(--admin-border)" }}>
                  <p className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: "var(--admin-text-dim)" }}>Actions</p>

                  <div className="space-y-2">
                    <p className="text-xs" style={{ color: "var(--admin-text-dim)" }}>Change Role</p>
                    <div className="flex gap-2 flex-wrap">
                      {(["user", "moderator", "admin", "super_admin"] as const).map(role => (
                        <button key={role} onClick={() => handleRoleChange(selected.id, role)} disabled={actionLoading || selected.role === role}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all disabled:opacity-30 ${getRoleBadgeColor(role)}`}>
                          {getRoleLabel(role)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button onClick={() => handleBan(selected.id, !selected.banned_until)} disabled={actionLoading}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all mt-4"
                    style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)", color: "#f59e0b" }}>
                    <Ban className="w-4 h-4" />
                    {selected.banned_until ? "Unban User" : "Ban User"}
                  </button>

                  <button onClick={() => handleDelete(selected.id)} disabled={actionLoading}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all"
                    style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444" }}>
                    <Trash2 className="w-4 h-4" />
                    Delete User
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

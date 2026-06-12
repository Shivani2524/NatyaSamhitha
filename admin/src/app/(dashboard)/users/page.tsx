"use client";
import { useAdmin } from "@/hooks/useAdmin";
import { adminFetch } from "@/lib/api";
import { hasPermission, getRoleBadgeColor, getRoleLabel } from "@/lib/permissions";
import { useEffect, useState } from "react";
import { Users, Search, Shield, Ban, Trash2, X, ChevronLeft, ChevronRight, Loader2, GraduationCap, CheckCircle2, XCircle, Clock } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

type ActiveTab = "users" | "guru-applications";

interface User {
  id: string; email: string; provider: string; role: string;
  community_role: string | null;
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
  const [activeTab, setActiveTab] = useState<ActiveTab>("users");
  const [users, setUsers] = useState<User[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<User | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Guru applications state
  const [guruApps, setGuruApps] = useState<any[]>([]);
  const [guruAppsLoading, setGuruAppsLoading] = useState(false);
  const [guruAppFilter, setGuruAppFilter] = useState<"pending"|"approved"|"rejected"|"all">("pending");

  const fetchGuruApplications = async () => {
    if (!token) return;
    setGuruAppsLoading(true);
    try {
      const res = await adminFetch(`/guru-applications?status=${guruAppFilter}`, token);
      setGuruApps(res.applications || []);
    } catch (e) { console.error(e); }
    setGuruAppsLoading(false);
  };

  const handleGuruReview = async (appId: string, action: "approve" | "reject") => {
    const label = action === "approve" ? "approve" : "reject";
    if (!confirm(`Are you sure you want to ${label} this Guru application?`)) return;
    setActionLoading(true);
    try {
      await adminFetch(`/guru-applications/${appId}/review`, token, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
      await fetchGuruApplications();
    } catch (e: any) { alert("Failed: " + e.message); }
    setActionLoading(false);
  };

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
  useEffect(() => { if (activeTab === "guru-applications") fetchGuruApplications(); }, [token, activeTab, guruAppFilter]);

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

  const handleCommunityRoleChange = async (userId: string, newCommunityRole: string) => {
    if (!confirm(`Set community role to "${newCommunityRole}" for this user?`)) return;
    setActionLoading(true);
    try {
      await adminFetch(`/users/${userId}/community-role`, token, { method: "POST", body: JSON.stringify({ community_role: newCommunityRole }) });
      await fetchUsers();
      setSelected(prev => prev ? { ...prev, community_role: newCommunityRole } : prev);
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
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold" style={{ color: "var(--admin-text)" }}>User Management</h1>
        <p className="text-sm mt-1" style={{ color: "var(--admin-text-dim)" }}>{total} registered users</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--admin-surface)", border: "1px solid var(--admin-border)", width: "fit-content" }}>
        <button onClick={() => setActiveTab("users")}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
          style={activeTab === "users" ? { background: "var(--admin-surface-2)", color: "var(--admin-gold)", border: "1px solid var(--admin-border)" } : { color: "var(--admin-text-dim)", border: "1px solid transparent" }}>
          <Users className="w-4 h-4" /> All Users
        </button>
        <button onClick={() => setActiveTab("guru-applications")}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
          style={activeTab === "guru-applications" ? { background: "var(--admin-surface-2)", color: "var(--admin-gold)", border: "1px solid var(--admin-border)" } : { color: "var(--admin-text-dim)", border: "1px solid transparent" }}>
          <GraduationCap className="w-4 h-4" /> Guru Applications
        </button>
      </div>

      {/* ── GURU APPLICATIONS TAB ── */}
      {activeTab === "guru-applications" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Filter row */}
          <div className="flex gap-2 flex-wrap">
            {(["pending", "approved", "rejected", "all"] as const).map(f => (
              <button key={f} onClick={() => setGuruAppFilter(f)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold uppercase tracking-wider transition-all"
                style={guruAppFilter === f
                  ? { background: "var(--admin-gold-dim)", color: "var(--admin-gold)", border: "1px solid rgba(212,160,32,0.4)" }
                  : { background: "var(--admin-surface)", color: "var(--admin-text-dim)", border: "1px solid var(--admin-border)" }}>
                {f === "pending" && <Clock className="inline w-3 h-3 mr-1" />}
                {f === "approved" && <CheckCircle2 className="inline w-3 h-3 mr-1" />}
                {f === "rejected" && <XCircle className="inline w-3 h-3 mr-1" />}
                {f}
              </button>
            ))}
          </div>

          {guruAppsLoading ? (
            <div className="flex justify-center py-12"><Loader2 className="animate-spin" style={{ color: "var(--admin-gold)" }} /></div>
          ) : guruApps.length === 0 ? (
            <div className="rounded-xl py-16 text-center" style={{ background: "var(--admin-surface)", border: "1px solid var(--admin-border)" }}>
              <GraduationCap className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--admin-text-dim)" }} />
              <p style={{ color: "var(--admin-text-dim)" }}>No {guruAppFilter === "all" ? "" : guruAppFilter} applications</p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {guruApps.map((app: any) => (
                <div key={app.id} className="rounded-xl p-5" style={{ background: "var(--admin-surface)", border: "1px solid var(--admin-border)" }}>
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      <p className="font-semibold" style={{ color: "var(--admin-text)" }}>{app.email || app.display_name || "Unknown user"}</p>
                      {app.username && <p className="text-xs" style={{ color: "var(--admin-text-dim)" }}>@{app.username}</p>}
                      <p className="text-xs mt-1" style={{ color: "var(--admin-text-dim)" }}>
                        Academy Reg: <span style={{ color: "var(--admin-text)" }}>{app.academy_reg || <em>Not provided</em>}</span>
                      </p>
                      <p className="text-xs" style={{ color: "var(--admin-text-dim)" }}>
                        Applied: {app.created_at ? new Date(app.created_at).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "—"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {app.status === "pending" && hasPermission(admin?.role, "admin") && (
                        <>
                          <button onClick={() => handleGuruReview(app.id, "approve")} disabled={actionLoading}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                            style={{ background: "rgba(16,185,129,0.1)", border: "1px solid rgba(16,185,129,0.3)", color: "#10b981", cursor: "pointer" }}>
                            <CheckCircle2 className="w-4 h-4" /> Approve
                          </button>
                          <button onClick={() => handleGuruReview(app.id, "reject")} disabled={actionLoading}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all"
                            style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", color: "#ef4444", cursor: "pointer" }}>
                            <XCircle className="w-4 h-4" /> Reject
                          </button>
                        </>
                      )}
                      {app.status !== "pending" && (
                        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase"
                          style={app.status === "approved"
                            ? { background: "rgba(16,185,129,0.1)", color: "#10b981", border: "1px solid rgba(16,185,129,0.3)" }
                            : { background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)" }}>
                          {app.status}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── USERS TAB ── */}
      {activeTab === "users" && (<>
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
                        {u.email ? u.email[0].toUpperCase() : "?"}
                      </div>
                      <span className="truncate max-w-[200px]">{u.email || "No Email"}</span>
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
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" />
          <motion.div className="relative w-full max-w-md h-full overflow-y-auto overflow-x-hidden"
            initial={{ x: 400 }} animate={{ x: 0 }} exit={{ x: 400 }} transition={{ type: "spring", damping: 25 }}
            onClick={e => e.stopPropagation()}
            style={{ background: "var(--admin-overlay-bg)", borderLeft: "1px solid var(--admin-border)" }}>
            <div className="p-6 sm:p-8 flex flex-col" style={{ gap: "28px" }}>
              {/* Header */}
              <div className="flex items-center justify-between pb-5" style={{ borderBottom: "1px solid rgba(184, 134, 11, 0.25)" }}>
                <h2 className="text-xl font-bold tracking-wide" style={{ color: "var(--admin-text)" }}>User Details</h2>
                <button onClick={() => setSelected(null)} className="p-1 rounded-lg hover:bg-white/5 transition-all">
                  <X className="w-5 h-5" style={{ color: "var(--admin-text-dim)" }} />
                </button>
              </div>

              {/* Profile Card */}
              <div className="flex items-center" style={{ gap: "16px", padding: "12px 0" }}>
                <div className="w-16 h-16 rounded-full flex items-center justify-center text-2xl font-bold border"
                  style={{ 
                    background: "var(--admin-gold-dim)", 
                    color: "var(--admin-gold)", 
                    borderColor: "rgba(212,160,32,0.3)"
                  }}>
                  {selected.email ? selected.email[0].toUpperCase() : "?"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-base sm:text-lg truncate" style={{ color: "var(--admin-text)" }} title={selected.email || "No Email"}>
                    {selected.email || "No Email"}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-medium border ${getRoleBadgeColor(selected.role)}`}>
                      {getRoleLabel(selected.role)}
                    </span>
                    <span className="flex items-center gap-1 text-xs" style={{ color: "var(--admin-text-dim)" }}>
                      <span className={`w-1.5 h-1.5 rounded-full ${selected.banned_until ? "bg-[var(--admin-red)]" : "bg-[var(--admin-green)] pulse-healthy"}`} />
                      {selected.banned_until ? "Banned" : "Active"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Metadata Details */}
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                {[
                  { label: "Authentication Provider", value: selected.provider },
                  { label: "Date Joined", value: new Date(selected.created_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) },
                  { label: "Last Active Session", value: selected.last_sign_in_at ? timeAgo(selected.last_sign_in_at) : "Never" },
                  { label: "Account Status", value: selected.banned_until ? "Banned (Temporary/Permanent)" : "Active / Access Granted" },
                ].map(item => (
                  <div key={item.label} style={{ display: "flex", flexDirection: "column", gap: "8px", paddingBottom: "16px", borderBottom: "1px solid rgba(184, 134, 11, 0.25)" }}>
                    <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)", letterSpacing: "0.05em" }}>{item.label}</span>
                    <span className="text-sm font-medium" style={{ color: "var(--admin-text)" }}>{item.value}</span>
                  </div>
                ))}

                {/* Community Role display */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", paddingBottom: "16px", borderBottom: "1px solid rgba(184, 134, 11, 0.25)" }}>
                  <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)", letterSpacing: "0.05em" }}>Community Identity</span>
                  {selected.community_role ? (
                    <span className={`self-start px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                      selected.community_role === "guru" || selected.community_role === "expert"
                        ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/25"
                        : "bg-blue-500/10 text-blue-400 border-blue-500/25"
                    }`}>
                      {selected.community_role === "guru" || selected.community_role === "expert" ? "Guru" : "Learner"}
                    </span>
                  ) : (
                    <span className="text-sm" style={{ color: "var(--admin-text-dim)" }}>No community profile yet</span>
                  )}
                </div>
              </div>

              {/* Actions — super_admin only */}
              {hasPermission(admin?.role, "super_admin") && (
                <div style={{ display: "flex", flexDirection: "column", gap: "28px", paddingTop: "28px", borderTop: "1px solid rgba(184, 134, 11, 0.25)" }}>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)", letterSpacing: "0.05em", marginBottom: "16px" }}>Administrative Actions</p>

                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <p className="text-xs" style={{ color: "var(--admin-text-dim)" }}>Modify Account Role</p>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
                        {(["user", "moderator", "admin", "super_admin"] as const).map(role => (
                          <button key={role} onClick={() => handleRoleChange(selected.id, role)} disabled={actionLoading || selected.role === role}
                            className={`px-4 py-2.5 rounded-lg text-xs font-medium border transition-all text-center disabled:opacity-30 ${getRoleBadgeColor(role)} ${selected.role === role ? 'border-2 font-bold' : ''}`}>
                            {getRoleLabel(role)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Community Role — Guru / Learner */}
                  {selected.community_role && (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      <p className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--admin-text-dim)", letterSpacing: "0.05em" }}>Community Identity</p>
                      <p className="text-xs" style={{ color: "var(--admin-text-dim)" }}>Reassign Guru / Learner tag</p>
                      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: "12px" }}>
                        {(["guru", "learner"] as const).map(cr => (
                          <button key={cr} onClick={() => handleCommunityRoleChange(selected.id, cr)} disabled={actionLoading || selected.community_role === cr}
                            className={`px-4 py-2.5 rounded-lg text-xs font-medium border transition-all text-center disabled:opacity-30 ${
                              cr === "guru"
                                ? "bg-yellow-500/10 text-yellow-400 border-yellow-500/25 hover:bg-yellow-500/20"
                                : "bg-blue-500/10 text-blue-400 border-blue-500/25 hover:bg-blue-500/20"
                            } ${
                              selected.community_role === cr ? "border-2 font-bold" : ""
                            }`}>
                            {cr === "guru" ? "Guru" : "Learner"}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: "flex", flexDirection: "column", gap: "16px", paddingTop: "8px" }}>
                    <button onClick={() => handleBan(selected.id, !selected.banned_until)} disabled={actionLoading}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-medium transition-all"
                      style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)", color: "#f59e0b" }}>
                      <Ban className="w-4 h-4" />
                      {selected.banned_until ? "Unban User Account" : "Ban User Account"}
                    </button>

                    <button onClick={() => handleDelete(selected.id)} disabled={actionLoading}
                      className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-medium transition-all"
                      style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", color: "#ef4444" }}>
                      <Trash2 className="w-4 h-4" />
                      Delete User Account
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
      </>)}
    </motion.div>
  );
}

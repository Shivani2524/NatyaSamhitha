"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { LogOut, Eye, EyeOff, Loader2, Check } from "lucide-react";
import { useRouter } from "next/navigation";

export function ProfileSection() {
  const supabase = createClient();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Password change
  const [showPwSection, setShowPwSection] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser(data.user);
        setDisplayName(data.user.user_metadata?.display_name || data.user.email?.split("@")[0] || "");
      }
    });
  }, []);

  const handleSaveName = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    await supabase.auth.updateUser({ data: { display_name: displayName.trim() } });
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handlePasswordChange = async () => {
    setPwMsg(null);
    if (newPassword.length < 6) { setPwMsg({ type: "error", text: "Password must be at least 6 characters." }); return; }
    if (newPassword !== confirmPassword) { setPwMsg({ type: "error", text: "Passwords do not match." }); return; }
    setPwLoading(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPwLoading(false);
    if (error) { setPwMsg({ type: "error", text: error.message }); }
    else {
      setPwMsg({ type: "success", text: "Password updated successfully." });
      setNewPassword(""); setConfirmPassword(""); setShowPwSection(false);
      setTimeout(() => setPwMsg(null), 3000);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const initials = displayName ? displayName.slice(0, 2).toUpperCase() : "NS";

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">My Profile</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Manage your account information</p>
      </div>

      {/* Avatar & Name */}
      <div className="flex items-center gap-5">
        <div className="w-16 h-16 rounded-full bg-[var(--gold-royal)]/20 border-2 border-[var(--gold-royal)]/40 flex items-center justify-center text-[var(--gold-bright)] font-nav text-xl font-bold tracking-wider">
          {initials}
        </div>
        <div className="flex-1 space-y-1">
          <label className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider font-nav">Display Name</label>
          <div className="flex gap-2">
            <input
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="flex-1 bg-[var(--muted)] border border-[var(--gold-royal)]/20 rounded-lg px-3 py-2 text-sm text-[var(--foreground)] font-body focus:outline-none focus:border-[var(--gold-bright)]/50 transition-colors"
            />
            <button
              onClick={handleSaveName}
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[var(--gold-royal)]/20 text-[var(--gold-bright)] text-sm font-body hover:bg-[var(--gold-royal)]/30 transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : "Save"}
            </button>
          </div>
        </div>
      </div>

      {/* Email */}
      <div className="space-y-1">
        <label className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider font-nav">Email Address</label>
        <p className="text-sm text-[var(--foreground)]/70 font-body bg-[var(--muted)] border border-[var(--border)] rounded-lg px-3 py-2">{user?.email || "Loading..."}</p>
      </div>

      {/* Change Password */}
      <div className="space-y-3">
        <button
          onClick={() => setShowPwSection(!showPwSection)}
          className="text-sm text-[var(--gold-bright)] hover:text-[var(--gold-pale)] font-body transition-colors underline underline-offset-4"
        >
          {showPwSection ? "Cancel password change" : "Change Password"}
        </button>
        {showPwSection && (
          <div className="space-y-3 p-4 rounded-xl bg-[var(--card)] border border-[var(--gold-royal)]/15">
            <div className="relative">
              <input
                type={showPw ? "text" : "password"} value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password"
                className="w-full bg-[var(--muted)] border border-[var(--gold-royal)]/20 rounded-lg px-3 py-2 pr-10 text-sm text-[var(--foreground)] font-body focus:outline-none focus:border-[var(--gold-bright)]/50"
              />
              <button onClick={() => setShowPw(!showPw)} className="absolute right-3 top-2 text-[var(--muted-foreground)] hover:text-[var(--foreground)]">
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <input
              type="password" value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full bg-[var(--muted)] border border-[var(--gold-royal)]/20 rounded-lg px-3 py-2 text-sm text-[var(--foreground)] font-body focus:outline-none focus:border-[var(--gold-bright)]/50"
            />
            <button onClick={handlePasswordChange} disabled={pwLoading}
              className="px-5 py-2 rounded-lg bg-[var(--gold-royal)] text-[var(--maroon-black)] text-sm font-bold font-nav tracking-wider hover:bg-[var(--gold-bright)] transition-colors disabled:opacity-50"
            >
              {pwLoading ? "Updating..." : "Update Password"}
            </button>
          </div>
        )}
        {pwMsg && (
          <p className={`text-xs font-body ${pwMsg.type === "success" ? "text-green-400" : "text-red-400"}`}>{pwMsg.text}</p>
        )}
      </div>

      {/* Danger Zone */}
      <div className="pt-6 border-t border-[var(--border)] space-y-3">
        <h3 className="text-xs text-red-400/70 uppercase tracking-wider font-nav">Danger Zone</h3>
        <button onClick={handleSignOut}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/30 text-red-400 text-sm font-body hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );
}

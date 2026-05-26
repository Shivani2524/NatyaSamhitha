"use client";
import { useState, useEffect, Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Loader2, AlertTriangle, Mail, Lock } from "lucide-react";

function AdminLoginInner() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(true);
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("error") === "access_denied") {
      setError("Access denied. You do not have admin privileges.");
    }
    // Check if already logged in as admin
    const supabase = createClient();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        const role = session.user.app_metadata?.role;
        if (["super_admin", "admin", "moderator"].includes(role)) {
          router.replace("/");
          return;
        }
      }
      setChecking(false);
    });
  }, [router, searchParams]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    const role = data.user?.app_metadata?.role;
    if (!role || !["super_admin", "admin", "moderator"].includes(role)) {
      await supabase.auth.signOut();
      setError("Access denied. This account does not have admin privileges.");
      setLoading(false);
      return;
    }

    router.replace("/");
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/` },
    });
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1a1208]">
        <Loader2 className="w-8 h-8 animate-spin text-[#c8963e]" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-4 py-12 bg-[#1a1208]">
      <div className="w-full flex flex-col animate-fade-in" style={{ maxWidth: "480px", gap: "24px" }}>
        {/* Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center rounded-xl border-[0.5px] border-[#c8963e] bg-[#1a1208]" style={{ width: "48px", height: "48px", marginBottom: "16px" }}>
            <ShieldCheck className="w-6 h-6 text-[#c8963e]" />
          </div>
          <h1 className="text-[22px] font-medium font-display tracking-wide text-[#c8963e]">
            Natya Samhita
          </h1>
          <p className="text-[10px] uppercase tracking-[0.2em] font-semibold mt-1.5 text-[#9a7840]">
            ADMIN PORTAL
          </p>
        </div>

        {/* Login card */}
        <div className="rounded-2xl border-[0.5px] border-[#5a3e1b] bg-[#231a0e] flex flex-col" style={{ padding: "40px", gap: "24px" }}>
          {error && (
            <div className="flex items-start rounded-lg border-[0.5px] border-red-950 bg-[#2a1515] text-left" style={{ padding: "12px", gap: "12px" }}>
              <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5 text-red-500" />
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-red-400">Authentication Error</p>
                <p className="text-xs text-red-200">{error}</p>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col" style={{ gap: "20px" }}>
            <div className="flex flex-col" style={{ gap: "8px" }}>
              <label className="text-[13px] uppercase tracking-[0.1em] text-left text-[#9a7840]">
                Email Address
              </label>
              <div className="relative">
                <input 
                  type="email" 
                  value={email} 
                  onChange={e => setEmail(e.target.value)} 
                  required 
                  placeholder="admin@example.com"
                  className="peer w-full h-12 rounded-lg text-base outline-none transition-colors duration-200 border-[0.5px] border-[#5a3e1b] focus:border-[#c8963e] bg-[#1a1208] text-[#c8963e] placeholder-[#9a7840]/20"
                  style={{ paddingLeft: "48px", paddingRight: "16px" }}
                />
                <Mail 
                  className="absolute transition-colors duration-200 pointer-events-none text-[#9a7840] peer-focus:text-[#c8963e]" 
                  style={{ left: "16px", top: "50%", transform: "translateY(-50%)", width: "18px", height: "18px" }}
                />
              </div>
            </div>

            <div className="flex flex-col" style={{ gap: "8px" }}>
              <label className="text-[13px] uppercase tracking-[0.1em] text-left text-[#9a7840]">
                Password
              </label>
              <div className="relative">
                <input 
                  type="password" 
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  required 
                  placeholder="••••••••"
                  className="peer w-full h-12 rounded-lg text-base outline-none transition-colors duration-200 border-[0.5px] border-[#5a3e1b] focus:border-[#c8963e] bg-[#1a1208] text-[#c8963e] placeholder-[#9a7840]/20"
                  style={{ paddingLeft: "48px", paddingRight: "16px" }}
                />
                <Lock 
                  className="absolute transition-colors duration-200 pointer-events-none text-[#9a7840] peer-focus:text-[#c8963e]" 
                  style={{ left: "16px", top: "50%", transform: "translateY(-50%)", width: "18px", height: "18px" }}
                />
              </div>
            </div>

            <button 
              type="submit" 
              disabled={loading}
              className="w-full h-12 rounded-lg font-medium text-base tracking-wide transition-colors duration-200 flex items-center justify-center hover:opacity-90 active:opacity-95 disabled:opacity-50 cursor-pointer mt-1"
              style={{ 
                background: "#c8963e", 
                color: "#1a1208",
                gap: "8px"
              }}
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : null}
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="flex items-center py-1" style={{ gap: "16px" }}>
            <div className="flex-1 h-[1px] bg-[#5a3e1b]" />
            <span className="text-sm text-[#9a7840] px-1">or</span>
            <div className="flex-1 h-[1px] bg-[#5a3e1b]" />
          </div>

          <button 
            onClick={handleGoogleLogin} 
            disabled={loading}
            className="w-full h-12 rounded-lg text-base font-medium transition-colors duration-200 flex items-center justify-center cursor-pointer border-[0.5px] border-[#5a3e1b] bg-transparent text-[#9a7840]"
            style={{ gap: "12px" }}
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </button>
        </div>

        <p className="text-center text-xs tracking-wider text-[#9a7840]/60">
          Only authorized administrators can access this portal.
        </p>
      </div>
    </div>
  );
}

export default function AdminLogin() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-[#1a1208]">
        <Loader2 className="w-8 h-8 animate-spin text-[#c8963e]" />
      </div>
    }>
      <AdminLoginInner />
    </Suspense>
  );
}

"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { Mail, Phone, Globe, Eye, EyeOff, ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

type AuthMode = "select" | "email-login" | "email-register" | "phone";

function LoginForm() {
  const [mode, setMode] = useState<AuthMode>("select");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
  const supabase = createClient();

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${redirect}` },
    });
    if (error) { setError(error.message); setLoading(false); }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError(error.message); setLoading(false); }
    else router.push(redirect);
  };

  const handleEmailRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    const { error } = await supabase.auth.signUp({
      email, password,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${redirect}` },
    });
    if (error) { setError(error.message); setLoading(false); }
    else { setSuccess("Check your email for a confirmation link."); setLoading(false); }
  };

  const handleSendOtp = async () => {
    setLoading(true); setError(null);
    const formatted = phone.startsWith("+") ? phone : `+91${phone}`;
    const { error } = await supabase.auth.signInWithOtp({ phone: formatted });
    if (error) { setError(error.message); setLoading(false); }
    else { setOtpSent(true); setLoading(false); tryAutoReadOtp(); }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    const formatted = phone.startsWith("+") ? phone : `+91${phone}`;
    const { error } = await supabase.auth.verifyOtp({ phone: formatted, token: otp, type: "sms" });
    if (error) { setError(error.message); setLoading(false); }
    else router.push(redirect);
  };

  const tryAutoReadOtp = async () => {
    if ("OTPCredential" in window) {
      try {
        const ac = new AbortController();
        setTimeout(() => ac.abort(), 60000);
        const cred: any = await navigator.credentials.get({ otp: { transport: ["sms"] }, signal: ac.signal } as any);
        if (cred?.code) setOtp(cred.code);
      } catch { /* Auto-read not supported or timed out */ }
    }
  };

  const inputClass = "w-full px-4 py-3 rounded-xl bg-black/30 border border-[var(--gold-royal)]/30 text-[var(--text-cream)] placeholder:text-[var(--gold-royal)]/40 font-body text-sm focus:outline-none focus:border-[var(--gold-bright)]/60 focus:ring-1 focus:ring-[var(--gold-bright)]/30 transition-all";
  const btnPrimary = "w-full py-3 rounded-xl font-nav text-xs tracking-[0.15em] uppercase font-semibold transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2";

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 relative">
      {/* Background */}
      <div className="fixed inset-0 flex items-center justify-center pointer-events-none select-none z-0" aria-hidden="true">
        <img src="/nataraja-bg.png" alt="" className="w-[708px] h-[708px] object-contain opacity-[0.04]" draggable={false} />
      </div>

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative z-10 w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-block mb-6">
            <h1 className="font-display text-3xl text-gradient-gold">Natya Samhitha</h1>
          </Link>
          <p className="font-body text-sm text-[var(--gold-royal)]/70">
            {mode === "select" ? "Sign in to access the sacred texts" : mode === "email-register" ? "Create your account" : mode === "phone" ? "Sign in with phone" : "Welcome back"}
          </p>
        </div>

        {/* Card */}
        <div className="glass-card rounded-2xl p-8 border border-[var(--gold-royal)]/20 shadow-xl shadow-[var(--shadow-warm)]">
          {error && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-4 p-3 rounded-xl bg-red-900/30 border border-red-500/30 text-red-300 text-xs font-body">
              {error}
            </motion.div>
          )}
          {success && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-4 p-3 rounded-xl bg-emerald-900/30 border border-emerald-500/30 text-emerald-300 text-xs font-body">
              {success}
            </motion.div>
          )}

          <AnimatePresence mode="wait">
            {mode === "select" && (
              <motion.div key="select" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
                <button onClick={handleGoogleSignIn} disabled={loading} className={`${btnPrimary} bg-white/10 border border-[var(--gold-royal)]/30 text-[var(--text-cream)] hover:bg-white/15 hover:border-[var(--gold-bright)]/50`}>
                  <Globe size={16} /> Sign in with Google
                </button>
                <div className="flex items-center gap-3 my-4"><div className="flex-1 h-px bg-[var(--gold-royal)]/20" /><span className="text-[0.65rem] font-nav tracking-widest text-[var(--gold-royal)]/50 uppercase">or</span><div className="flex-1 h-px bg-[var(--gold-royal)]/20" /></div>
                <button onClick={() => setMode("email-login")} className={`${btnPrimary} bg-[var(--gold-royal)]/15 border border-[var(--gold-royal)]/30 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/25`}>
                  <Mail size={16} /> Continue with Email
                </button>
                <button onClick={() => setMode("phone")} className={`${btnPrimary} bg-[var(--gold-royal)]/15 border border-[var(--gold-royal)]/30 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/25`}>
                  <Phone size={16} /> Continue with Phone
                </button>
              </motion.div>
            )}

            {(mode === "email-login" || mode === "email-register") && (
              <motion.div key="email" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button onClick={() => { setMode("select"); setError(null); }} className="flex items-center gap-1 text-[var(--gold-royal)]/70 hover:text-[var(--gold-bright)] text-xs font-nav mb-5 transition-colors">
                  <ArrowLeft size={14} /> Back
                </button>
                <form onSubmit={mode === "email-login" ? handleEmailLogin : handleEmailRegister} className="space-y-4">
                  <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} autoComplete="email" />
                  <div className="relative">
                    <input type={showPassword ? "text" : "password"} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className={inputClass} autoComplete={mode === "email-register" ? "new-password" : "current-password"} />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gold-royal)]/50 hover:text-[var(--gold-bright)]">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <button type="submit" disabled={loading} className={`${btnPrimary} bg-[var(--gold-royal)] text-[var(--maroon-black)] hover:bg-[var(--gold-bright)]`}>
                    {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                    {mode === "email-login" ? "Sign In" : "Create Account"}
                  </button>
                </form>
                <p className="mt-4 text-center text-xs font-body text-[var(--gold-royal)]/60">
                  {mode === "email-login" ? (<>Don&apos;t have an account?{" "}<button onClick={() => { setMode("email-register"); setError(null); }} className="text-[var(--gold-bright)] hover:underline">Register</button></>) : (<>Already have an account?{" "}<button onClick={() => { setMode("email-login"); setError(null); }} className="text-[var(--gold-bright)] hover:underline">Sign in</button></>)}
                </p>
              </motion.div>
            )}

            {mode === "phone" && (
              <motion.div key="phone" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button onClick={() => { setMode("select"); setError(null); setOtpSent(false); }} className="flex items-center gap-1 text-[var(--gold-royal)]/70 hover:text-[var(--gold-bright)] text-xs font-nav mb-5 transition-colors">
                  <ArrowLeft size={14} /> Back
                </button>
                {!otpSent ? (
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <span className="flex items-center px-3 rounded-xl bg-black/30 border border-[var(--gold-royal)]/30 text-[var(--gold-royal)] text-sm font-body">+91</span>
                      <input type="tel" placeholder="Phone number" value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} required className={inputClass} autoComplete="tel" />
                    </div>
                    <button onClick={handleSendOtp} disabled={loading || phone.length < 10} className={`${btnPrimary} bg-[var(--gold-royal)] text-[var(--maroon-black)] hover:bg-[var(--gold-bright)]`}>
                      {loading ? <Loader2 size={16} className="animate-spin" /> : null} Send OTP
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="space-y-4">
                    <p className="text-xs font-body text-[var(--gold-royal)]/70 mb-2">OTP sent to +91{phone}</p>
                    <input type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Enter 6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} required maxLength={6} className={`${inputClass} text-center text-lg tracking-[0.5em]`} />
                    <button type="submit" disabled={loading || otp.length < 6} className={`${btnPrimary} bg-[var(--gold-royal)] text-[var(--maroon-black)] hover:bg-[var(--gold-bright)]`}>
                      {loading ? <Loader2 size={16} className="animate-spin" /> : null} Verify & Sign In
                    </button>
                    <button type="button" onClick={() => { setOtpSent(false); setOtp(""); }} className="w-full text-center text-xs font-body text-[var(--gold-royal)]/60 hover:text-[var(--gold-bright)]">
                      Resend OTP
                    </button>
                  </form>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <p className="mt-6 text-center text-[0.6rem] font-body text-[var(--gold-royal)]/40">
          By signing in, you agree to respect the sacred nature of these texts.
        </p>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<div className="min-h-screen flex items-center justify-center"><p className="font-nav text-sm tracking-widest text-[var(--gold-royal)] animate-pulse">Loading...</p></div>}><LoginForm /></Suspense>;
}

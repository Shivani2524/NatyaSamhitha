"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { Mail, Phone, Globe, Eye, EyeOff, ArrowLeft, Loader2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

type AuthMode = "select" | "email-login" | "email-register" | "phone";

/* ─── Password Strength Calculator ─── */
function getPasswordStrength(pw: string): { level: number; label: string; color: string; width: string } {
  if (!pw || pw.length === 0) return { level: 0, label: "", color: "transparent", width: "0%" };

  const hasLetters = /[a-zA-Z]/.test(pw);
  const hasNumbers = /[0-9]/.test(pw);
  const hasSymbols = /[.\-@]/.test(pw);
  const isLong = pw.length >= 8;
  const isMin = pw.length >= 6;

  if (!isMin) {
    return { level: 1, label: "Very Weak", color: "#ef4444", width: "25%" };
  }
  if (isMin && !(hasLetters && hasNumbers)) {
    return { level: 2, label: "Weak", color: "#f97316", width: "50%" };
  }
  if (isMin && hasLetters && hasNumbers && !isLong) {
    return { level: 3, label: "Okay", color: "#a3e635", width: "75%" };
  }
  if (isLong && hasLetters && hasNumbers && hasSymbols) {
    return { level: 4, label: "Excellent", color: "#22c55e", width: "100%" };
  }
  // 8+ chars with letters + numbers but no symbols
  if (isLong && hasLetters && hasNumbers) {
    return { level: 3, label: "Okay", color: "#a3e635", width: "75%" };
  }
  // Fallback for 6+ with letters+numbers+symbols but under 8 chars
  if (isMin && hasLetters && hasNumbers && hasSymbols) {
    return { level: 3, label: "Okay", color: "#a3e635", width: "75%" };
  }

  return { level: 2, label: "Weak", color: "#f97316", width: "50%" };
}

function LoginForm() {
  const [mode, setMode] = useState<AuthMode>("select");

  // Login fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Registration fields
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [regOtpSent, setRegOtpSent] = useState(false);
  const [regOtp, setRegOtp] = useState("");

  // Phone login fields
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);

  // Shared
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
  const supabase = createClient();

  const passwordStrength = useMemo(() => getPasswordStrength(regPassword), [regPassword]);
  const passwordsMatch = regConfirmPassword.length > 0 && regPassword === regConfirmPassword;
  const passwordsMismatch = regConfirmPassword.length > 0 && regPassword !== regConfirmPassword;

  /* ─── Reset helper ─── */
  const resetAll = () => {
    setError(null);
    setSuccess(null);
    setRegOtpSent(false);
    setRegOtp("");
    setOtpSent(false);
    setOtp("");
  };

  /* ─── Google Sign In ─── */
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${redirect}` },
    });
    if (error) { setError(error.message); setLoading(false); }
  };

  /* ─── Email Login ─── */
  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) { setError(error.message); setLoading(false); }
    else router.push(redirect);
  };

  /* ─── Email Registration (Step 1: Sign up & send OTP to email) ─── */
  const handleEmailRegister = async () => {
    if (regPassword !== regConfirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (passwordStrength.level < 2) {
      setError("Password is too weak. Use at least 6 characters with letters and numbers.");
      return;
    }

    setLoading(true); setError(null); setSuccess(null);
    const { data, error } = await supabase.auth.signUp({
      email: regEmail,
      password: regPassword,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${redirect}`,
      },
    });
    if (error) {
      setError(error.message);
      setLoading(false);
    } else if (data?.session) {
      // If email confirmations are disabled, we get a session immediately
      router.push(redirect);
    } else {
      setRegOtpSent(true);
      setSuccess("A 6-digit verification code has been sent to your email.");
      setLoading(false);
      setTimeout(() => setSuccess(null), 6000);
    }
  };

  /* ─── Email Registration (Step 2: Verify OTP) ─── */
  const handleVerifyRegOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true); setError(null);
    const { error } = await supabase.auth.verifyOtp({
      email: regEmail,
      token: regOtp,
      type: "signup",
    });
    if (error) { setError(error.message); setLoading(false); }
    else router.push(redirect);
  };

  /* ─── Phone OTP ─── */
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

  const headerText = () => {
    switch (mode) {
      case "select": return "Sign in to access the sacred texts";
      case "email-login": return "Welcome back";
      case "email-register": return "Create your account";
      case "phone": return "Sign in with phone";
    }
  };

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
          <p className="font-body text-sm text-[var(--gold-royal)]/70">{headerText()}</p>
        </div>

        {/* Card */}
        <div className="glass-card rounded-2xl p-8 border border-[var(--gold-royal)]/20 shadow-xl shadow-[var(--shadow-warm)]">
          {/* Notifications */}
          <AnimatePresence>
            {error && (
              <motion.div key="error" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-4 p-3 rounded-xl bg-red-900/30 border border-red-500/30 text-red-300 text-xs font-body overflow-hidden">
                {error}
              </motion.div>
            )}
            {success && (
              <motion.div key="success" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mb-4 p-3 rounded-xl bg-emerald-900/30 border border-emerald-500/30 text-emerald-300 text-xs font-body overflow-hidden">
                {success}
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait">
            {/* ═══════ MODE: SELECT ═══════ */}
            {mode === "select" && (
              <motion.div key="select" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-3">
                <button onClick={handleGoogleSignIn} disabled={loading} className={`${btnPrimary} bg-white/10 border border-[var(--gold-royal)]/30 text-[var(--text-cream)] hover:bg-white/15 hover:border-[var(--gold-bright)]/50`}>
                  <Globe size={16} /> Sign in with Google
                </button>
                <div className="flex items-center gap-3 my-4"><div className="flex-1 h-px bg-[var(--gold-royal)]/20" /><span className="text-[0.65rem] font-nav tracking-widest text-[var(--gold-royal)]/50 uppercase">or</span><div className="flex-1 h-px bg-[var(--gold-royal)]/20" /></div>
                <button onClick={() => { setMode("email-login"); resetAll(); }} className={`${btnPrimary} bg-[var(--gold-royal)]/15 border border-[var(--gold-royal)]/30 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/25`}>
                  <Mail size={16} /> Continue with Email
                </button>
                <button onClick={() => { setMode("phone"); resetAll(); }} className={`${btnPrimary} bg-[var(--gold-royal)]/15 border border-[var(--gold-royal)]/30 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/25`}>
                  <Phone size={16} /> Continue with Phone
                </button>
              </motion.div>
            )}

            {/* ═══════ MODE: EMAIL LOGIN ═══════ */}
            {mode === "email-login" && (
              <motion.div key="email-login" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button onClick={() => { setMode("select"); resetAll(); }} className="flex items-center gap-1 text-[var(--gold-royal)]/70 hover:text-[var(--gold-bright)] text-xs font-nav mb-5 transition-colors">
                  <ArrowLeft size={14} /> Back
                </button>
                <form onSubmit={handleEmailLogin} className="space-y-4">
                  <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} autoComplete="email" />
                  <div className="relative">
                    <input type={showPassword ? "text" : "password"} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className={inputClass} autoComplete="current-password" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gold-royal)]/50 hover:text-[var(--gold-bright)]">
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <button type="submit" disabled={loading} className={`${btnPrimary} bg-[var(--gold-royal)] text-[var(--maroon-black)] hover:bg-[var(--gold-bright)]`}>
                    {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                    Sign In
                  </button>
                </form>
                <p className="mt-4 text-center text-xs font-body text-[var(--gold-royal)]/60">
                  Don&apos;t have an account?{" "}<button onClick={() => { setMode("email-register"); resetAll(); }} className="text-[var(--gold-bright)] hover:underline">Register</button>
                </p>
              </motion.div>
            )}

            {/* ═══════ MODE: EMAIL REGISTER ═══════ */}
            {mode === "email-register" && (
              <motion.div key="email-register" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button onClick={() => { setMode("select"); resetAll(); }} className="flex items-center gap-1 text-[var(--gold-royal)]/70 hover:text-[var(--gold-bright)] text-xs font-nav mb-5 transition-colors">
                  <ArrowLeft size={14} /> Back
                </button>

                {!regOtpSent ? (
                  /* ── Registration Form ── */
                  <div className="space-y-4">
                    {/* Email */}
                    <input
                      type="email"
                      placeholder="Email address"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      required
                      className={inputClass}
                      autoComplete="email"
                    />

                    {/* Password */}
                    <div>
                      <div className="relative">
                        <input
                          type={showRegPassword ? "text" : "password"}
                          placeholder="Password"
                          value={regPassword}
                          onChange={(e) => setRegPassword(e.target.value)}
                          required
                          minLength={6}
                          className={inputClass}
                          autoComplete="new-password"
                        />
                        <button type="button" onClick={() => setShowRegPassword(!showRegPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gold-royal)]/50 hover:text-[var(--gold-bright)]">
                          {showRegPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>

                      {/* Password Strength Bar */}
                      {regPassword.length > 0 && (
                        <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="mt-2">
                          <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <motion.div
                              className="h-full rounded-full"
                              initial={{ width: "0%" }}
                              animate={{ width: passwordStrength.width, backgroundColor: passwordStrength.color }}
                              transition={{ duration: 0.4, ease: "easeOut" }}
                            />
                          </div>
                          <p className="mt-1 text-[0.65rem] font-nav tracking-wider" style={{ color: passwordStrength.color }}>
                            {passwordStrength.label}
                          </p>
                        </motion.div>
                      )}
                    </div>

                    {/* Confirm Password */}
                    <div>
                      <div className="relative">
                        <input
                          type={showRegConfirmPassword ? "text" : "password"}
                          placeholder="Re-enter password"
                          value={regConfirmPassword}
                          onChange={(e) => setRegConfirmPassword(e.target.value)}
                          required
                          minLength={6}
                          className={`${inputClass} ${passwordsMismatch ? "border-red-500/60 focus:border-red-500/80 focus:ring-red-500/30" : ""} ${passwordsMatch ? "border-emerald-500/60 focus:border-emerald-500/80 focus:ring-emerald-500/30" : ""}`}
                          autoComplete="new-password"
                        />
                        <button type="button" onClick={() => setShowRegConfirmPassword(!showRegConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--gold-royal)]/50 hover:text-[var(--gold-bright)]">
                          {showRegConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                        </button>
                      </div>
                      {passwordsMismatch && (
                        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 text-[0.65rem] font-nav tracking-wider text-red-400">
                          Passwords do not match
                        </motion.p>
                      )}
                      {passwordsMatch && (
                        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-1 text-[0.65rem] font-nav tracking-wider text-emerald-400">
                          Passwords match ✓
                        </motion.p>
                      )}
                    </div>

                    {/* Password Rules */}
                    <div className="text-[0.6rem] font-body text-[var(--gold-royal)]/50 space-y-0.5 pl-1">
                      <p>• Minimum 6 characters (8+ recommended)</p>
                      <p>• Mix of letters and numbers required</p>
                      <p>• Symbols like <span className="text-[var(--gold-bright)]/70 font-mono">. - @</span> make it stronger</p>
                    </div>

                    {/* Generate OTP Button */}
                    <button
                      onClick={handleEmailRegister}
                      disabled={loading || !regEmail || regPassword.length < 6 || passwordsMismatch || !regConfirmPassword}
                      className={`${btnPrimary} bg-[var(--gold-royal)] text-[var(--maroon-black)] hover:bg-[var(--gold-bright)]`}
                    >
                      {loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
                      Generate OTP
                    </button>
                  </div>
                ) : (
                  /* ── OTP Verification ── */
                  <form onSubmit={handleVerifyRegOtp} className="space-y-4">
                    <div className="text-center mb-2">
                      <ShieldCheck size={32} className="mx-auto text-[var(--gold-bright)] mb-2" />
                      <p className="text-xs font-body text-[var(--gold-royal)]/70">
                        Verification code sent to
                      </p>
                      <p className="text-sm font-nav text-[var(--gold-bright)] mt-1 lowercase">{regEmail}</p>
                    </div>

                    <input
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="Enter 6-digit code"
                      value={regOtp}
                      onChange={(e) => setRegOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      required
                      maxLength={6}
                      className={`${inputClass} text-center text-lg tracking-[0.5em] font-mono`}
                    />

                    <button
                      type="submit"
                      disabled={loading || regOtp.length < 6}
                      className={`${btnPrimary} bg-[var(--gold-royal)] text-[var(--maroon-black)] hover:bg-[var(--gold-bright)]`}
                    >
                      {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                      Verify & Create Account
                    </button>

                    <button
                      type="button"
                      onClick={() => { setRegOtpSent(false); setRegOtp(""); setError(null); }}
                      className="w-full text-center text-xs font-body text-[var(--gold-royal)]/60 hover:text-[var(--gold-bright)]"
                    >
                      ← Back to registration
                    </button>
                  </form>
                )}

                {!regOtpSent && (
                  <p className="mt-4 text-center text-xs font-body text-[var(--gold-royal)]/60">
                    Already have an account?{" "}<button onClick={() => { setMode("email-login"); resetAll(); }} className="text-[var(--gold-bright)] hover:underline">Sign in</button>
                  </p>
                )}
              </motion.div>
            )}

            {/* ═══════ MODE: PHONE ═══════ */}
            {mode === "phone" && (
              <motion.div key="phone" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <button onClick={() => { setMode("select"); resetAll(); }} className="flex items-center gap-1 text-[var(--gold-royal)]/70 hover:text-[var(--gold-bright)] text-xs font-nav mb-5 transition-colors">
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

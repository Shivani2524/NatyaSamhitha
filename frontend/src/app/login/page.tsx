"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { Mail, Phone, Eye, EyeOff, Loader2, ArrowLeft, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

type AuthMode = "signin" | "register" | "forgot";

/* ─── Password Strength Calculator ─── */
function getPasswordStrength(pw: string) {
  if (!pw) return { level: 0, color: "transparent", width: "0%" };
  const hasLetters = /[a-zA-Z]/.test(pw);
  const hasNumbers = /[0-9]/.test(pw);
  const hasSymbols = /[.\-@]/.test(pw);
  const isMin = pw.length >= 8;

  if (!isMin) return { level: 1, color: "#ef4444", width: "33%" };
  if (isMin && hasLetters && hasNumbers && !hasSymbols) return { level: 2, color: "#f59e0b", width: "66%" };
  if (isMin && hasLetters && hasNumbers && hasSymbols) return { level: 3, color: "#22c55e", width: "100%" };
  return { level: 1, color: "#ef4444", width: "33%" };
}

// Shake animation variants
const shakeVariants = {
  shake: {
    x: [0, -8, 8, -8, 8, 0],
    transition: { duration: 0.3 }
  }
};

function AuthContent() {
  const [mode, setMode] = useState<AuthMode>("signin");
  
  // Fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  
  // States
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shakeField, setShakeField] = useState<string | null>(null);

  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect") || "/";
  const supabase = createClient();

  const passwordStrength = useMemo(() => getPasswordStrength(password), [password]);
  const passwordsMatch = confirmPassword.length > 0 && password === confirmPassword;

  // Clear errors when switching modes
  useEffect(() => {
    setError(null);
    setSuccess(null);
    setShakeField(null);
  }, [mode]);

  const triggerError = (field: string, msg: string) => {
    setError(msg);
    setShakeField(field);
    setTimeout(() => setShakeField(null), 300);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return triggerError("email", "Email is required");
    if (!password) return triggerError("password", "Password is required");

    setLoading(true); setError(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      triggerError("form", error.message);
      setLoading(false);
    } else {
      setSuccess("Success");
      setTimeout(() => router.push(redirect), 500);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return triggerError("name", "Full name is required");
    if (!email) return triggerError("email", "Email is required");
    if (password.length < 8) return triggerError("password", "Password must be at least 8 characters");
    if (password !== confirmPassword) return triggerError("confirmPassword", "Passwords do not match");
    if (!agreeTerms) return triggerError("terms", "You must agree to the terms");

    setLoading(true); setError(null); setSuccess(null);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: name },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${redirect}`,
      },
    });
    if (error) {
      triggerError("form", error.message);
      setLoading(false);
    } else if (data?.session) {
      // If email confirmations are disabled, we get a session immediately
      router.push(redirect);
    } else {
      setSuccess("Account created! Please check your email to verify.");
      setLoading(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return triggerError("email", "Email is required");
    setLoading(true); setError(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      triggerError("form", error.message);
      setLoading(false);
    } else {
      setSuccess("Reset link sent to your email.");
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    setLoading(true); setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${redirect}` },
    });
    if (error) { triggerError("form", error.message); setLoading(false); }
  };

  // Common UI classes
  const labelClass = "block font-['var(--font-nav)'] uppercase tracking-[2.5px] text-[10px] text-[rgba(255,190,60,0.55)] mb-1.5";
  const inputClass = (fieldId: string) => `
    w-full px-4 py-2.5 rounded text-[var(--font-eb-garamond)] italic text-[#ffe9a0] text-lg
    bg-[rgba(255,255,255,0.07)] border outline-none transition-all duration-200
    ${shakeField === fieldId ? "border-red-400" : "border-[rgba(255,180,50,0.28)] focus:border-[rgba(255,180,50,0.65)] focus:shadow-[0_0_8px_rgba(255,180,50,0.3)]"}
    placeholder:text-[rgba(255,210,120,0.55)]
  `;
  const btnClass = `
    w-full py-3.5 rounded font-['var(--font-nav)'] uppercase tracking-[3px] text-xs font-semibold
    border border-[rgba(255,180,50,0.4)] text-[#ffe9a0]
    bg-[rgba(200,120,10,0.35)] hover:bg-[rgba(200,120,10,0.55)] 
    active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2
    disabled:opacity-50 disabled:cursor-not-allowed
  `;

  return (
    <div className="min-h-screen w-full relative flex items-center overflow-hidden">
      
      {/* Layer 1: Static background image — NEVER moves */}
      <div 
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: "url('/red-grainy-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center center",
        }}
      />

      {/* Layer 2: ONLY the mandala lines rotate — transparent PNG overlay */}
      <motion.img
        src="/mandala-overlay.png"
        alt=""
        draggable={false}
        className="fixed pointer-events-none z-[1]"
        style={{
          right: "-8vw",
          top: "50%",
          width: "84vh",
          height: "84vh",
          y: "-50%",
          opacity: 0.85,
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 80, repeat: Infinity, ease: "linear" }}
      />

      {/* Layer 3: Static gradient overlay — strictly does NOT move */}
      <div 
        className="fixed inset-0 z-[2] hidden lg:block pointer-events-none"
        style={{
          background: "linear-gradient(100deg, rgba(50, 8, 0, 0.92) 0%, rgba(50, 8, 0, 0.72) 45%, rgba(50, 8, 0, 0.08) 100%)"
        }}
      />
      {/* Mobile/Tablet Static Overlay */}
      <div 
        className="fixed inset-0 z-[2] lg:hidden pointer-events-none"
        style={{
          background: "linear-gradient(to bottom, rgba(50,8,0,0.2) 0%, rgba(30,0,0,0.8) 50%, rgba(20,0,0,0.95) 100%)"
        }}
      />

      {/* Card Panel */}
      <motion.div 
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`
          relative z-[10] w-full max-w-[360px] mx-auto lg:ml-[10%] xl:ml-[15%]
          bg-[rgba(30,0,0,0.68)] border border-[rgba(200,148,58,0.40)]
          backdrop-blur-[6px] p-6 sm:p-8 flex flex-col
          rounded-t-[20px] lg:rounded-[14px]
          mt-auto lg:mt-0 h-[85vh] lg:h-auto overflow-y-auto scrollbar-hide
        `}
      >
        
        {/* Logo / Brand Header */}
        <div className="flex flex-col items-center mb-8 shrink-0">
          <div className="w-12 h-12 rounded-full border border-[rgba(255,180,50,0.4)] flex items-center justify-center mb-3">
            {/* Diamond SVG */}
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2L2 12L12 22L22 12L12 2Z" stroke="#ffd080" strokeWidth="1.5" strokeLinejoin="round"/>
              <path d="M12 6L6 12L12 18L18 12L12 6Z" stroke="rgba(255,190,60,0.55)" strokeWidth="1" strokeLinejoin="round"/>
            </svg>
          </div>
          <h1 className="font-['var(--font-cinzel-decorative)'] text-[28px] text-[#ffd080] mb-1 text-center">
            Natya Samhitha
          </h1>
          <p className="font-['var(--font-nav)'] tracking-[3px] text-[9px] text-[rgba(255,190,60,0.55)] uppercase text-center">
            Classical Arts Repository
          </p>
        </div>

        {/* Global Error/Success Message */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-4 text-center">
            <p className="font-['var(--font-eb-garamond)'] italic text-red-400 text-sm" role="alert">{error}</p>
          </motion.div>
        )}
        {success && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-4 text-center">
            <p className="font-['var(--font-eb-garamond)'] italic text-[#22c55e] text-sm" role="alert">{success}</p>
          </motion.div>
        )}

        <AnimatePresence mode="wait">
          
          {/* ═════ FORGOT PASSWORD FLOW ═════ */}
          {mode === "forgot" ? (
            <motion.div key="forgot" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
              <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl text-[#ffe9a0] mb-1">Restore Access</h2>
              <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.55)] text-sm mb-6">We'll send a reset link to your email</p>
              
              <form onSubmit={handleForgot} className="space-y-5">
                <motion.div variants={shakeVariants} animate={shakeField === "email" ? "shake" : ""}>
                  <label htmlFor="reset-email" className={labelClass}>Email Address</label>
                  <input id="reset-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputClass("email")} />
                </motion.div>
                
                <button type="submit" disabled={loading} className={`${btnClass} mt-2`}>
                  {loading ? <Loader2 size={16} className="animate-spin" /> : "SEND RESET LINK"}
                </button>
              </form>

              <div className="mt-6 text-center">
                <button onClick={() => setMode("signin")} className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors text-sm">
                  &larr; Return to Sign In
                </button>
              </div>
            </motion.div>
          ) : (
            
            /* ═════ SIGN IN & REGISTER TABS ═════ */
            <motion.div key="auth-tabs" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }}>
              
              {/* Tab Switcher */}
              <div className="flex mb-8 border-b border-[rgba(255,180,50,0.20)]">
                <button 
                  onClick={() => setMode("signin")}
                  className={`flex-1 pb-3 text-center font-['var(--font-nav)'] uppercase tracking-[2px] text-xs transition-all duration-300
                    ${mode === "signin" ? "text-[#ffd080] border-b-2 border-[#ffb830]" : "text-[rgba(255,190,60,0.55)] border-b-2 border-transparent hover:text-[#ffd080]"}
                  `}
                >
                  Sign In
                </button>
                <button 
                  onClick={() => setMode("register")}
                  className={`flex-1 pb-3 text-center font-['var(--font-nav)'] uppercase tracking-[2px] text-xs transition-all duration-300
                    ${mode === "register" ? "text-[#ffd080] border-b-2 border-[#ffb830]" : "text-[rgba(255,190,60,0.55)] border-b-2 border-transparent hover:text-[#ffd080]"}
                  `}
                >
                  Register
                </button>
              </div>

              {/* Form Content */}
              <AnimatePresence mode="wait">
                
                {/* ─── SIGN IN ─── */}
                {mode === "signin" && (
                  <motion.div key="signin-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl text-[#ffe9a0] mb-1">Welcome Back</h2>
                    <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.55)] text-sm mb-6">Enter the sacred stage once more</p>

                    <form onSubmit={handleSignIn} className="space-y-4">
                      <motion.div variants={shakeVariants} animate={shakeField === "email" ? "shake" : ""}>
                        <label htmlFor="signin-email" className={labelClass}>Email Address</label>
                        <input id="signin-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputClass("email")} />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "password" ? "shake" : ""}>
                        <label htmlFor="signin-password" className={labelClass}>Password</label>
                        <div className="relative">
                          <input id="signin-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className={inputClass("password")} />
                          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors">
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                      </motion.div>

                      <div className="flex justify-end mt-1 mb-6">
                        <button type="button" onClick={() => setMode("forgot")} className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] text-sm transition-colors">
                          Forgot your password?
                        </button>
                      </div>

                      <button type="submit" disabled={loading || success === "Success"} className={`${btnClass} ${success === "Success" ? "!bg-[#22c55e] !border-[#22c55e] !text-white" : ""}`}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : success === "Success" ? <CheckCircle2 size={16} /> : "ENTER THE STAGE"}
                      </button>
                    </form>

                    <div className="flex items-center gap-3 my-6">
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                      <span className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] text-sm">or continue with</span>
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                    </div>

                    <button type="button" onClick={handleGoogle} className="w-full py-3 mb-3 rounded border border-white/20 hover:bg-white/5 transition-all flex items-center justify-center gap-2 text-white font-['var(--font-nav)'] uppercase tracking-widest text-[10px]">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l3.68-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                      Sign in with Google
                    </button>

                    <div className="flex gap-3">
                      <button type="button" className="flex-1 py-3 border border-white/10 rounded hover:bg-white/5 transition-all text-[rgba(255,210,120,0.8)] flex justify-center items-center font-['var(--font-nav)'] uppercase tracking-widest text-[9px] gap-2">
                        <Mail size={12} /> Email Link
                      </button>
                      <button type="button" className="flex-1 py-3 border border-white/10 rounded hover:bg-white/5 transition-all text-[rgba(255,210,120,0.8)] flex justify-center items-center font-['var(--font-nav)'] uppercase tracking-widest text-[9px] gap-2">
                        <Phone size={12} /> Phone OTP
                      </button>
                    </div>

                    <div className="mt-8 text-center space-y-2">
                      <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] text-sm">
                        Don't have an account? <button onClick={() => setMode("register")} className="text-[#ffd080] hover:underline underline-offset-4">Create one here</button>
                      </p>
                      <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.3)] text-[11px]">
                        By signing in, you respect the sacred nature of these texts.
                      </p>

                    </div>

                  </motion.div>
                )}

                {/* ─── REGISTER ─── */}
                {mode === "register" && (
                  <motion.div key="register-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl text-[#ffe9a0] mb-1">Join the Tradition</h2>
                    <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.55)] text-sm mb-6">Begin your classical arts journey</p>

                    <form onSubmit={handleRegister} className="space-y-4">
                      <motion.div variants={shakeVariants} animate={shakeField === "name" ? "shake" : ""}>
                        <label htmlFor="reg-name" className={labelClass}>Full Name</label>
                        <input id="reg-name" type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Bharata Muni" className={inputClass("name")} />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "email" ? "shake" : ""}>
                        <label htmlFor="reg-email" className={labelClass}>Email Address</label>
                        <input id="reg-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputClass("email")} />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "password" ? "shake" : ""}>
                        <label htmlFor="reg-password" className={labelClass}>Create Password</label>
                        <div className="relative mb-1">
                          <input id="reg-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className={inputClass("password")} />
                          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors">
                            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                          </button>
                        </div>
                        {/* Strength Bar */}
                        <div className="w-full h-1 bg-[rgba(255,255,255,0.1)] rounded overflow-hidden">
                          <motion.div className="h-full" animate={{ width: passwordStrength.width, backgroundColor: passwordStrength.color }} transition={{ duration: 0.3 }} />
                        </div>
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "confirmPassword" ? "shake" : ""}>
                        <label htmlFor="reg-confirm" className={labelClass}>Confirm Password</label>
                        <input id="reg-confirm" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" className={inputClass("confirmPassword")} />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "terms" ? "shake" : ""} className="flex items-start gap-3 py-2">
                        <div className="relative flex items-center justify-center mt-0.5">
                          <input id="reg-terms" type="checkbox" checked={agreeTerms} onChange={e => setAgreeTerms(e.target.checked)} className="peer appearance-none w-4 h-4 border border-[rgba(255,180,50,0.5)] rounded bg-[rgba(255,255,255,0.05)] checked:bg-[#ffb830] checked:border-[#ffb830] cursor-pointer transition-all" />
                          <svg className="absolute w-3 h-3 pointer-events-none opacity-0 peer-checked:opacity-100 text-[#320800]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        </div>
                        <label htmlFor="reg-terms" className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.7)] text-sm cursor-pointer leading-tight">
                          I agree to the Terms of Service and Privacy Policy
                        </label>
                      </motion.div>

                      <button type="submit" disabled={loading} className={`${btnClass} mt-2`}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : "BEGIN THE JOURNEY"}
                      </button>
                    </form>

                    <div className="flex items-center gap-3 my-5">
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                      <span className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] text-sm">or</span>
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                    </div>

                    <button type="button" onClick={handleGoogle} className="w-full py-3 mb-2 rounded border border-white/20 hover:bg-white/5 transition-all flex items-center justify-center gap-2 text-white font-['var(--font-nav)'] uppercase tracking-widest text-[10px]">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l3.68-2.84z" fill="#FBBC05"/><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/></svg>
                      Continue with Google
                    </button>

                    <div className="mt-6 text-center">
                      <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] text-sm">
                        Already have an account? <button onClick={() => setMode("signin")} className="text-[#ffd080] hover:underline underline-offset-4">Sign in here</button>
                      </p>
                    </div>

                  </motion.div>
                )}

              </AnimatePresence>
            </motion.div>
          )}

        </AnimatePresence>
      </motion.div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[rgba(30,0,0,1)] flex items-center justify-center">
        <Loader2 className="animate-spin text-[#ffd080]" size={32} />
      </div>
    }>
      <AuthContent />
    </Suspense>
  );
}

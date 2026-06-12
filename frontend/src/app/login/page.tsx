"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { Eye, EyeOff, Loader2, CheckCircle2, Info, BookOpen, Award, Scale } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { termsSections } from "@/app/settings/sections/TermsSection";

type AuthMode = "signin" | "register" | "forgot" | "finish-signup";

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
  const [role, setRole] = useState<"learner" | "guru">("learner");
  const [academyReg, setAcademyReg] = useState("");

  // Terms & Conditions States
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [hasReadTerms, setHasReadTerms] = useState(false);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  const [showInfoTooltip, setShowInfoTooltip] = useState(false);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const isAtBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 10;
    if (isAtBottom) {
      setScrolledToBottom(true);
    }
  };

  const handleCheckboxClick = (e: React.MouseEvent<HTMLInputElement>) => {
    if (!hasReadTerms) {
      e.preventDefault();
      setShowInfoTooltip(true);
    }
  };

  const handleLabelClick = (e: React.MouseEvent<HTMLLabelElement>) => {
    if (!hasReadTerms) {
      e.preventDefault();
      setShowInfoTooltip(true);
    }
  };

  const [usernameAvailable, setUsernameAvailable] = useState<boolean | null>(null);
  const [checkingUsername, setCheckingUsername] = useState(false);
  const [showUsernameInput, setShowUsernameInput] = useState(false);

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
    setAgreeTerms(false);
    setHasReadTerms(false);
    setScrolledToBottom(false);
    setShowInfoTooltip(false);
    setShowTermsModal(false);
    setUsernameAvailable(null);
    setAcademyReg("");
  }, [mode]);

  // Check session on mount and when searchParams change
  useEffect(() => {
    const checkSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const hasUsername = !!user.user_metadata?.username;
        if (hasUsername) {
          router.push(redirect);
        } else {
          const isFinishSignup = searchParams.get("finish-signup") === "true";
          if (!isFinishSignup) {
            router.push(`/login?finish-signup=true&redirect=${encodeURIComponent(redirect)}`);
          }
        }
      }
    };
    checkSession();
  }, [supabase, router, redirect, searchParams]);

  useEffect(() => {
    const isFinishSignup = searchParams.get("finish-signup") === "true";
    if (isFinishSignup) {
      setMode("finish-signup");
      const storedUsername = sessionStorage.getItem("reg_username");
      const storedRole = sessionStorage.getItem("reg_role");
      const storedAcademyReg = sessionStorage.getItem("reg_academy_reg");
      if (storedUsername) {
        setName(storedUsername);
        setShowUsernameInput(false);
      } else {
        setShowUsernameInput(true);
      }
      if (storedRole && (storedRole === "learner" || storedRole === "guru")) {
        setRole(storedRole as "learner" | "guru");
      }
      if (storedAcademyReg) {
        setAcademyReg(storedAcademyReg);
      }
    }
  }, [searchParams]);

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

  const checkUsernameAvailability = async (username: string) => {
    if (!username || username.length < 3) { setUsernameAvailable(null); return; }
    setCheckingUsername(true);
    try {
      const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
      const res = await fetch(`${API_BASE}/api/v1/community/username/check?username=${encodeURIComponent(username)}`);
      const data = await res.json();
      setUsernameAvailable(data?.available !== false);
    } catch { setUsernameAvailable(null); }
    setCheckingUsername(false);
  };

  const handleRegisterOAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return triggerError("name", "Username is required");
    const specialCharsRegex = /[^a-z0-9_-]/;
    if (specialCharsRegex.test(name)) return triggerError("name", "Only lowercase letters, numbers, hyphens, and underscores are allowed");
    if (usernameAvailable === false) return triggerError("name", "Username is already taken");
    
    // double check availability if not yet checked
    if (usernameAvailable === null) {
      setCheckingUsername(true);
      try {
        const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const res = await fetch(`${API_BASE}/api/v1/community/username/check?username=${encodeURIComponent(name)}`);
        const data = await res.json();
        if (data?.available === false) {
          setCheckingUsername(false);
          setUsernameAvailable(false);
          return triggerError("name", "Username is already taken");
        }
        setUsernameAvailable(true);
      } catch {
        // proceed
      }
      setCheckingUsername(false);
    }

    setLoading(true); setError(null);
    
    // Validate academy reg for guru
    if (role === "guru" && !academyReg.trim()) {
      return triggerError("academy", "Academy Registration Number is required for Guru registration");
    }

    // Store in sessionStorage so it persists through Google OAuth flow
    sessionStorage.setItem("reg_username", name);
    sessionStorage.setItem("reg_role", role);
    if (role === "guru") {
      sessionStorage.setItem("reg_academy_reg", academyReg.trim());
    } else {
      sessionStorage.removeItem("reg_academy_reg");
    }
    
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/login?finish-signup=true")}`
      }
    });
    
    if (error) {
      triggerError("form", error.message);
      setLoading(false);
    }
  };

  const handleFinishSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // Validate username if they had to enter it
    if (!name) return triggerError("name", "Username is required");
    const specialCharsRegex = /[^a-z0-9_-]/;
    if (specialCharsRegex.test(name)) return triggerError("name", "Only lowercase letters, numbers, hyphens, and underscores are allowed");
    if (usernameAvailable === false) return triggerError("name", "Username is already taken");

    // Double check username availability if not checked yet
    if (usernameAvailable === null) {
      setCheckingUsername(true);
      try {
        const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const res = await fetch(`${API_BASE}/api/v1/community/username/check?username=${encodeURIComponent(name)}`);
        const data = await res.json();
        if (data?.available === false) {
          setCheckingUsername(false);
          setUsernameAvailable(false);
          return triggerError("name", "Username is already taken");
        }
        setUsernameAvailable(true);
      } catch {
        // proceed
      }
      setCheckingUsername(false);
    }

    // Validate password requirements
    const hasLetters = /[a-zA-Z]/.test(password);
    const hasNumbers = /[0-9]/.test(password);
    const hasSymbols = /[.\-@]/.test(password);
    if (password.length < 8 || !hasLetters || !hasNumbers || !hasSymbols) {
      return triggerError("password", "Password does not meet requirements (minimum 8 chars, 1 letter, 1 number, 1 special char: . - @)");
    }
    if (password !== confirmPassword) {
      return triggerError("confirmPassword", "Passwords do not match");
    }
    if (!agreeTerms) {
      return triggerError("terms", "You must agree to the Terms & Conditions");
    }

    setLoading(true);

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        setLoading(false);
        return triggerError("form", "No active session found. Please register again.");
      }

      // Update password & metadata (username, display_name, role)
      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
        data: {
          username: name,
          full_name: name,
          display_name: name,
          role: role
        }
      });

      if (updateError) {
        triggerError("form", updateError.message);
        setLoading(false);
        return;
      }

      // Backend sync
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        const res = await fetch(`${API_BASE}/api/v1/community/profile/sync`, {
          headers: { Authorization: `Bearer ${session.access_token}` }
        });
        if (!res.ok) {
          console.error("Backend profile sync failed on register finish");
        }

        // If role is guru, submit guru application
        if (role === "guru") {
          try {
            await fetch(`${API_BASE}/api/v1/community/guru-application`, {
              method: "POST",
              headers: {
                Authorization: `Bearer ${session.access_token}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({ academy_reg: academyReg.trim() || "" }),
            });
          } catch {
            // Non-fatal: application can be resubmitted later
          }
        }
      }

      // Clear sessionStorage
      sessionStorage.removeItem("reg_username");
      sessionStorage.removeItem("reg_role");
      sessionStorage.removeItem("reg_academy_reg");

      setSuccess("Account registration completed successfully!");
      setTimeout(() => {
        router.push(redirect);
      }, 1500);

    } catch (err: any) {
      triggerError("form", err?.message || "An unexpected error occurred.");
    } finally {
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
  const labelClass = "block font-['var(--font-nav)'] uppercase tracking-[2px] text-xs sm:text-sm font-bold text-[rgba(255,190,60,0.85)] mb-1.5";
  const inputClass = (fieldId: string) => `
    w-full px-4 py-2 rounded font-['var(--font-eb-garamond)'] italic text-white text-base sm:text-lg
    bg-[rgba(255,255,255,0.07)] border outline-none transition-all duration-200
    ${shakeField === fieldId ? "border-red-400" : "border-[rgba(255,180,50,0.28)] focus:border-[rgba(255,180,50,0.65)] focus:shadow-[0_0_8px_rgba(255,180,50,0.3)]"}
    placeholder:text-[rgba(255,210,120,0.55)]
  `;
  const btnClass = `
    w-full py-2.5 rounded font-['var(--font-nav)'] uppercase tracking-[3px] text-xs sm:text-sm font-bold
    border border-[rgba(255,180,50,0.4)] text-[#ffe9a0]
    bg-[rgba(200,120,10,0.35)] hover:bg-[rgba(200,120,10,0.55)] 
    active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-3
    disabled:opacity-50 disabled:cursor-not-allowed
  `;

  return (
    <div className="min-h-full w-full relative flex items-center justify-start overflow-x-hidden py-2 lg:py-3">
      <style>{`
        .login-card-panel {
          width: calc(100% - 2rem);
          max-width: 580px;
          margin: 0 auto;
        }
        @media (min-width: 1024px) {
          .login-card-panel {
            margin: 0 2rem 0 calc(8% + 2rem);
          }
        }
        @media (min-width: 1280px) {
          .login-card-panel {
            margin: 0 2rem 0 calc(10% + 2rem);
          }
        }
      `}</style>

      {/* Layer 1: Static background image — NEVER moves */}
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        style={{
          backgroundImage: "url('/red-grainy-bg.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center center",
        }}
      />

      {/* Layer 2: Rotating Mandala */}
      <div
        className="fixed pointer-events-none z-[1] hidden lg:block"
        style={{
          right: "-12vw",
          top: "50%",
          width: "90vh",
          height: "90vh",
          transform: "translateY(-50%)",
        }}
      >
        <div className="relative w-full h-full flex items-center justify-center">
          <motion.div
            className="absolute w-full h-full flex items-center justify-center"
            animate={{ rotate: 360 }}
            transition={{ duration: 80, repeat: Infinity, ease: "linear" }}
          >
            {/* Mandala png */}
            <img
              src="/mandala-overlay.png"
              alt=""
              draggable={false}
              className="absolute w-[80%] h-[80%] opacity-85 object-contain"
            />

            {/* English/Sanskrit Circular Text */}
            <svg
              viewBox="0 0 400 400"
              className="absolute w-full h-full overflow-visible pointer-events-none"
            >
              <defs>
                <linearGradient id="gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FFF3D1" />
                  <stop offset="35%" stopColor="#FFC857" />
                  <stop offset="70%" stopColor="#E69A0B" />
                  <stop offset="100%" stopColor="#FFF3D1" />
                </linearGradient>
                <path
                  id="text-circle"
                  d="M 200,200 m -158,0 a 158,158 0 1,1 316,0 a 158,158 0 1,1 -316,0"
                  fill="none"
                />
              </defs>
              <text
                fill="url(#gold-grad)"
                className="text-[13px] font-bold"
                style={{
                  fontFamily: "var(--font-nav), serif"
                }}
              >
                <textPath
                  href="#text-circle"
                  startOffset="0%"
                  textLength="993"
                  lengthAdjust="spacing"
                >
                  <tspan style={{ letterSpacing: "0.24em", fontFamily: "var(--font-nav), serif" }}>NATYA SAMHITA</tspan>
                  {" • "}
                  <tspan style={{ letterSpacing: "normal", fontFamily: "var(--font-sanskrit), serif" }}>नाट्य संहिता</tspan>
                  {" • "}
                  <tspan style={{ letterSpacing: "0.24em", fontFamily: "var(--font-nav), serif" }}>NATYA SAMHITA</tspan>
                  {" • "}
                  <tspan style={{ letterSpacing: "normal", fontFamily: "var(--font-sanskrit), serif" }}>नाट्य संहिता</tspan>
                  {" • "}
                  <tspan style={{ letterSpacing: "0.24em", fontFamily: "var(--font-nav), serif" }}>NATYA SAMHITA</tspan>
                  {" • "}
                  <tspan style={{ letterSpacing: "normal", fontFamily: "var(--font-sanskrit), serif" }}>नाट्य संहिता</tspan>
                  {" • "}
                  <tspan style={{ letterSpacing: "0.24em", fontFamily: "var(--font-nav), serif" }}>NATYA SAMHITA</tspan>
                  {" • "}
                  <tspan style={{ letterSpacing: "normal", fontFamily: "var(--font-sanskrit), serif" }}>नाट्य संहिता</tspan>
                  {" • "}
                </textPath>
              </text>
            </svg>
          </motion.div>
        </div>
      </div>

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

      <motion.div
        initial={{ opacity: 0, y: 50 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={`
          relative z-[10] login-card-panel
          bg-[rgba(30,0,0,0.68)] border border-[rgba(200,148,58,0.40)]
          backdrop-blur-[6px] flex flex-col
          rounded-[14px]
        `}
        style={{
          padding: "clamp(1rem, 2vw, 1.5rem)"
        }}
      >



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


          {mode === "forgot" ? (

            <motion.div key="forgot" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
              <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl text-[#ffe9a0] mb-1">Restore Access</h2>
              <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.55)] text-sm mb-6">We'll send a reset link to your email</p>

              <form onSubmit={handleForgot} className="space-y-5">
                <motion.div variants={shakeVariants} animate={shakeField === "email" ? "shake" : ""}>
                  <label htmlFor="reset-email" className={labelClass}>Email Address</label>
                  <input id="reset-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputClass("email")} autoComplete="off" />
                </motion.div>

                <button type="submit" disabled={loading} className={`${btnClass} mt-2`}>
                  {loading ? <Loader2 size={16} className="animate-spin" /> : "SEND RESET LINK"}
                </button>
              </form>

              <div className="mt-6 text-center">
                <button onClick={() => setMode("signin")} className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors">
                  Back to Login
                </button>
              </div>
            </motion.div>
          ) : (

            /* ═════ LOGIN & REGISTER TABS ═════ */
            <motion.div key="auth-tabs" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }}>
              {/* Tab Header (Centered, Single Tab based on current mode) */}
              <div className="flex mb-3 border-b border-[rgba(255,180,50,0.20)] justify-center">
                <div
                  className="pb-2.5 text-center font-['var(--font-nav)'] uppercase tracking-[3px] text-sm sm:text-base font-bold text-[#ffd080] border-b-2 border-[#ffb830]"
                >
                  {mode === "signin" ? "Login" : mode === "finish-signup" ? "Complete Setup" : "Register"}
                </div>
              </div>

              {/* Form Content */}
              <AnimatePresence mode="wait">

                {mode === "signin" && (
                  <motion.div key="signin-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl sm:text-3xl text-[#ffe9a0] mb-4">
                      Welcome Back
                    </h2>

                    {/* PASSWORD LOGIN FORM */}
                    <form onSubmit={handleSignIn} className="space-y-3">
                      <motion.div variants={shakeVariants} animate={shakeField === "email" ? "shake" : ""}>
                        <label htmlFor="signin-email" className={labelClass}>Email Address</label>
                        <input id="signin-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputClass("email")} autoComplete="off" />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "password" ? "shake" : ""}>
                        <label htmlFor="signin-password" className={labelClass}>Password</label>
                        <div className="relative">
                          <input id="signin-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className={inputClass("password")} autoComplete="new-password" />
                          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors">
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                          </button>
                        </div>
                      </motion.div>

                      <div className="flex justify-end mt-0.5 mb-2">
                        <button type="button" onClick={() => setMode("forgot")} className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] hover:text-[#ffd080] text-sm transition-colors">
                          Forgot your password?
                        </button>
                      </div>

                      <button type="submit" disabled={loading || success === "Success"} className={`${btnClass} ${success === "Success" ? "!bg-[#22c55e] !border-[#22c55e] !text-white" : ""}`}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : success === "Success" ? <CheckCircle2 size={16} /> : "ENTER"}
                      </button>
                    </form>

                    <div className="flex items-center gap-3 my-2">
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                      <span className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] text-xs sm:text-sm">or continue with</span>
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                    </div>

                    <button type="button" onClick={handleGoogle} className="w-full py-2.5 mb-2 rounded border border-white/20 hover:bg-white/5 transition-all flex items-center justify-center gap-3 text-white font-['var(--font-nav)'] uppercase tracking-[0.15em] text-xs sm:text-sm font-bold">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l3.68-2.84z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                      Login with Google
                    </button>

                    <div className="mt-3 text-center">
                      <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] text-sm">
                        Don't have an account? <button onClick={() => setMode("register")} className="text-[#ffd080] hover:underline underline-offset-4 font-semibold">Register here</button>
                      </p>
                    </div>

                  </motion.div>
                )}

                {/* ─── REGISTER ─── */}
                {mode === "register" && (
                  <motion.div key="register-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl sm:text-3xl text-[#ffe9a0] mb-2 text-center">Join the Tradition</h2>
                    <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.55)] text-sm mb-6 text-center">Choose a username and verify with Google</p>

                    <form onSubmit={handleRegisterOAuth} className="space-y-4">
                      <motion.div variants={shakeVariants} animate={shakeField === "name" ? "shake" : ""}>
                        <label htmlFor="reg-name" className={labelClass}>Username</label>
                        <div className="relative">
                          <input
                            id="reg-name"
                            type="text"
                            value={name}
                            onChange={(e) => {
                              setName(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""));
                              setUsernameAvailable(null);
                            }}
                            onBlur={(e) => checkUsernameAvailability(e.target.value)}
                            placeholder="choose_username"
                            className={inputClass("name")}
                            autoComplete="off"
                          />
                          {checkingUsername && (
                            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[#ffd080] w-5 h-5" />
                          )}
                          {!checkingUsername && usernameAvailable === true && (
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-400 text-sm">✓ Available</span>
                          )}
                          {!checkingUsername && usernameAvailable === false && (
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-red-400 text-sm">✗ Taken</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[rgba(255,210,120,0.5)] italic mt-1 font-body">Only lowercase letters, numbers, hyphens, and underscores.</p>
                      </motion.div>

                      {/* Role Selection */}
                      <div className="space-y-1.5 pb-1">
                        <label className={labelClass}>Choose Your Role</label>
                        <div className="grid grid-cols-2 gap-4">
                          <button
                            type="button"
                            onClick={() => setRole("learner")}
                            className={`
                              flex flex-col items-center justify-center p-3 rounded-xl border transition-all duration-300
                              ${role === "learner"
                                ? "bg-[rgba(255,180,50,0.12)] border-[rgba(255,180,50,0.8)] shadow-[0_0_12px_rgba(255,180,50,0.25)] text-[#ffe9a0]"
                                : "bg-[rgba(255,255,255,0.03)] border-[rgba(255,180,50,0.15)] text-[rgba(255,210,120,0.6)] hover:border-[rgba(255,180,50,0.4)]"
                              }
                            `}
                          >
                            <BookOpen className={`w-4 h-4 mb-1 ${role === "learner" ? "text-[#ffe9a0]" : "text-[rgba(255,210,120,0.6)]"}`} />
                            <span className="font-['var(--font-cinzel-decorative)'] text-2xs font-semibold tracking-[0.12em]">LEARNER</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setRole("guru")}
                            className={`
                              flex flex-col items-center justify-center p-3 rounded-xl border transition-all duration-300
                              ${role === "guru"
                                ? "bg-[rgba(255,180,50,0.12)] border-[rgba(255,180,50,0.8)] shadow-[0_0_12px_rgba(255,180,50,0.25)] text-[#ffe9a0]"
                                : "bg-[rgba(255,255,255,0.03)] border-[rgba(255,180,50,0.15)] text-[rgba(255,210,120,0.6)] hover:border-[rgba(255,180,50,0.4)]"
                              }
                            `}
                          >
                            <Award className={`w-4 h-4 mb-1 ${role === "guru" ? "text-[#ffe9a0]" : "text-[rgba(255,210,120,0.6)]"}`} />
                            <span className="font-['var(--font-cinzel-decorative)'] text-2xs font-semibold tracking-[0.12em]">GURU</span>
                          </button>
                        </div>
                      </div>

                      {/* Academy Registration Number — only shown for Guru */}
                      {role === "guru" && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25 }}
                        >
                          <label htmlFor="reg-academy" className={labelClass}>Academy Registration No. <span className="normal-case tracking-normal text-red-400/80 font-normal text-[10px]">* required</span></label>
                          <motion.div variants={shakeVariants} animate={shakeField === "academy" ? "shake" : ""}>
                            <input
                              id="reg-academy"
                              type="text"
                              value={academyReg}
                              onChange={(e) => setAcademyReg(e.target.value)}
                              placeholder="e.g. KA-NATYAKENDRA-2024-001"
                              className={inputClass("academy")}
                              autoComplete="off"
                            />
                          </motion.div>
                          <p className="text-[11px] text-[rgba(255,210,120,0.5)] italic mt-1 font-body">Your institution's registration ID — required for Guru verification.</p>
                        </motion.div>
                      )}

                      <button type="submit" disabled={loading || checkingUsername || usernameAvailable === false} className={`${btnClass} mt-4`}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : (
                          <>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" className="mr-1" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l3.68-2.84z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                            Continue with Google
                          </>
                        )}
                      </button>
                    </form>

                    <div className="mt-6 text-center">
                      <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] text-sm">
                        Already have an account? <button onClick={() => setMode("signin")} className="text-[#ffd080] hover:underline underline-offset-4 font-semibold">Login here</button>
                      </p>
                    </div>
                  </motion.div>
                )}

                {/* ─── FINISH SIGNUP ─── */}
                {mode === "finish-signup" && (
                  <motion.div key="finish-signup-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl sm:text-3xl text-[#ffe9a0] mb-2 text-center">Complete Registration</h2>
                    <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.55)] text-sm mb-6 text-center">Set your password and agree to terms to begin</p>

                    <div className="p-4 rounded bg-black/20 border border-[rgba(255,180,50,0.15)] mb-4 space-y-1">
                      {!showUsernameInput && (
                        <p className="font-body text-sm text-[rgba(255,210,120,0.8)] italic">
                          Username: <strong className="text-white">{name}</strong>
                        </p>
                      )}
                      <p className="font-body text-sm text-[rgba(255,210,120,0.8)] italic">
                        Role: <strong className="text-white uppercase">{role}</strong>
                      </p>
                      {role === "guru" && (
                        <div className="mt-2 pt-2 border-t border-[rgba(255,180,50,0.12)] flex items-start gap-2">
                          <span className="text-[#f59e0b] text-base shrink-0 mt-0.5">⏳</span>
                          <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.75)] text-xs leading-relaxed">
                            You will be registered as a <strong className="text-white">Learner</strong> initially. Once our team verifies your Guru credentials, your badge will be upgraded. You'll receive a notification when it's done — please be patient.
                          </p>
                        </div>
                      )}
                    </div>

                    <form onSubmit={handleFinishSignup} className="space-y-4">
                      {showUsernameInput && (
                        <motion.div variants={shakeVariants} animate={shakeField === "name" ? "shake" : ""} className="mb-4">
                          <label htmlFor="finish-name" className={labelClass}>Username</label>
                          <div className="relative">
                            <input
                              id="finish-name"
                              type="text"
                              value={name}
                              onChange={(e) => {
                                setName(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""));
                                setUsernameAvailable(null);
                              }}
                              onBlur={(e) => checkUsernameAvailability(e.target.value)}
                              placeholder="choose_username"
                              className={inputClass("name")}
                              autoComplete="off"
                            />
                            {checkingUsername && (
                              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-[#ffd080] w-5 h-5" />
                            )}
                            {!checkingUsername && usernameAvailable === true && (
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-green-400 text-sm">✓ Available</span>
                            )}
                            {!checkingUsername && usernameAvailable === false && (
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-red-400 text-sm">✗ Taken</span>
                            )}
                          </div>
                          <p className="text-[11px] text-[rgba(255,210,120,0.5)] italic mt-1 font-body">Only lowercase letters, numbers, hyphens, and underscores.</p>
                        </motion.div>
                      )}

                      <motion.div variants={shakeVariants} animate={shakeField === "password" ? "shake" : ""}>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="finish-password" className={labelClass}>Create Password</label>
                          <div className="relative group flex items-center">
                            <button
                              type="button"
                              className="text-[rgba(255,190,60,0.65)] hover:text-[#ffd080] transition-colors p-0.5"
                              aria-label="Password requirements info"
                            >
                              <Info size={18} />
                            </button>
                            
                            <div className="absolute right-0 bottom-full mb-2 w-64 p-3 bg-[#3B0505] border border-[rgba(255,180,50,0.3)] rounded shadow-2xl z-50 pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-300 transform translate-y-1 group-hover:translate-y-0">
                              <h4 className="font-['var(--font-cinzel-decorative)'] text-xs text-[#ffe9a0] border-b border-[rgba(255,180,50,0.15)] pb-1 mb-1.5 uppercase tracking-wider">Password Requirements</h4>
                              <ul className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.85)] text-sm space-y-1 list-disc pl-3 text-left">
                                <li>Minimum 8 characters</li>
                                <li>Contains at least one letter</li>
                                <li>Contains at least one number</li>
                                <li>Contains at least one special character (<code className="text-2xs font-mono bg-black/30 px-1 py-0.5 rounded text-[#ffd080]">@ . -</code>)</li>
                              </ul>
                              <div className="absolute top-full right-1.5 -mt-px w-2.5 h-2.5 bg-[#3B0505] border-r border-b border-[rgba(255,180,50,0.3)] rotate-45" />
                            </div>
                          </div>
                        </div>
                        <div className="relative mb-1">
                          <input id="finish-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className={inputClass("password")} autoComplete="new-password" />
                          <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-4 top-1/2 -translate-y-1/2 text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors">
                            {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                          </button>
                        </div>
                        {/* Strength Bar */}
                        <div className="w-full h-1 bg-[rgba(255,255,255,0.1)] rounded overflow-hidden">
                          <motion.div className="h-full" animate={{ width: passwordStrength.width, backgroundColor: passwordStrength.color }} transition={{ duration: 0.3 }} />
                        </div>
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "confirmPassword" ? "shake" : ""}>
                        <label htmlFor="finish-confirm" className={labelClass}>Confirm Password</label>
                        <input id="finish-confirm" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" className={inputClass("confirmPassword")} autoComplete="new-password" />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "terms" ? "shake" : ""} className="relative flex items-start gap-3 py-1">
                        {showInfoTooltip && (
                          <div className="absolute left-0 bottom-full mb-2 z-50 p-3 bg-[#4A0000] border border-[rgba(255,180,50,0.65)] rounded shadow-2xl max-w-[260px] text-xs text-[#ffe9a0]">
                            <p className="font-['var(--font-nav)'] uppercase tracking-[1px] font-bold text-red-300 mb-1">Attention Required</p>
                            <p className="font-['var(--font-eb-garamond)'] italic opacity-90 leading-normal">
                              Please click the <strong className="text-[var(--gold-bright)]">ℹ️ (info)</strong> icon to view and read the Terms & Conditions first.
                            </p>
                            <div className="absolute top-full left-4 -mt-px w-2.5 h-2.5 bg-[#4A0000] border-r border-b border-[rgba(255,180,50,0.65)] rotate-45" />
                          </div>
                        )}
                        
                        <div className="relative flex items-center justify-center shrink-0 mt-0.5">
                          <input
                            id="reg-terms"
                            type="checkbox"
                            checked={agreeTerms}
                            onClick={handleCheckboxClick}
                            onChange={e => {
                              if (hasReadTerms) {
                                setAgreeTerms(e.target.checked);
                              }
                            }}
                            className="peer appearance-none w-5 h-5 border border-[rgba(255,180,50,0.5)] rounded bg-[rgba(255,255,255,0.05)] checked:bg-[#ffb830] checked:border-[#ffb830] cursor-pointer transition-all"
                          />
                          <svg className="absolute w-3.5 h-3.5 pointer-events-none opacity-0 peer-checked:opacity-100 text-[#320800]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        </div>
                        
                        <label
                          htmlFor={hasReadTerms ? "reg-terms" : undefined}
                          onClick={handleLabelClick}
                          className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.75)] text-sm cursor-pointer leading-tight select-none inline-flex items-center gap-1.5"
                        >
                          <span>I agree to the Terms & Conditions and Privacy Policy</span>
                          <button
                            id="terms-info-trigger"
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowTermsModal(true);
                              setScrolledToBottom(false);
                            }}
                            className="text-[var(--gold-bright)] hover:text-white transition-colors focus:outline-none p-0.5 inline-flex items-center"
                            title="Read Terms and Conditions"
                          >
                            <Info size={14} className="inline" />
                          </button>
                        </label>
                      </motion.div>

                      <button type="submit" disabled={loading} className={`${btnClass} mt-2`}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : "BEGIN THE JOURNEY"}
                      </button>
                    </form>
                  </motion.div>
                )}

              </AnimatePresence>
            </motion.div>
          )}

        </AnimatePresence>
      </motion.div>

      {showTermsModal && (
        <div className="fixed inset-0 z-50 bg-[#120101]/90 backdrop-blur-[8px] flex items-center justify-center p-4">
          <div className="bg-[#2a0404] border border-[rgba(255,180,50,0.35)] rounded-xl w-full max-w-xl max-h-[80vh] flex flex-col shadow-[0_25px_60px_rgba(0,0,0,0.8)] overflow-hidden">
            
            {/* Header */}
            <div className="px-6 py-4 border-b border-[rgba(255,180,50,0.15)] flex items-center gap-3 bg-[#1e0202]">
              <Scale className="w-5 h-5 text-[var(--gold-bright)] shrink-0" />
              <h3 className="font-['var(--font-cinzel-decorative)'] text-lg text-[#ffe9a0] tracking-wider uppercase">
                Terms & Conditions
              </h3>
            </div>

            {/* Instruction Banner */}
            <div className="px-6 py-3 bg-[rgba(255,180,50,0.08)] border-b border-[rgba(255,180,50,0.15)] text-center">
              <p className="font-['var(--font-eb-garamond)'] italic text-[#ffe9a0]/90 text-sm tracking-wide">
                Read all the terms carefully and click on next to continue
              </p>
            </div>

            {/* Terms Body */}
            <div 
              onScroll={handleScroll} 
              className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-thin scrollbar-thumb-[rgba(255,180,50,0.2)] scrollbar-track-transparent bg-[#220303]"
            >
              {termsSections.map((section) => (
                <div key={section.num} className="space-y-2.5">
                  <h4 className="font-['var(--font-nav)'] text-xs sm:text-sm font-bold text-[#ffe9a0]/90 uppercase tracking-wider">
                    {section.num}. {section.title}
                  </h4>
                  <div className="space-y-2 pl-4 border-l border-[rgba(255,180,50,0.15)]">
                    {section.points.map((point, idx) => (
                      <div key={point.num || idx} className="text-xs sm:text-sm text-[rgba(255,210,120,0.75)] font-['var(--font-eb-garamond)'] italic leading-relaxed flex items-start gap-2">
                        {point.num && (
                          <span className="text-[10px] sm:text-xs font-mono font-semibold text-[rgba(255,180,50,0.7)] shrink-0 mt-0.5">
                            {point.num}
                          </span>
                        )}
                        <div className="flex-1">
                          {point.isCustom && point.render ? point.render() : point.text}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[rgba(255,180,50,0.15)] flex justify-end items-center bg-[#1e0202]">
              {scrolledToBottom ? (
                <button
                  type="button"
                  onClick={() => {
                    setHasReadTerms(true);
                    setShowTermsModal(false);
                  }}
                  className="px-6 py-2.5 rounded font-['var(--font-nav)'] uppercase tracking-[2px] text-xs font-bold border border-[rgba(255,180,50,0.5)] text-[#ffe9a0] bg-[rgba(200,120,10,0.45)] hover:bg-[rgba(200,120,10,0.65)] active:scale-[0.98] transition-all duration-200"
                >
                  Next
                </button>
              ) : (
                <span className="text-xs italic text-[rgba(255,210,120,0.45)] font-['var(--font-eb-garamond)'] select-none">
                  Scroll to the bottom to unlock Next
                </span>
              )}
            </div>

          </div>
        </div>
      )}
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

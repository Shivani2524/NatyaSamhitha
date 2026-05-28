"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { createClient } from "@/lib/supabase/client";
import { Mail, Phone, Eye, EyeOff, Loader2, ArrowLeft, CheckCircle2, Info, ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

type AuthMode = "signin" | "register" | "forgot" | "otp";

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

const COUNTRIES = [
  { name: "Algeria", code: "+213", flag: "🇩🇿" },
  { name: "Argentina", code: "+54", flag: "🇦🇷" },
  { name: "Australia", code: "+61", flag: "🇦🇺" },
  { name: "Austria", code: "+43", flag: "🇦🇹" },
  { name: "Bahrain", code: "+973", flag: "🇧🇭" },
  { name: "Bangladesh", code: "+880", flag: "🇧🇩" },
  { name: "Belgium", code: "+32", flag: "🇧🇪" },
  { name: "Brazil", code: "+55", flag: "🇧🇷" },
  { name: "Canada", code: "+1", flag: "🇨🇦" },
  { name: "Chile", code: "+56", flag: "🇨🇱" },
  { name: "China", code: "+86", flag: "🇨🇳" },
  { name: "Colombia", code: "+57", flag: "🇨🇴" },
  { name: "Czech Republic", code: "+420", flag: "🇨🇿" },
  { name: "Denmark", code: "+45", flag: "🇩🇰" },
  { name: "Egypt", code: "+20", flag: "🇪🇬" },
  { name: "Finland", code: "+358", flag: "🇫🇮" },
  { name: "France", code: "+33", flag: "🇫🇷" },
  { name: "Germany", code: "+49", flag: "🇩🇪" },
  { name: "Greece", code: "+30", flag: "🇬🇷" },
  { name: "Hong Kong", code: "+852", flag: "🇭🇰" },
  { name: "Hungary", code: "+36", flag: "🇭🇺" },
  { name: "India", code: "+91", flag: "🇮🇳" },
  { name: "Indonesia", code: "+62", flag: "🇮🇩" },
  { name: "Ireland", code: "+353", flag: "🇮🇪" },
  { name: "Israel", code: "+972", flag: "🇮🇱" },
  { name: "Italy", code: "+39", flag: "🇮🇹" },
  { name: "Japan", code: "+81", flag: "🇯🇵" },
  { name: "Kenya", code: "+254", flag: "🇰🇪" },
  { name: "Kuwait", code: "+965", flag: "🇰🇼" },
  { name: "Malaysia", code: "+60", flag: "🇲🇾" },
  { name: "Mexico", code: "+52", flag: "🇲🇽" },
  { name: "Morocco", code: "+212", flag: "🇲🇦" },
  { name: "Nepal", code: "+977", flag: "🇳🇵" },
  { name: "Netherlands", code: "+31", flag: "🇳🇱" },
  { name: "New Zealand", code: "+64", flag: "🇳🇿" },
  { name: "Nigeria", code: "+234", flag: "🇳🇬" },
  { name: "Norway", code: "+47", flag: "🇳🇴" },
  { name: "Oman", code: "+968", flag: "🇴🇲" },
  { name: "Pakistan", code: "+92", flag: "🇵🇰" },
  { name: "Peru", code: "+51", flag: "🇵🇪" },
  { name: "Philippines", code: "+63", flag: "🇵🇭" },
  { name: "Poland", code: "+48", flag: "🇵🇱" },
  { name: "Portugal", code: "+351", flag: "🇵🇹" },
  { name: "Qatar", code: "+974", flag: "🇶🇦" },
  { name: "Romania", code: "+40", flag: "🇷🇴" },
  { name: "Russia", code: "+7", flag: "🇷🇺" },
  { name: "Saudi Arabia", code: "+966", flag: "🇸🇦" },
  { name: "Singapore", code: "+65", flag: "🇸🇬" },
  { name: "South Africa", code: "+27", flag: "🇿🇦" },
  { name: "South Korea", code: "+82", flag: "🇰🇷" },
  { name: "Spain", code: "+34", flag: "🇪🇸" },
  { name: "Sri Lanka", code: "+94", flag: "🇱🇰" },
  { name: "Sweden", code: "+46", flag: "🇸🇪" },
  { name: "Switzerland", code: "+41", flag: "🇨🇭" },
  { name: "Taiwan", code: "+886", flag: "🇹🇼" },
  { name: "Thailand", code: "+66", flag: "🇹🇭" },
  { name: "Turkey", code: "+90", flag: "🇹🇷" },
  { name: "Ukraine", code: "+380", flag: "🇺🇦" },
  { name: "United Arab Emirates", code: "+971", flag: "🇦🇪" },
  { name: "United Kingdom", code: "+44", flag: "🇬🇧" },
  { name: "United States", code: "+1", flag: "🇺🇸" },
  { name: "Venezuela", code: "+58", flag: "🇻🇪" },
  { name: "Vietnam", code: "+84", flag: "🇻🇳" },
];

// Shake animation variants
const shakeVariants = {
  shake: {
    x: [0, -8, 8, -8, 8, 0],
    transition: { duration: 0.3 }
  }
};

function AuthContent() {
  const [mode, setMode] = useState<AuthMode>("signin");
  const [loginMethod, setLoginMethod] = useState<"password" | "email_otp" | "phone_otp">("password");

  // Fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");

  // Country selector states
  const [selectedCountry, setSelectedCountry] = useState(COUNTRIES.find(c => c.name === "India") || COUNTRIES[0]);
  const [showCountryDropdown, setShowCountryDropdown] = useState(false);
  const [countrySearch, setCountrySearch] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Click outside country dropdown handler
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowCountryDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Filtered countries based on search input
  const filteredCountries = useMemo(() => {
    if (!countrySearch) return COUNTRIES;
    const s = countrySearch.toLowerCase();
    return COUNTRIES.filter(
      c => c.name.toLowerCase().includes(s) || c.code.includes(s)
    );
  }, [countrySearch]);
  const [name, setName] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // OTP Fields
  const [otpToken, setOtpToken] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otpPhone, setOtpPhone] = useState("");
  const [otpType, setOtpType] = useState<"signup" | "email" | "sms">("signup");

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
  }, [mode, loginMethod]);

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
      setSuccess("Account created! Verification code sent.");
      setOtpEmail(email);
      setOtpType("signup");
      setOtpToken("");
      setMode("otp");
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpToken) return triggerError("otpToken", "OTP is required");
    if (otpToken.length < 6) return triggerError("otpToken", "Please enter all 6 digits");

    setLoading(true); setError(null); setSuccess(null);

    const verifyParams = otpType === "sms"
      ? { phone: otpPhone, token: otpToken, type: "sms" as const }
      : { email: otpEmail || email, token: otpToken, type: otpType };

    const { data, error } = await supabase.auth.verifyOtp(verifyParams);

    if (error) {
      triggerError("form", error.message);
      setLoading(false);
    } else {
      setSuccess("Verification successful!");
      setTimeout(() => router.push(redirect), 500);
    }
  };

  const handleEmailOtpSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return triggerError("email", "Email is required to request OTP");

    setLoading(true); setError(null); setSuccess(null);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${redirect}`,
      }
    });

    if (error) {
      triggerError("form", error.message);
      setLoading(false);
    } else {
      setSuccess("Verification code sent to your email!");
      setOtpEmail(email);
      setOtpType("email");
      setOtpToken("");
      setMode("otp");
      setLoading(false);
    }
  };

  const handlePhoneOtpSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone) return triggerError("phone", "Mobile number is required to request OTP");

    const cleanPhone = phone.replace(/\D/g, "");
    const fullPhoneNumber = selectedCountry.code + cleanPhone;

    setLoading(true); setError(null); setSuccess(null);
    const { error } = await supabase.auth.signInWithOtp({
      phone: fullPhoneNumber,
    });

    if (error) {
      triggerError("form", error.message);
      setLoading(false);
    } else {
      setSuccess("Verification code sent to your mobile!");
      setOtpPhone(fullPhoneNumber);
      setOtpType("sms");
      setOtpToken("");
      setMode("otp");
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
    w-full px-4 py-2 rounded text-[var(--font-eb-garamond)] italic text-[#ffe9a0] text-base sm:text-lg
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

          {/* ═════ OTP VERIFICATION FLOW ═════ */}
          {mode === "otp" ? (
            <motion.div key="otp" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}>
              <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl text-[#ffe9a0] mb-1">Verify OTP</h2>
              <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.55)] text-sm mb-6">
                Enter the code sent to <span className="text-[#ffd080]">{otpType === "sms" ? otpPhone : otpEmail}</span>
              </p>

              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <motion.div variants={shakeVariants} animate={shakeField === "otpToken" ? "shake" : ""}>
                  <label htmlFor="otp-token" className={labelClass}>Verification Code</label>
                  <input
                    id="otp-token"
                    type="text"
                    maxLength={6}
                    value={otpToken}
                    onChange={e => setOtpToken(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className={`${inputClass("otpToken")} text-center tracking-[0.5em] font-mono text-2xl`}
                  />
                </motion.div>

                <button type="submit" disabled={loading} className={`${btnClass} mt-2`}>
                  {loading ? <Loader2 size={16} className="animate-spin" /> : "VERIFY CODE"}
                </button>
              </form>

              <div className="mt-6 text-center space-y-3">
                <button
                  type="button"
                  onClick={async () => {
                    setLoading(true); setError(null); setSuccess(null);
                    let resendErr;
                    if (otpType === "signup") {
                      const { error } = await supabase.auth.resend({
                        type: "signup",
                        email: otpEmail,
                      });
                      resendErr = error;
                    } else if (otpType === "sms") {
                      const { error } = await supabase.auth.signInWithOtp({
                        phone: otpPhone,
                      });
                      resendErr = error;
                    } else {
                      const { error } = await supabase.auth.signInWithOtp({
                        email: otpEmail,
                        options: {
                          emailRedirectTo: `${window.location.origin}/auth/callback?next=${redirect}`,
                        }
                      });
                      resendErr = error;
                    }
                    setLoading(false);
                    if (resendErr) {
                      setError(resendErr.message);
                    } else {
                      setSuccess("Verification code resent successfully!");
                    }
                  }}
                  disabled={loading}
                  className="block w-full font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors text-sm disabled:opacity-50"
                >
                  Resend Code
                </button>
                <button type="button" onClick={() => setMode("signin")} className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.4)] hover:text-[#ffd080] transition-colors text-xs">
                  &larr; Return to Login
                </button>
              </div>
            </motion.div>
          ) : mode === "forgot" ? (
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
                <button onClick={() => setMode("signin")} className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.55)] hover:text-[#ffd080] transition-colors text-sm">
                  &larr; Return to Login
                </button>
              </div>
            </motion.div>
          ) : (

            /* ═════ LOGIN & REGISTER TABS ═════ */
            <motion.div key="auth-tabs" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2 }}>

              {/* Tab Switcher */}
              <div className="flex mb-3 border-b border-[rgba(255,180,50,0.20)]">
                <button
                  onClick={() => setMode("signin")}
                  className={`flex-1 pb-2.5 text-center font-['var(--font-nav)'] uppercase tracking-[3px] text-sm sm:text-base font-bold transition-all duration-300
                    ${mode === "signin" ? "text-[#ffd080] border-b-2 border-[#ffb830]" : "text-[rgba(255,190,60,0.55)] border-b-2 border-transparent hover:text-[#ffd080]"}
                  `}
                >
                  Login
                </button>
                <button
                  onClick={() => setMode("register")}
                  className={`flex-1 pb-2.5 text-center font-['var(--font-nav)'] uppercase tracking-[3px] text-sm sm:text-base font-bold transition-all duration-300
                    ${mode === "register" ? "text-[#ffd080] border-b-2 border-[#ffb830]" : "text-[rgba(255,190,60,0.55)] border-b-2 border-transparent hover:text-[#ffd080]"}
                  `}
                >
                  Register
                </button>
              </div>

              {/* Form Content */}
              <AnimatePresence mode="wait">

                {mode === "signin" && (
                  <motion.div key="signin-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl sm:text-3xl text-[#ffe9a0] mb-4">
                      {loginMethod === "password" ? "Welcome Back" : loginMethod === "email_otp" ? "Email Authentication" : "Phone Authentication"}
                    </h2>

                    {/* PASSWORD LOGIN FORM */}
                    {loginMethod === "password" && (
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
                    )}

                    {/* EMAIL OTP REQUEST FORM */}
                    {loginMethod === "email_otp" && (
                      <form onSubmit={handleEmailOtpSignIn} className="space-y-4">
                        <motion.div variants={shakeVariants} animate={shakeField === "email" ? "shake" : ""}>
                          <label htmlFor="signin-email" className={labelClass}>Email Address</label>
                          <input id="signin-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputClass("email")} autoComplete="off" />
                        </motion.div>

                        <button type="submit" disabled={loading} className={`${btnClass} mt-2`}>
                          {loading ? <Loader2 size={16} className="animate-spin" /> : "SEND EMAIL OTP"}
                        </button>
                      </form>
                    )}

                    {/* PHONE OTP REQUEST FORM */}
                    {loginMethod === "phone_otp" && (
                      <form onSubmit={handlePhoneOtpSignIn} className="space-y-4">
                        <motion.div variants={shakeVariants} animate={shakeField === "phone" ? "shake" : ""}>
                          <label htmlFor="signin-phone" className={labelClass}>Mobile Number</label>
                          
                          <div className="relative">
                            <div className="flex items-stretch gap-1">
                              {/* Country Code Dropdown Trigger */}
                              <button
                                type="button"
                                onClick={() => setShowCountryDropdown(!showCountryDropdown)}
                                className="flex items-center justify-center gap-2 px-4 rounded text-[var(--font-eb-garamond)] text-[#ffe9a0] bg-[rgba(255,255,255,0.07)] border border-[rgba(255,180,50,0.28)] hover:bg-[rgba(255,255,255,0.12)] hover:border-[rgba(255,180,50,0.45)] active:scale-[0.98] transition-all duration-200"
                                style={{ minHeight: "56px" }}
                              >
                                <span className="text-2xl leading-none select-none">{selectedCountry.flag}</span>
                                <span className="italic text-lg sm:text-xl font-semibold font-mono">{selectedCountry.code}</span>
                                <ChevronDown size={16} className="opacity-70 text-[rgba(255,190,60,0.75)] shrink-0" />
                              </button>

                              {/* Phone Input field */}
                              <input
                                id="signin-phone"
                                type="tel"
                                value={phone}
                                onChange={e => setPhone(e.target.value.replace(/\D/g, ""))}
                                placeholder=""
                                className={`${inputClass("phone")} flex-1 min-w-0`}
                                autoComplete="off"
                              />
                            </div>

                            {/* Dropdown Popover */}
                            <AnimatePresence>
                              {showCountryDropdown && (
                                <motion.div
                                  ref={dropdownRef}
                                  initial={{ opacity: 0, y: -10 }}
                                  animate={{ opacity: 1, y: 0 }}
                                  exit={{ opacity: 0, y: -10 }}
                                  className="absolute z-[100] left-0 mt-1 w-full max-h-60 overflow-hidden bg-[#2D0404] border border-[rgba(200,148,58,0.40)] rounded shadow-2xl flex flex-col"
                                >
                                  {/* Filter Input */}
                                  <div className="p-2.5 border-b border-[rgba(200,148,58,0.20)] flex items-center gap-2 bg-[rgba(0,0,0,0.2)]">
                                    <Search size={14} className="text-[rgba(255,190,60,0.55)] shrink-0" />
                                    <input
                                      type="text"
                                      placeholder="Search country name or code..."
                                      value={countrySearch}
                                      onChange={e => setCountrySearch(e.target.value)}
                                      className="w-full bg-transparent outline-none text-sm text-[#ffe9a0] font-['var(--font-eb-garamond)'] italic placeholder:text-[rgba(255,210,120,0.4)]"
                                      autoFocus
                                    />
                                  </div>

                                  {/* Scrollable list */}
                                  <div className="overflow-y-auto max-h-48 divide-y divide-[rgba(255,180,50,0.1)] scrollbar-thin scrollbar-thumb-[rgba(200,148,58,0.3)] scrollbar-track-transparent">
                                    {filteredCountries.length > 0 ? (
                                      filteredCountries.map(c => (
                                        <button
                                          key={`${c.name}-${c.code}`}
                                          type="button"
                                          onClick={() => {
                                            setSelectedCountry(c);
                                            setShowCountryDropdown(false);
                                            setCountrySearch("");
                                          }}
                                          className="w-full text-left px-4 py-2.5 hover:bg-[rgba(200,120,10,0.15)] flex items-center justify-between transition-colors duration-150"
                                        >
                                          <div className="flex items-center gap-3 text-[#ffe9a0]">
                                            <span className="text-xl leading-none">{c.flag}</span>
                                            <span className="font-['var(--font-eb-garamond)'] italic text-sm text-[rgba(255,233,160,0.9)]">{c.name}</span>
                                          </div>
                                          <span className="text-xs font-semibold text-[rgba(255,190,60,0.75)] font-mono">{c.code}</span>
                                        </button>
                                      ))
                                    ) : (
                                      <div className="px-4 py-3 text-center text-xs italic text-[rgba(255,210,120,0.5)] font-['var(--font-eb-garamond)']">
                                        No country found
                                      </div>
                                    )}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </motion.div>

                        <button type="submit" disabled={loading} className={`${btnClass} mt-2`}>
                          {loading ? <Loader2 size={16} className="animate-spin" /> : "SEND MOBILE OTP"}
                        </button>
                      </form>
                    )}

                    <div className="flex items-center gap-3 my-2">
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                      <span className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] text-xs sm:text-sm">or continue with</span>
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                    </div>

                    <button type="button" onClick={handleGoogle} className="w-full py-2.5 mb-2 rounded border border-white/20 hover:bg-white/5 transition-all flex items-center justify-center gap-3 text-white font-['var(--font-nav)'] uppercase tracking-[0.15em] text-xs sm:text-sm font-bold">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92(3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l3.68-2.84z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                      Login with Google
                    </button>

                    <div className="flex gap-4">
                      {loginMethod !== "email_otp" && (
                        <button
                          type="button"
                          onClick={() => setLoginMethod("email_otp")}
                          className="flex-1 py-2 border border-white/10 rounded hover:bg-white/5 transition-all text-[rgba(255,210,120,0.85)] flex justify-center items-center font-['var(--font-nav)'] uppercase tracking-[0.12em] text-xs sm:text-sm font-bold gap-2"
                        >
                          <Mail size={18} /> Email OTP
                        </button>
                      )}
                      {loginMethod !== "phone_otp" && (
                        <button
                          type="button"
                          onClick={() => setLoginMethod("phone_otp")}
                          className="flex-1 py-2 border border-white/10 rounded hover:bg-white/5 transition-all text-[rgba(255,210,120,0.85)] flex justify-center items-center font-['var(--font-nav)'] uppercase tracking-[0.12em] text-xs sm:text-sm font-bold gap-2"
                        >
                          <Phone size={18} /> Mobile OTP
                        </button>
                      )}
                      {loginMethod !== "password" && (
                        <button
                          type="button"
                          onClick={() => setLoginMethod("password")}
                          className="flex-1 py-2 border border-white/10 rounded hover:bg-white/5 transition-all text-[rgba(255,210,120,0.85)] flex justify-center items-center font-['var(--font-nav)'] uppercase tracking-[0.12em] text-xs sm:text-sm font-bold gap-2"
                        >
                          <Eye size={18} /> Password Login
                        </button>
                      )}
                    </div>

                    <div className="mt-3 text-center">
                      <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] text-sm">
                        Don't have an account? <button onClick={() => setMode("register")} className="text-[#ffd080] hover:underline underline-offset-4 font-semibold">Create one here</button>
                      </p>
                    </div>

                  </motion.div>
                )}

                {/* ─── REGISTER ─── */}
                {mode === "register" && (
                  <motion.div key="register-form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                    <h2 className="font-['var(--font-cinzel-decorative)'] text-2xl sm:text-3xl text-[#ffe9a0] mb-3">Join the Tradition</h2>

                    <form onSubmit={handleRegister} className="space-y-2">
                      <motion.div variants={shakeVariants} animate={shakeField === "name" ? "shake" : ""}>
                        <label htmlFor="reg-name" className={labelClass}>Full Name</label>
                        <input id="reg-name" type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Raj" className={inputClass("name")} autoComplete="off" />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "email" ? "shake" : ""}>
                        <label htmlFor="reg-email" className={labelClass}>Email Address</label>
                        <input id="reg-email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="your@email.com" className={inputClass("email")} autoComplete="off" />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "password" ? "shake" : ""}>
                        <div className="flex items-center justify-between mb-1">
                          <label htmlFor="reg-password" className={labelClass}>Create Password</label>
                          <div className="relative group flex items-center">
                            <button
                              type="button"
                              className="text-[rgba(255,190,60,0.65)] hover:text-[#ffd080] transition-colors p-0.5"
                              aria-label="Password requirements info"
                            >
                              <Info size={18} />
                            </button>
                            
                            {/* Elegant hover tooltip */}
                            <div className="absolute right-0 bottom-full mb-2 w-64 p-3 bg-[#3B0505] border border-[rgba(255,180,50,0.3)] rounded shadow-2xl z-50 pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all duration-300 transform translate-y-1 group-hover:translate-y-0">
                              <h4 className="font-['var(--font-cinzel-decorative)'] text-xs text-[#ffe9a0] border-b border-[rgba(255,180,50,0.15)] pb-1 mb-1.5 uppercase tracking-wider">Password Requirements</h4>
                              <ul className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.85)] text-sm space-y-1 list-disc pl-3 text-left">
                                <li>Minimum 8 characters</li>
                                <li>Contains at least one letter</li>
                                <li>Contains at least one number</li>
                                <li>Contains at least one special character (<code className="text-2xs font-mono bg-black/30 px-1 py-0.5 rounded text-[#ffd080]">@ . -</code>)</li>
                              </ul>
                              {/* Small arrow pointing to the info icon */}
                              <div className="absolute top-full right-1.5 -mt-px w-2.5 h-2.5 bg-[#3B0505] border-r border-b border-[rgba(255,180,50,0.3)] rotate-45" />
                            </div>
                          </div>
                        </div>
                        <div className="relative mb-1">
                          <input id="reg-password" type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" className={inputClass("password")} autoComplete="new-password" />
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
                        <label htmlFor="reg-confirm" className={labelClass}>Confirm Password</label>
                        <input id="reg-confirm" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="••••••••" className={inputClass("confirmPassword")} autoComplete="new-password" />
                      </motion.div>

                      <motion.div variants={shakeVariants} animate={shakeField === "terms" ? "shake" : ""} className="flex items-start gap-3 py-1">
                        <div className="relative flex items-center justify-center mt-1">
                          <input id="reg-terms" type="checkbox" checked={agreeTerms} onChange={e => setAgreeTerms(e.target.checked)} className="peer appearance-none w-5 h-5 border border-[rgba(255,180,50,0.5)] rounded bg-[rgba(255,255,255,0.05)] checked:bg-[#ffb830] checked:border-[#ffb830] cursor-pointer transition-all" />
                          <svg className="absolute w-3.5 h-3.5 pointer-events-none opacity-0 peer-checked:opacity-100 text-[#320800]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        </div>
                        <label htmlFor="reg-terms" className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,210,120,0.75)] text-sm cursor-pointer leading-tight">
                          I agree to the Terms of Service and Privacy Policy
                        </label>
                      </motion.div>

                      <button type="submit" disabled={loading} className={`${btnClass} mt-1`}>
                        {loading ? <Loader2 size={16} className="animate-spin" /> : "BEGIN THE JOURNEY"}
                      </button>
                    </form>

                    <div className="flex items-center gap-3 my-2">
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                      <span className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] text-xs sm:text-sm">or</span>
                      <div className="flex-1 h-px bg-[rgba(255,180,50,0.20)]" />
                    </div>

                    <button type="button" onClick={handleGoogle} className="w-full py-2.5 mb-2 rounded border border-white/20 hover:bg-white/5 transition-all flex items-center justify-center gap-3 text-white font-['var(--font-nav)'] uppercase tracking-[0.15em] text-xs sm:text-sm font-bold">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" /><path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" /><path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l3.68-2.84z" fill="#FBBC05" /><path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" /></svg>
                      Continue with Google
                    </button>

                    <div className="mt-2 text-center">
                      <p className="font-['var(--font-eb-garamond)'] italic text-[rgba(255,190,60,0.65)] text-sm">
                        Already have an account? <button onClick={() => setMode("signin")} className="text-[#ffd080] hover:underline underline-offset-4 font-semibold">Login here</button>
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

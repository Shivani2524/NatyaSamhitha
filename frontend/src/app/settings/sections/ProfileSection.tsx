"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { LogOut, Eye, EyeOff, Loader2, Check, Camera, Image as ImageIcon, Trash2, X, ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

export function ProfileSection() {
  const supabase = createClient();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [enlarged, setEnlarged] = useState(false);
  const [showActionsModal, setShowActionsModal] = useState(false);
  const [actionsStep, setActionsStep] = useState<"main" | "change">("main");

  // Camera state
  const [showCamera, setShowCamera] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Password change
  const [showPwSection, setShowPwSection] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const isOAuthOnly = (() => {
    if (!user) return false;
    const providers = user.app_metadata?.providers || [];
    const hasGoogle = providers.includes("google") || user.identities?.some((id: any) => id.provider === "google");
    const hasEmail = providers.includes("email") || user.identities?.some((id: any) => id.provider === "email");
    return hasGoogle && !hasEmail;
  })();

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data, error }) => {
      if (data?.user) {
        setUser(data.user);
        setDisplayName(data.user.user_metadata?.display_name || data.user.email?.split("@")[0] || "");
        
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
            const res = await fetch(`${API_BASE}/api/v1/community/profile/sync`, {
              headers: { Authorization: `Bearer ${session.access_token}` }
            });
            if (res.ok) {
              const resData = await res.json();
              if (resData.profile) {
                if (resData.profile.avatar_url) {
                  setAvatarUrl(resData.profile.avatar_url);
                }
                if (resData.profile.username) {
                  setUsername(resData.profile.username);
                }
                if (resData.profile.display_name) {
                  setDisplayName(resData.profile.display_name);
                }
                return;
              }
            }
          }
        } catch (e) {
          console.error("Failed to load community profile avatar:", e);
        }

        setAvatarUrl(data.user.user_metadata?.avatar_url || null);
      } else {
        router.push("/login");
      }
    });
  }, [router, supabase]);

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(t => t.stop());
      }
    };
  }, [cameraStream]);

  // Connect stream to video element
  useEffect(() => {
    if (showCamera && videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [showCamera, cameraStream]);

  const syncWithCommunity = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        await fetch(`${API_BASE}/api/v1/community/profile/sync`, {
          headers: { Authorization: `Bearer ${session.access_token}` }
        });
      }
    } catch (e) {
      console.error("Syncing community profile failed:", e);
    }
  };

  const handleSaveName = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    // Update Supabase user metadata
    await supabase.auth.updateUser({ 
      data: { 
        display_name: displayName.trim() 
      } 
    });
    // Also update community profile display_name
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
        await fetch(`${API_BASE}/api/v1/community/profile/update`, {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ display_name: displayName.trim() })
        });
      }
    } catch (err) {
      console.error("Failed to sync display name to community profile:", err);
    }
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleAvatarClick = () => {
    setActionsStep("main");
    setShowActionsModal(true);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    setShowActionsModal(false);
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        
        // Resize to 500x500 max to ensure sharp image quality
        const MAX_SIZE = 500;
        let width = img.width;
        let height = img.height;
        
        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const base64Avatar = canvas.toDataURL("image/webp", 0.85);
          setAvatarUrl(base64Avatar);
          
          try {
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
              const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
              await fetch(`${API_BASE}/api/v1/community/profile/update`, {
                method: "PUT",
                headers: {
                  "Content-Type": "application/json",
                  Authorization: `Bearer ${session.access_token}`
                },
                body: JSON.stringify({ avatar_url: base64Avatar })
              });
            }
          } catch (err) {
            console.error("Failed to update database profile avatar:", err);
          }

          // Clear auth metadata to avoid HTTP 431
          await supabase.auth.updateUser({ data: { avatar_url: null } });
        }
        setUploadingAvatar(false);
      };
      if (event.target?.result) {
        img.src = event.target.result as string;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const startCamera = async () => {
    setShowActionsModal(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      setCameraStream(stream);
      setShowCamera(true);
    } catch (err) {
      console.error("Camera error:", err);
      alert("Unable to access the camera. Please ensure permissions are granted.");
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
      setCameraStream(null);
    }
    setShowCamera(false);
  };

  const capturePhoto = async () => {
    if (videoRef.current) {
      const video = videoRef.current;
      const canvas = document.createElement("canvas");
      
      // Crop square from the center of the video feed
      const size = Math.min(video.videoWidth, video.videoHeight);
      const startX = (video.videoWidth - size) / 2;
      const startY = (video.videoHeight - size) / 2;
      
      const TARGET_SIZE = 500;
      canvas.width = TARGET_SIZE;
      canvas.height = TARGET_SIZE;
      const ctx = canvas.getContext("2d");
      
      if (ctx) {
        ctx.drawImage(video, startX, startY, size, size, 0, 0, TARGET_SIZE, TARGET_SIZE);
        const base64Avatar = canvas.toDataURL("image/webp", 0.85);
        
        stopCamera();
        setUploadingAvatar(true);
        setAvatarUrl(base64Avatar);

        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
            await fetch(`${API_BASE}/api/v1/community/profile/update`, {
              method: "PUT",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${session.access_token}`
              },
              body: JSON.stringify({ avatar_url: base64Avatar })
            });
          }
        } catch (err) {
          console.error("Failed to update database profile avatar from camera:", err);
        }

        // Clear auth metadata to avoid HTTP 431
        await supabase.auth.updateUser({ data: { avatar_url: null } });
        setUploadingAvatar(false);
      }
    }
  };

  const handlePasswordChange = async () => {
    setPwMsg(null);
    if (!isOAuthOnly && !currentPassword) {
      setPwMsg({ type: "error", text: "Current password is required." });
      return;
    }
    const hasLetters = /[a-zA-Z]/.test(newPassword);
    const hasNumbers = /[0-9]/.test(newPassword);
    const hasSymbols = /[.\-@]/.test(newPassword);
    if (newPassword.length < 8 || !hasLetters || !hasNumbers || !hasSymbols) {
      setPwMsg({
        type: "error",
        text: "Password does not meet requirements (minimum 8 chars, 1 letter, 1 number, 1 special char: . - @)"
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwMsg({ type: "error", text: "Passwords do not match." });
      return;
    }
    setPwLoading(true);

    if (!isOAuthOnly) {
      // Verify current password first by signing in
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user?.email,
        password: currentPassword,
      });

      if (signInError) {
        setPwLoading(false);
        setPwMsg({ type: "error", text: "Current password in Incorrect" });
        return;
      }
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setPwLoading(false);
    if (error) {
      setPwMsg({ type: "error", text: error.message });
    } else {
      setPwMsg({
        type: "success",
        text: isOAuthOnly ? "Password set successfully" : "Password Changed successfully"
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setShowPwSection(false);

      // Refresh user session state so isOAuthOnly becomes false
      const { data: { user: updatedUser } } = await supabase.auth.getUser();
      if (updatedUser) {
        setUser(updatedUser);
      }

      setTimeout(() => setPwMsg(null), 3000);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  const initials = displayName ? displayName.slice(0, 2).toUpperCase() : "NS";

  return (
    <>
      <div className="space-y-8 max-w-xl">
        <div>
          <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">My Profile</h2>
        </div>

        {/* Avatar & Name */}
        <div className="flex items-center gap-5">
          <div 
            onClick={handleAvatarClick}
            className="relative w-16 h-16 rounded-full bg-[var(--gold-royal)]/20 border-2 border-[var(--gold-royal)]/40 flex items-center justify-center text-[var(--gold-bright)] font-nav text-xl font-bold tracking-wider cursor-pointer group overflow-hidden"
            title="Click to view or change profile picture"
          >
            {uploadingAvatar ? (
              <Loader2 className="w-5 h-5 animate-spin text-[var(--gold-bright)]" />
            ) : avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              initials
            )}
            
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera className="w-5 h-5 text-white/80" />
            </div>
            
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleAvatarChange} 
              accept="image/*" 
              className="hidden" 
            />
          </div>
          
          <div className="flex-1 space-y-3">
            {/* Display Name - editable */}
            <div className="space-y-1">
              <label className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider font-nav">Display Name <span className="text-[var(--gold-pale)] normal-case">(changeable)</span></label>
              <div className="flex gap-2">
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="flex-1 bg-[var(--muted)] border border-[var(--gold-royal)]/20 rounded-lg px-3 py-2 text-sm text-[var(--foreground)] font-body focus:outline-none focus:border-[var(--gold-bright)]/50 transition-colors"
                  placeholder="Your display name"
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

            {/* Username - read-only */}
            {username && (
              <div className="space-y-1">
                <label className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider font-nav flex items-center gap-1.5">
                  Username
                  <span className="normal-case text-[10px] px-1.5 py-0.5 rounded bg-[var(--gold-royal)]/10 text-[var(--gold-pale)] border border-[var(--gold-royal)]/20">permanent · cannot be changed</span>
                </label>
                <div className="flex items-center gap-2 bg-[var(--muted)] border border-[var(--border)] rounded-lg px-3 py-2">
                  <span className="text-[var(--gold-bright)]/60 text-sm font-body select-none">@</span>
                  <span className="text-sm text-[var(--foreground)]/70 font-body font-medium tracking-wide">{username}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Email */}
        <div className="space-y-1">
          <label className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider font-nav">Email Address</label>
          <p className="text-sm text-[var(--foreground)]/70 font-body bg-[var(--muted)] border border-[var(--border)] rounded-lg px-3 py-2">
            {user ? ((user.email ? user.email.toLowerCase() : "") || "Not provided (Phone login)") : "Loading..."}
          </p>
        </div>

        {/* Change Password */}
        <div className="space-y-3">
          <button
            onClick={() => setShowPwSection(!showPwSection)}
            className="text-sm text-[var(--gold-bright)] hover:text-[var(--gold-pale)] font-body transition-colors underline underline-offset-4"
          >
            {showPwSection
              ? (isOAuthOnly ? "Cancel password setting" : "Cancel password change")
              : (isOAuthOnly ? "Set Password" : "Change Password")}
          </button>
          {showPwSection && (
            <div className="space-y-3 p-4 rounded-xl bg-[var(--card)] border border-[var(--gold-royal)]/15">
              {!isOAuthOnly && (
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  className="w-full bg-[var(--muted)] border border-[var(--gold-royal)]/20 rounded-lg px-3 py-2 text-sm text-[var(--foreground)] font-body focus:outline-none focus:border-[var(--gold-bright)]/50"
                />
              )}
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
              <div className="text-xs text-[var(--muted-foreground)] font-body space-y-0.5 mt-1 pl-1">
                <p className="font-semibold text-[rgba(255,190,60,0.85)]">Password Requirements:</p>
                <ul className="list-disc pl-4 space-y-0.5">
                  <li>Minimum 8 characters</li>
                  <li>Contains at least one letter</li>
                  <li>Contains at least one number</li>
                  <li>Contains at least one special character (@ . -)</li>
                </ul>
              </div>
              <button onClick={handlePasswordChange} disabled={pwLoading}
                className="px-5 py-2 rounded-lg bg-[var(--gold-royal)] text-[var(--maroon-black)] text-sm font-bold font-nav tracking-wider hover:bg-[var(--gold-bright)] transition-colors disabled:opacity-50"
              >
                {pwLoading ? "Updating..." : (isOAuthOnly ? "Set Password" : "Update Password")}
              </button>
            </div>
          )}
          {pwMsg && (
            <p className={`text-xs font-body ${pwMsg.type === "success" ? "text-green-400" : "text-red-400"}`}>{pwMsg.text}</p>
          )}
        </div>

        {/* Danger Zone */}
        <div className="pt-6 border-t border-[var(--border)] space-y-3">
          <button onClick={handleSignOut}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/30 text-red-400 text-sm font-body hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* Enlarged Photo Modal */}
      <AnimatePresence>
        {enlarged && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
            onClick={() => setEnlarged(false)}
          >
            <motion.div 
              initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.8, opacity: 0 }}
              className="relative w-64 h-64 md:w-96 md:h-96 rounded-full overflow-hidden border-4 border-[var(--gold-royal)]/50 shadow-2xl"
              onClick={(e) => e.stopPropagation()} 
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="Avatar Enlarged" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-[var(--maroon-black)] flex items-center justify-center text-[var(--gold-bright)] font-nav text-6xl md:text-8xl font-bold tracking-wider">
                  {initials}
                </div>
              )}
            </motion.div>
            
            <button 
              className="absolute top-8 right-8 text-white/60 hover:text-white bg-black/40 p-2 rounded-full transition-colors"
              onClick={() => setEnlarged(false)}
            >
              <X className="w-6 h-6" />
            </button>
            
            <p className="absolute bottom-10 text-white/50 text-sm font-body font-medium tracking-wide">
              Click background or close button to return
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Profile Actions Modal */}
      <AnimatePresence>
        {showActionsModal && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4"
            onClick={() => setShowActionsModal(false)}
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }}
              className="bg-[var(--maroon-black)] border border-[var(--gold-royal)]/30 rounded-2xl p-6 w-full max-w-sm shadow-xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <AnimatePresence mode="wait">
                {actionsStep === "main" ? (
                  <motion.div
                    key="main"
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.15 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-nav text-lg text-[var(--gold-bright)] uppercase tracking-widest">Profile Picture</h3>
                      <button onClick={() => setShowActionsModal(false)} className="text-[var(--gold-royal)]/60 hover:text-[var(--gold-bright)] transition-colors">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-3">
                      <button 
                        onClick={() => {
                          setEnlarged(true);
                          setShowActionsModal(false);
                        }}
                        className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-[var(--gold-royal)]/10 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/20 transition-all font-body text-sm font-medium border border-[var(--gold-royal)]/10 hover:border-[var(--gold-royal)]/30"
                      >
                        <Eye className="w-5 h-5 text-[var(--gold-bright)]/80" /> View Profile Picture
                      </button>
                      
                      <button 
                        onClick={() => setActionsStep("change")}
                        className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-[var(--gold-royal)]/10 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/20 transition-all font-body text-sm font-medium border border-[var(--gold-royal)]/10 hover:border-[var(--gold-royal)]/30"
                      >
                        <Camera className="w-5 h-5 text-[var(--gold-bright)]/80" /> Change Profile Picture
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div
                    key="change"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.15 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <button 
                        onClick={() => setActionsStep("main")} 
                        className="flex items-center gap-1 text-[var(--gold-royal)]/80 hover:text-[var(--gold-bright)] transition-colors text-sm font-nav uppercase tracking-wider"
                      >
                        <ChevronLeft className="w-4 h-4" /> Back
                      </button>
                      <button onClick={() => setShowActionsModal(false)} className="text-[var(--gold-royal)]/60 hover:text-[var(--gold-bright)] transition-colors">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <h3 className="font-nav text-base text-[var(--gold-bright)] uppercase tracking-widest mb-1">Change Picture</h3>

                    <div className="space-y-3">
                      <button 
                        onClick={startCamera}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-[var(--gold-royal)]/10 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/20 transition-all font-body text-sm border border-[var(--gold-royal)]/10 hover:border-[var(--gold-royal)]/30"
                      >
                        <Camera className="w-5 h-5 text-[var(--gold-bright)]/80" /> Take Photo
                      </button>
                      
                      <button 
                        onClick={() => { fileInputRef.current?.click(); setShowActionsModal(false); }}
                        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-[var(--gold-royal)]/10 text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/20 transition-all font-body text-sm border border-[var(--gold-royal)]/10 hover:border-[var(--gold-royal)]/30"
                      >
                        <ImageIcon className="w-5 h-5 text-[var(--gold-bright)]/80" /> Choose from Gallery / Files
                      </button>
                      
                      {avatarUrl && (
                        <button 
                          onClick={async () => {
                            setAvatarUrl(null);
                            try {
                              const { data: { session } } = await supabase.auth.getSession();
                              if (session) {
                                const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
                                await fetch(`${API_BASE}/api/v1/community/profile/update`, {
                                  method: "PUT",
                                  headers: {
                                    "Content-Type": "application/json",
                                    Authorization: `Bearer ${session.access_token}`
                                  },
                                  body: JSON.stringify({ avatar_url: null })
                                });
                              }
                            } catch (err) {
                              console.error("Failed to clear database avatar:", err);
                            }
                            await supabase.auth.updateUser({ data: { avatar_url: null } });
                            setShowActionsModal(false);
                          }}
                          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-colors font-body text-sm mt-4"
                        >
                          <Trash2 className="w-5 h-5" /> Remove Photo
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* WebRTC Camera Modal */}
      <AnimatePresence>
        {showCamera && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md px-4"
          >
            <div className="w-full max-w-md bg-[var(--maroon-black)] rounded-3xl overflow-hidden border border-[var(--gold-royal)]/30 shadow-2xl relative">
              
              {/* Header */}
              <div className="absolute top-0 inset-x-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/80 to-transparent">
                <h3 className="font-nav text-[var(--gold-bright)] uppercase tracking-widest text-sm">Take a Photo</h3>
                <button onClick={stopCamera} className="text-white/70 hover:text-white transition-colors bg-black/30 p-1.5 rounded-full">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Video Feed */}
              <div className="relative aspect-square w-full bg-black flex items-center justify-center overflow-hidden">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover scale-x-[-1]" 
                />
                
                {/* Crop Guide (Circle) */}
                <div className="absolute inset-0 border-[40px] border-black/40 pointer-events-none" style={{ borderRadius: '50%' }}></div>
                <div className="absolute inset-0 border-2 border-[var(--gold-bright)]/50 rounded-full m-8 pointer-events-none"></div>
              </div>

              {/* Controls */}
              <div className="p-6 bg-[var(--maroon-black)] flex justify-center pb-8">
                <button 
                  onClick={capturePhoto}
                  className="w-16 h-16 rounded-full bg-[var(--gold-royal)] border-4 border-[var(--gold-royal)]/30 flex items-center justify-center hover:bg-[var(--gold-bright)] transition-colors"
                >
                  <Camera className="w-6 h-6 text-[var(--maroon-black)]" />
                </button>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

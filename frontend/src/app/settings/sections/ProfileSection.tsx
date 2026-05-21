"use client";

import { useState, useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { LogOut, Eye, EyeOff, Loader2, Check, Camera, Image, Trash2, X } from "lucide-react";
import { useRouter } from "next/navigation";

export function ProfileSection() {
  const supabase = createClient();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [displayName, setDisplayName] = useState("");
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Password change
  const [showPwSection, setShowPwSection] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Profile Photo State & Refs
  const [showEnlarged, setShowEnlarged] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        setUser(data.user);
        setDisplayName(data.user.user_metadata?.display_name || data.user.email?.split("@")[0] || "");
        setProfilePhoto(data.user.user_metadata?.avatar_url || null);
      }
    });
  }, []);

  const handleSaveName = async () => {
    if (!displayName.trim()) return;
    setSaving(true);
    await supabase.auth.updateUser({ 
      data: { 
        display_name: displayName.trim(),
        avatar_url: profilePhoto
      } 
    });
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

  const handleClick = () => {
    if (timerRef.current) {
      // Double click
      clearTimeout(timerRef.current);
      timerRef.current = null;
      setShowOptions(true);
    } else {
      // Potential single click
      timerRef.current = setTimeout(() => {
        setShowEnlarged(true);
        timerRef.current = null;
      }, 300);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfilePhoto(reader.result as string);
        setShowOptions(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const openCamera = async () => {
    setIsCameraOpen(true);
    setShowOptions(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      console.error("Error accessing camera:", err);
      alert("Could not access camera.");
      setIsCameraOpen(false);
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement("canvas");
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
        setProfilePhoto(dataUrl);
        // Stop stream
        const stream = videoRef.current.srcObject as MediaStream;
        const tracks = stream.getTracks();
        tracks.forEach((track) => track.stop());
        setIsCameraOpen(false);
      }
    }
  };

  const closeCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      const tracks = stream.getTracks();
      tracks.forEach((track) => track.stop());
    }
    setIsCameraOpen(false);
  };

  const removePhoto = () => {
    setProfilePhoto(null);
    setShowOptions(false);
  };

  const initials = displayName ? displayName.slice(0, 2).toUpperCase() : "NS";

  return (
    <div className="space-y-8 max-w-xl relative">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">My Profile</h2>

      </div>

      {/* Avatar & Name */}
      <div className="flex items-center gap-5">
        <div 
          onClick={handleClick}
          className="relative w-16 h-16 rounded-full bg-[var(--gold-royal)]/20 border-2 border-[var(--gold-royal)]/40 flex items-center justify-center text-[var(--gold-bright)] font-nav text-xl font-bold tracking-wider cursor-pointer overflow-hidden"
        >
          {profilePhoto ? (
            <img src={profilePhoto} alt="Profile" className="w-full h-full object-cover" />
          ) : (
            initials
          )}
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

      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileChange} 
        accept="image/*" 
        className="hidden" 
      />

      {/* Options Menu (Double Click) */}
      {showOptions && (
        <div className="absolute top-20 left-0 mt-2 w-48 bg-[var(--card)] border border-[var(--gold-royal)]/20 rounded-lg shadow-lg z-10">
          <ul className="py-1 text-sm text-[var(--foreground)]">
            <li 
              className="px-4 py-2 hover:bg-[var(--gold-royal)]/10 cursor-pointer flex items-center gap-2"
              onClick={() => { fileInputRef.current?.click(); }}
            >
              <Image className="w-4 h-4" /> Choose from Files
            </li>
            <li 
              className="px-4 py-2 hover:bg-[var(--gold-royal)]/10 cursor-pointer flex items-center gap-2"
              onClick={openCamera}
            >
              <Camera className="w-4 h-4" /> Take Photo
            </li>
            {profilePhoto && (
              <li 
                className="px-4 py-2 hover:bg-[var(--gold-royal)]/10 cursor-pointer flex items-center gap-2 text-red-400"
                onClick={removePhoto}
              >
                <Trash2 className="w-4 h-4" /> Remove Photo
              </li>
            )}
            <li 
              className="px-4 py-2 hover:bg-[var(--gold-royal)]/10 cursor-pointer flex items-center gap-2 border-t border-[var(--border)]"
              onClick={() => setShowOptions(false)}
            >
              Cancel
            </li>
          </ul>
        </div>
      )}

      {/* Camera Modal */}
      {isCameraOpen && (
        <div className="fixed inset-0 bg-black/80 flex flex-col items-center justify-center z-50">
          <div className="bg-[var(--card)] p-4 rounded-lg max-w-md w-full border border-[var(--gold-royal)]/20">
            <video ref={videoRef} className="w-full rounded-lg bg-black" />
            <div className="flex justify-between mt-4">
              <button 
                onClick={closeCamera}
                className="px-4 py-2 rounded-lg bg-[var(--muted)] text-[var(--foreground)] text-sm font-body hover:bg-[var(--muted)]/80"
              >
                Cancel
              </button>
              <button 
                onClick={capturePhoto}
                className="px-4 py-2 rounded-lg bg-[var(--gold-royal)] text-[var(--maroon-black)] text-sm font-bold font-nav hover:bg-[var(--gold-bright)]"
              >
                Capture
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged View (Single Click) */}
      {showEnlarged && profilePhoto && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50" onClick={() => setShowEnlarged(false)}>
          <div className="relative max-w-3xl max-h-[80vh] overflow-hidden" onClick={(e) => e.stopPropagation()}>
            <img src={profilePhoto} alt="Enlarged Profile" className="max-w-full max-h-full object-contain rounded-lg" />
            <button 
              onClick={() => setShowEnlarged(false)}
              className="absolute top-2 right-2 text-white bg-black/50 p-2 rounded-full hover:bg-black/70"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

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

        <button onClick={handleSignOut}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg border border-red-500/30 text-red-400 text-sm font-body hover:bg-red-500/10 transition-colors"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );
}

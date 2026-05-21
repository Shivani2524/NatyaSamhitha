"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Bug, Loader2, CheckCircle2, Image as ImageIcon, Camera } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function ReportBugModal() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState<string | null>(null);
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Camera state
  const [isCameraActive, setIsCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const toggle = () => {
      setOpen((v) => !v);
      if (!open) {
        // Reset state when opening
        setName("");
        setEmail("");
        setTitle("");
        setDescription("");
        setImage(null);
        setIsSuccess(false);
        setError(null);
        setIsCameraActive(false);
      }
    };
    window.addEventListener("toggle-report-bug-modal", toggle);
    return () => window.removeEventListener("toggle-report-bug-modal", toggle);
  }, [open]);

  // Clean up camera on unmount or modal close
  useEffect(() => {
    if (!open) {
      stopCamera();
    }
    return () => stopCamera();
  }, [open]);

  const startCamera = async (e: React.MouseEvent) => {
    e.preventDefault();
    setIsCameraActive(true);
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
    } catch (err) {
      setError("Camera access denied or unavailable.");
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  const capturePhoto = (e: React.MouseEvent) => {
    e.preventDefault();
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg");
        setImage(dataUrl);
        stopCamera();
      }
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith("image/")) {
        setError("Please select an image file.");
        return;
      }
      // Check file size (limit to 2MB for base64 storage)
      if (file.size > 2 * 1024 * 1024) {
        setError("Image size must be less than 2MB.");
        return;
      }
      setError(null);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setImage(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !title.trim() || !description.trim()) {
      setError("Please fill in all required fields.");
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const supabase = createClient();
      
      const { error: submitError } = await supabase
        .from('bug_reports')
        .insert([
          { 
            name: name.trim(),
            email: email.trim(),
            title: title.trim(), 
            description: description.trim(),
            image_data: image,
            user_agent: window.navigator.userAgent 
          }
        ]);

      if (submitError) {
        throw new Error(submitError.message);
      }

      setIsSuccess(true);
      setTimeout(() => {
        setOpen(false);
      }, 2500);
    } catch (err: any) {
      setError(err.message || "An error occurred while submitting the report.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            onClick={() => !isSubmitting && setOpen(false)}
            className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }} 
            animate={{ opacity: 1, scale: 1, y: 0 }} 
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="fixed inset-0 z-[101] flex items-center justify-center p-4"
          >
            <div className="bg-[#8B0000] border border-[#FFD700] rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 z-10 p-5 border-b border-[#FFD700] flex items-center justify-between bg-[#8B0000]">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg text-[#FFD700]">
                    <Bug className="w-5 h-5" />
                  </div>
                  <h2 className="font-nav text-lg tracking-[0.1em] uppercase text-[#FFD700]">Report a Bug / Complaint</h2>
                </div>
                <button 
                  onClick={() => !isSubmitting && setOpen(false)} 
                  disabled={isSubmitting}
                  className="p-1.5 rounded-lg text-[#FFD700]/70 hover:text-[#FFD700] transition-colors disabled:opacity-50"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6">
                {isSuccess ? (
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="flex flex-col items-center justify-center py-8 space-y-4 text-center"
                  >
                    <div className="w-16 h-16 rounded-full bg-[#FFFFFF]/10 text-[#FFD700] flex items-center justify-center mb-2 border border-[#FFD700]">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                    <h3 className="font-nav text-xl text-[#FFD700] uppercase tracking-widest">Report Submitted</h3>
                    <p className="text-sm font-body text-[#FFFFFF]">
                      Thank you for helping us improve Natya Samhitha! We will get back to you soon.
                    </p>
                  </motion.div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-5">
                    {error && (
                      <div className="p-3 text-xs font-body text-[#FFD700] bg-black/20 border border-[#FFD700] rounded-lg">
                        {error}
                      </div>
                    )}
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label htmlFor="name" className="text-xs uppercase tracking-[0.1em] font-nav text-[#FFD700]">
                          Name <span className="text-[#FFD700]">*</span>
                        </label>
                        <input
                          id="name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          disabled={isSubmitting}
                          placeholder="Your Name"
                          className="w-full px-3 py-2.5 rounded-xl border border-[#FFD700] bg-[#FFFFFF] text-sm font-body text-[#222] placeholder:text-[#222]/50 focus:outline-none focus:border-[#FFD700] focus:ring-2 focus:ring-[#FFD700]/50 transition-all disabled:opacity-50"
                        />
                      </div>
                      
                      <div className="space-y-1.5">
                        <label htmlFor="email" className="text-xs uppercase tracking-[0.1em] font-nav text-[#FFD700]">
                          Email <span className="text-[#FFD700]">*</span>
                        </label>
                        <input
                          id="email"
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          disabled={isSubmitting}
                          placeholder="your.email@example.com"
                          className="w-full px-3 py-2.5 rounded-xl border border-[#FFD700] bg-[#FFFFFF] text-sm font-body text-[#222] placeholder:text-[#222]/50 focus:outline-none focus:border-[#FFD700] focus:ring-2 focus:ring-[#FFD700]/50 transition-all disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="title" className="text-xs uppercase tracking-[0.1em] font-nav text-[#FFD700]">
                        Title / Complaint <span className="text-[#FFD700]">*</span>
                      </label>
                      <input
                        id="title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        disabled={isSubmitting}
                        placeholder="Brief summary of the issue"
                        className="w-full px-3 py-2.5 rounded-xl border border-[#FFD700] bg-[#FFFFFF] text-sm font-body text-[#222] placeholder:text-[#222]/50 focus:outline-none focus:border-[#FFD700] focus:ring-2 focus:ring-[#FFD700]/50 transition-all disabled:opacity-50"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="description" className="text-xs uppercase tracking-[0.1em] font-nav text-[#FFD700]">
                        Description <span className="text-[#FFD700]">*</span>
                      </label>
                      <textarea
                        id="description"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        disabled={isSubmitting}
                        placeholder="Please provide the details of your complaint or the steps to reproduce the bug."
                        rows={4}
                        className="w-full px-3 py-2.5 rounded-xl border border-[#FFD700] bg-[#FFFFFF] text-sm font-body text-[#222] placeholder:text-[#222]/50 focus:outline-none focus:border-[#FFD700] focus:ring-2 focus:ring-[#FFD700]/50 transition-all resize-none disabled:opacity-50"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs uppercase tracking-[0.1em] font-nav text-[#FFD700]">
                        Image (Optional, max 2MB)
                      </label>
                      
                      <canvas ref={canvasRef} className="hidden" />

                      {isCameraActive ? (
                        <div className="relative w-full rounded-xl overflow-hidden border border-[#FFD700] bg-black">
                          <video 
                            ref={videoRef} 
                            autoPlay 
                            playsInline 
                            className="w-full h-48 object-cover"
                          />
                          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-4">
                            <button
                              type="button"
                              onClick={stopCamera}
                              className="px-4 py-2 bg-[#8B0000] text-white text-xs uppercase font-bold tracking-wider rounded-lg border border-[#FFD700] hover:bg-black/50 transition-colors"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={capturePhoto}
                              className="px-4 py-2 bg-[#C8860A] text-white text-xs uppercase font-bold tracking-wider rounded-lg border border-[#FFD700] hover:bg-[#FFD700] hover:text-[#222] transition-colors flex items-center gap-2"
                            >
                              <Camera className="w-4 h-4" />
                              Capture
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="relative flex gap-2">
                          <input
                            id="image"
                            type="file"
                            accept="image/*"
                            onChange={handleImageChange}
                            disabled={isSubmitting}
                            className="hidden"
                          />
                          {!image ? (
                            <>
                              <label 
                                htmlFor="image"
                                className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-2 px-3 py-3 rounded-xl border border-dashed border-[#FFD700] bg-[#FFFFFF] text-sm font-body text-[#222] hover:bg-[#FFFFFF]/90 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <ImageIcon className="w-5 h-5 text-[#FFD700]" />
                                <span>Upload Image</span>
                              </label>
                              <button 
                                type="button"
                                onClick={startCamera}
                                disabled={isSubmitting}
                                className="flex-1 flex flex-col sm:flex-row items-center justify-center gap-2 px-3 py-3 rounded-xl border border-dashed border-[#FFD700] bg-[#FFFFFF] text-sm font-body text-[#222] hover:bg-[#FFFFFF]/90 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                <Camera className="w-5 h-5 text-[#FFD700]" />
                                <span>Take Photo</span>
                              </button>
                            </>
                          ) : (
                            <div className="flex-1 flex items-center gap-3 px-3 py-2.5 rounded-xl border border-dashed border-[#FFD700] bg-[#FFFFFF] text-sm font-body text-[#222]">
                              <ImageIcon className="w-4 h-4 text-[#FFD700]" />
                              <span className="flex-1 truncate">Image attached</span>
                            </div>
                          )}
                        </div>
                      )}

                      {image && !isCameraActive && (
                        <div className="mt-2 relative inline-block">
                          <img src={image} alt="Preview" className="h-20 rounded-md border border-[#FFD700]" />
                          <button
                            type="button"
                            onClick={() => setImage(null)}
                            className="absolute -top-2 -right-2 p-1 bg-[#8B0000] text-[#FFFFFF] border border-[#FFD700] rounded-full hover:bg-black/20 transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="pt-4 border-t border-[#FFD700]/50">
                      <button
                        type="submit"
                        disabled={isSubmitting || !name.trim() || !email.trim() || !title.trim() || !description.trim()}
                        className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl font-nav text-[0.8rem] tracking-[0.2em] uppercase font-bold bg-[#C8860A] text-[#FFFFFF] hover:bg-[#C8860A]/90 hover:scale-[1.02] active:scale-95 transition-all duration-300 shadow-lg shadow-black/20 disabled:opacity-50 disabled:hover:scale-100 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#FFFFFF]" />
                            Submitting...
                          </>
                        ) : (
                          "Submit Report"
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}

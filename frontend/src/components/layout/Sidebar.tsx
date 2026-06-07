"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Clock, History, Plus, X, Menu, Bookmark, Trash2, ChevronDown, ChevronUp, Settings, Shield, Bug, Users } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createBrowserClient } from "@supabase/ssr";
import { DailyShloka } from "@/components/daily-shloka";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    sessions,
    sidebarOpen,
    toggleSidebar,
    setSidebarOpen,
    savedItems,
    removeSavedItem,
    removeSession
  } = useAppStore();
  const [savedOpen, setSavedOpen] = useState(true);
  const [isAdminUser, setIsAdminUser] = useState(false);


  // Check if user has an admin role for the admin portal link
  useEffect(() => {
    const supabase = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        const role = session.user.app_metadata?.role;
        if (["super_admin", "admin", "moderator"].includes(role)) {
          setIsAdminUser(true);
        }
      }
    });
  }, []);

  const handleSessionTap = (sessionId: string) => {
    router.push(`/results?sessionId=${sessionId}`);
    // Close sidebar on mobile after selection
    if (typeof window !== "undefined" && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  };

  const sortedSessions = Object.values(sessions)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  const filteredSavedItems = savedItems;

  if (pathname === "/login" || pathname?.startsWith("/community")) {
    return null;
  }

  return (
    <>
      {/* Toggle Button (Visible only when closed) */}
      {!sidebarOpen && pathname !== "/settings" && (
        <button
          onClick={toggleSidebar}
          className="fixed top-6 left-6 z-[70] p-3 rounded-xl bg-[var(--maroon-black)]/80 backdrop-blur-md border border-[var(--gold-royal)]/30 text-[var(--gold-bright)] shadow-xl hover:bg-[var(--maroon-deep)] transition-all duration-300"
          aria-label="Open Sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>
      )}


      {/* Mobile Backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[55] md:hidden"
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={false}
        animate={{
          width: sidebarOpen ? 280 : 0,
          x: sidebarOpen ? 0 : -280,
        }}
        transition={{ type: "spring", damping: 25, stiffness: 200 }}
        className={`
          fixed md:relative h-screen z-[60] md:z-40 shrink-0
          glass-maroon overflow-hidden
          shadow-2xl md:shadow-none
        `}
      >
        <div className="w-[280px] flex flex-col h-full">
          {/* Header Area */}
          <div className="h-[76px] px-6 border-b border-[var(--gold-royal)]/10 flex items-center gap-3 shrink-0">
            <button
              onClick={toggleSidebar}
              className="p-1 rounded-lg text-[var(--gold-bright)] hover:bg-[var(--glass-gold)] transition-colors"
              aria-label="Toggle Sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              href="/"
              className="group flex items-center"
              aria-label="Natya Samhita Home"
              onClick={() => typeof window !== "undefined" && window.innerWidth < 768 && setSidebarOpen(false)}
            >
              <Image
                src="/Natya Samhita heading.png"
                alt="Natya Samhita"
                width={150}
                height={47}
                className="object-contain h-[44px] w-auto"
                priority
              />
            </Link>
          </div>

          {/* Main Content Area */}
          <div className="flex-1 overflow-y-auto py-8 px-5 scrollbar-hide space-y-10">

            {/* New Inquiry Button */}
            <div className="space-y-3">
              <button
                onClick={() => {
                  router.push("/");
                  if (typeof window !== "undefined" && window.innerWidth < 768) setSidebarOpen(false);
                }}
                className="
                  flex items-center justify-center gap-3 w-full px-4 py-3.5 rounded-xl
                  font-nav text-[0.85rem] tracking-[0.2em] whitespace-nowrap uppercase font-extrabold
                  bg-[var(--gold-bright)] text-[var(--maroon-black)]
                  hover:scale-[1.02] active:scale-95
                  transition-all duration-300 shadow-lg shadow-black/20
                "
              >
                <Plus className="w-4 h-4 shrink-0" />
                New Chat
              </button>

              <button
                onClick={() => {
                  router.push("/community");
                  if (typeof window !== "undefined" && window.innerWidth < 768) setSidebarOpen(false);
                }}
                className="
                  flex items-center justify-center gap-3 w-full px-4 py-3.5 rounded-xl
                  font-nav text-[0.85rem] tracking-[0.2em] whitespace-nowrap uppercase font-extrabold
                  bg-[var(--gold-bright)] text-[var(--maroon-black)]
                  hover:scale-[1.02] active:scale-95
                  transition-all duration-300 shadow-lg shadow-black/20
                "
              >
                <Users className="w-4.5 h-4.5 shrink-0" />
                Community
              </button>
            </div>

            {/* Daily Shloka */}
            <DailyShloka
              variant="sidebar"
              onShlokaClick={(query) => {
                const sessionId = Date.now().toString();
                useAppStore.getState().addRecentSearch(query);
                const email = useAppStore.getState().userSettings.email;
                useAppStore.getState().createNewSession(sessionId, query, email);
                router.push(`/results?sessionId=${sessionId}&q=${encodeURIComponent(query)}`);
                if (typeof window !== "undefined" && window.innerWidth < 768) setSidebarOpen(false);
              }}
            />

            {/* Saved Items Section */}
            <div className="space-y-4">
              <button
                onClick={() => setSavedOpen(!savedOpen)}
                className="w-full flex items-center justify-between px-2 text-[0.85rem] font-nav tracking-[0.25em] text-[var(--gold-bright)] font-semibold uppercase group"
              >
                <div className="flex items-center gap-2">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Saved</span>
                </div>
                {savedOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>

              <AnimatePresence>
                {savedOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden space-y-2"
                  >
                    {filteredSavedItems.length === 0 ? (
                      <div className="px-3 py-6 rounded-xl border border-[var(--border)] bg-[var(--card)]/30 text-center">
                        <Bookmark className="w-6 h-6 mx-auto mb-2 opacity-20 text-[var(--gold-pale)]" />
                        <p className="text-[10px] font-body text-[var(--muted-foreground)]/60">No saved responses yet</p>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1 scrollbar-hide">
                        {filteredSavedItems.slice(0, 8).map((item) => (
                          <div
                            key={item.id}
                            className="
                              relative group flex flex-col gap-1 p-3 rounded-xl
                              bg-[var(--card)]/30 border border-[var(--gold-pale)]/20
                              hover:bg-[var(--card)]/50 transition-all duration-200 cursor-pointer
                            "
                            onClick={() => {
                              if (item.sessionId.startsWith("community_post_")) {
                                const postId = item.sessionId.replace("community_post_", "");
                                router.push(`/community/post/${postId}`);
                                if (typeof window !== "undefined" && window.innerWidth < 768) setSidebarOpen(false);
                              } else if (item.sessionId === "community") {
                                if (item.blockType === "community_post") {
                                  router.push(`/community/post/${item.id}`);
                                } else {
                                  router.push(`/community`);
                                }
                                if (typeof window !== "undefined" && window.innerWidth < 768) setSidebarOpen(false);
                              } else {
                                handleSessionTap(item.sessionId);
                              }
                            }}
                          >
                            <p className="text-xs font-body text-[var(--foreground)]/90 line-clamp-2 italic">
                              {item.topic}
                            </p>

                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeSavedItem(item.id);
                              }}
                              className="
                                absolute top-2 right-2 p-1 rounded-md bg-[var(--card)]/50 text-[var(--muted-foreground)]/40 
                                hover:text-red-400 hover:bg-[var(--card)]/80 opacity-0 group-hover:opacity-100
                                transition-all duration-200
                              "
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                        {filteredSavedItems.length > 8 && (
                          <button className="w-full py-2 text-[10px] font-nav uppercase tracking-widest text-[var(--gold-pale)] hover:underline">
                            View all
                          </button>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Recent Sessions */}
            {sortedSessions.length > 0 && (
              <div className="space-y-4">
                <h2 className="px-2 text-[0.85rem] font-nav tracking-[0.25em] text-[var(--gold-bright)] font-semibold flex items-center gap-2 whitespace-nowrap uppercase">
                  <History className="w-3.5 h-3.5 shrink-0" />
                  Recent History
                </h2>
                <div className="flex flex-col gap-2">
                  {sortedSessions.map((session) => (
                    <div key={session.id} className="relative group">
                      <button
                        onClick={() => handleSessionTap(session.id)}
                        className="
                          flex items-start gap-3 px-3 py-2.5 rounded-xl text-left
                          text-sm font-body w-full
                          text-[var(--foreground)] hover:text-[var(--gold-bright)] text-[0.95rem]
                          hover:bg-[var(--card)]/30
                          transition-all duration-200
                        "
                      >
                        <Clock className="w-3.5 h-3.5 mt-0.5 opacity-60 group-hover:opacity-100 shrink-0 transition-opacity" />
                        <span className="line-clamp-2 leading-relaxed capitalize pr-6">{session.title}</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSession(session.id);
                          if (pathname === '/results' && new URLSearchParams(window.location.search).get('sessionId') === session.id) {
                            router.push('/');
                          }
                        }}
                        className="
                          absolute top-1/2 -translate-y-1/2 right-2 p-1.5 rounded-md text-[var(--muted-foreground)]/40
                          hover:text-red-400 hover:bg-[var(--card)]/80 opacity-0 group-hover:opacity-100
                          transition-all duration-200 z-10
                        "
                        aria-label="Delete chat history"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Footer Area */}
          <div
            className="p-5 border-t border-[var(--gold-royal)]/10 shrink-0 space-y-3"
            style={{ backgroundColor: "var(--sidebar)" }}
          >
            {isAdminUser && (
              <a
                href={process.env.NEXT_PUBLIC_ADMIN_URL || "http://localhost:3001"}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-body text-[var(--gold-bright)] hover:bg-[var(--glass-gold)] transition-all"
              >
                <Shield className="w-4 h-4" />
                <span>Admin Portal</span>
              </a>
            )}
            <button
              onClick={() => {
                router.push("/settings");
                if (typeof window !== "undefined" && window.innerWidth < 768) setSidebarOpen(false);
              }}
              className="flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm font-body text-[var(--muted-foreground)] hover:text-[var(--gold-bright)] hover:bg-[var(--card)]/30 transition-all"
            >
              <Settings className="w-4 h-4" />
              <span>Settings</span>
            </button>
          </div>
        </div>
      </motion.aside>
    </>
  );
}

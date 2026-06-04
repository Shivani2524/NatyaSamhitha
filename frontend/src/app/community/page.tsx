"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Star,
  Search,
  Plus,
  Send,
  Users,
  Hash,
  Bookmark,
  Award,
  Sparkles,
  BookOpen,
  Filter,
  CheckCircle,
  ThumbsUp,
  X,
  Shield,
  Loader,
  ChevronRight,
  HelpCircle
} from "lucide-react";
import { Header } from "@/components/header";
import { createBrowserClient } from "@supabase/ssr";
import { useAppStore } from "@/lib/store";

// API Endpoint
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Post {
  id: string;
  channel_id: string;
  title: string;
  content: string;
  media_urls: string[];
  hashtags: string[];
  stars_count: number;
  replies_count: number;
  best_answer_id: string | null;
  created_at: string;
  username: string;
  display_name: string;
  avatar_url: string;
  user_role: string;
  channel_name: string;
  is_starred: boolean;
}

interface Channel {
  id: string;
  name: string;
  description: string;
}

interface ChatMsg {
  id: string;
  room_id: string;
  message: string;
  created_at: string;
  username: string;
  display_name: string;
  avatar_url: string;
  user_role: string;
}

export default function CommunityPage() {
  const router = useRouter();
  const { savedItems, toggleSavedItem } = useAppStore();

  // Supabase Auth
  const [supabase] = useState(() =>
    createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  );
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);

  // States
  const [posts, setPosts] = useState<Post[]>([]);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<string>("latest");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [activeMobileTab, setActiveMobileTab] = useState<"channels" | "feed" | "chat">("feed");

  // Create Post Modal State
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [newPostTitle, setNewPostTitle] = useState<string>("");
  const [newPostContent, setNewPostContent] = useState<string>("");
  const [newPostChannel, setNewPostChannel] = useState<string>("");
  const [newPostTags, setNewPostTags] = useState<string>("");
  const [customChannelName, setCustomChannelName] = useState<string>("");
  const [submittingPost, setSubmittingPost] = useState<boolean>(false);

  // Peer Help Desk State
  const [unresolvedDoubts, setUnresolvedDoubts] = useState<Post[]>([]);
  const [loadingUnresolved, setLoadingUnresolved] = useState<boolean>(true);
  const [communityStats, setCommunityStats] = useState<{
    total_posts: number;
    solved_posts: number;
    total_users: number;
    resolution_rate: number;
  }>({
    total_posts: 0,
    solved_posts: 0,
    total_users: 0,
    resolution_rate: 0
  });

  // Fetch Session on Mount
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setCurrentUser(session.user);
        syncCommunityProfile(session.access_token);
      }
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setCurrentUser(session.user);
        syncCommunityProfile(session.access_token);
      } else {
        setCurrentUser(null);
        setProfile(null);
      }
    });

    fetchChannels();
  }, []);

  // Fetch Channels
  const fetchChannels = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/community/channels`);
      if (res.ok) {
        const data = await res.json();
        setChannels(data);
      }
    } catch (err) {
      console.error("Error fetching channels:", err);
    }
  };

  // Sync / Fetch profile
  const syncCommunityProfile = async (token: string) => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/community/profile/sync`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.profile);
      }
    } catch (err) {
      console.error("Error syncing profile:", err);
    }
  };

  // Derived displayed posts (filters to bookmarked items if tab is active)
  const displayedPosts = filterType === "saved"
    ? posts.filter(post => savedItems.some(item => item.id === post.id && item.blockType === "community_post"))
    : posts;

  // Fetch Posts whenever filters change
  useEffect(() => {
    fetchPosts();
  }, [selectedChannel, filterType, searchQuery]);

  const fetchPosts = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      let url = `${API_BASE}/api/v1/community/posts?filter_type=${filterType === "saved" ? "latest" : filterType}`;
      if (selectedChannel) {
        url += `&channel_id=${selectedChannel}`;
      }
      if (searchQuery) {
        url += `&search=${encodeURIComponent(searchQuery)}`;
      }

      const res = await fetch(url, { headers });
      if (res.ok) {
        const data = await res.json();
        setPosts(data);
      }
    } catch (err) {
      console.error("Error fetching posts:", err);
    } finally {
      setLoading(false);
    }
  };

  // Star / Bookmark Post
  const handleToggleStar = async (postId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push("/login?redirect=/community");
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/community/posts/${postId}/star`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (res.ok) {
        const json = await res.json();
        setPosts((prevPosts) =>
          prevPosts.map((post) =>
            post.id === postId
              ? { ...post, is_starred: json.starred, stars_count: json.stars_count }
              : post
          )
        );
      }
    } catch (err) {
      console.error("Error toggling star:", err);
    }
  };

  // Submit new Post
  const handleSubmitPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostTitle.trim() || !newPostContent.trim() || !newPostChannel) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push("/login?redirect=/community");
      return;
    }

    setSubmittingPost(true);
    try {
      const tagsArray = newPostTags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag !== "");

      const res = await fetch(`${API_BASE}/api/v1/community/posts`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          channel_id: newPostChannel,
          title: newPostTitle,
          content: newPostContent,
          hashtags: tagsArray,
          custom_channel_name: newPostChannel === "other" ? customChannelName : undefined,
        }),
      });

      if (res.ok) {
        setIsModalOpen(false);
        setNewPostTitle("");
        setNewPostContent("");
        setNewPostChannel("");
        setNewPostTags("");
        setCustomChannelName("");
        fetchPosts();
        fetchChannels();
      } else {
        const err = await res.json();
        const errMsg = err.detail
          ? typeof err.detail === "string"
            ? err.detail
            : Array.isArray(err.detail)
            ? err.detail.map((d: any) => `${d.loc ? d.loc[d.loc.length - 1] : ""}: ${d.msg}`).join("\n")
            : JSON.stringify(err.detail)
          : "Failed to submit post";
        alert(errMsg);
      }
    } catch (err) {
      console.error("Error submitting post:", err);
    } finally {
      setSubmittingPost(false);
    }
  };

  // Peer Help Desk Logic
  useEffect(() => {
    fetchUnresolvedDoubts();
    fetchCommunityStats();
  }, [posts]); // Refresh stats and doubts when post list updates

  const fetchUnresolvedDoubts = async () => {
    setLoadingUnresolved(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/community/posts?filter_type=unresolved`);
      if (res.ok) {
        const data = await res.json();
        // Take the top 4 unresolved doubts
        setUnresolvedDoubts(data.slice(0, 4));
      }
    } catch (err) {
      console.error("Error fetching unresolved doubts:", err);
    } finally {
      setLoadingUnresolved(false);
    }
  };

  const fetchCommunityStats = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/community/stats`);
      if (res.ok) {
        const data = await res.json();
        setCommunityStats(data);
      }
    } catch (err) {
      console.error("Error fetching community stats:", err);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[var(--background)]">
      <Header showBack={true} backUrl="/" title="Community" />

      {/* Mobile Tab Bar */}
      <div className="lg:hidden flex border-b border-[var(--gold-royal)]/15 bg-[var(--background)] shrink-0 z-10">
        <button
          onClick={() => setActiveMobileTab("channels")}
          className={`flex-1 py-3 text-center font-nav text-xs uppercase tracking-wider transition-all duration-300 border-b-2 ${
            activeMobileTab === "channels"
              ? "text-[var(--gold-bright)] border-[var(--gold-bright)] font-bold bg-[var(--gold-bright)]/5"
              : "text-[var(--text-cream)]/70 border-transparent hover:text-[var(--gold-bright)]"
          }`}
        >
          Channels
        </button>
        <button
          onClick={() => setActiveMobileTab("feed")}
          className={`flex-1 py-3 text-center font-nav text-xs uppercase tracking-wider transition-all duration-300 border-b-2 ${
            activeMobileTab === "feed"
              ? "text-[var(--gold-bright)] border-[var(--gold-bright)] font-bold bg-[var(--gold-bright)]/5"
              : "text-[var(--text-cream)]/70 border-transparent hover:text-[var(--gold-bright)]"
          }`}
        >
          Discussions
        </button>
        <button
          onClick={() => setActiveMobileTab("chat")}
          className={`flex-1 py-3 text-center font-nav text-xs uppercase tracking-wider transition-all duration-300 border-b-2 ${
            activeMobileTab === "chat"
              ? "text-[var(--gold-bright)] border-[var(--gold-bright)] font-bold bg-[var(--gold-bright)]/5"
              : "text-[var(--text-cream)]/70 border-transparent hover:text-[var(--gold-bright)]"
          }`}
        >
          Live Chat
        </button>
      </div>

      {/* Main Container */}
      <div className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden p-4 lg:p-6 gap-6">
        
        {/* ==========================================
            LEFT SIDEBAR: Categories & Channels
            ========================================== */}
        <div className={`
          ${activeMobileTab === "channels" ? "flex flex-1" : "hidden lg:flex"}
          w-full lg:w-64 flex-col lg:shrink-0 glass-maroon p-4 rounded-2xl border border-[var(--gold-royal)]/15 h-full overflow-hidden
        `}>
          <div className="flex items-center gap-2.5 mb-5 px-1.5 shrink-0">
            <BookOpen className="w-5 h-5 text-[var(--gold-bright)]" />
            <h2 className="font-nav text-sm tracking-[0.2em] uppercase font-bold text-[var(--gold-bright)]">
              Channels
            </h2>
          </div>

          <div className="flex flex-col gap-2 overflow-y-auto pr-1 pb-2 scrollbar-hide flex-1">
            <button
              onClick={() => {
                setSelectedChannel(null);
                if (typeof window !== "undefined" && window.innerWidth < 1024) {
                  setActiveMobileTab("feed");
                }
              }}
              className={`
                flex items-center gap-3 px-4 py-2.5 rounded-xl font-nav text-sm tracking-[0.12em] text-left uppercase whitespace-nowrap transition-all duration-300
                ${
                  selectedChannel === null
                    ? "bg-[var(--glass-gold)] text-[var(--gold-bright)] border border-[var(--gold-bright)]/30"
                    : "text-[var(--text-primary)] hover:bg-[var(--card)]/30 border border-transparent"
                }
              `}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>All Discussions</span>
            </button>

            {channels.map((chan) => (
              <button
                key={chan.id}
                onClick={() => {
                  setSelectedChannel(chan.id);
                  if (typeof window !== "undefined" && window.innerWidth < 1024) {
                    setActiveMobileTab("feed");
                  }
                }}
                title={chan.description}
                className={`
                  flex items-center gap-3 px-4 py-2.5 rounded-xl font-nav text-sm tracking-[0.12em] text-left uppercase whitespace-nowrap transition-all duration-300
                  ${
                    selectedChannel === chan.id
                      ? "bg-[var(--glass-gold)] text-[var(--gold-bright)] border border-[var(--gold-bright)]/30"
                      : "text-[var(--text-primary)] hover:bg-[var(--card)]/30 border border-transparent"
                  }
                `}
              >
                <span>{chan.name}</span>
              </button>
            ))}
          </div>

          {/* User profile widget at the bottom */}
          {profile && (
            <div className="mt-auto border-t border-[var(--gold-royal)]/10 pt-4 flex items-center gap-3 shrink-0">
              <img
                src={profile.avatar_url}
                alt={profile.display_name}
                className="w-10 h-10 rounded-full border border-[var(--gold-bright)]/30"
              />
              <div className="overflow-hidden">
                <p className="text-sm font-semibold text-[var(--foreground)] truncate leading-tight">
                  {profile.display_name}
                </p>
                <p className="text-[11px] text-[var(--gold-pale)] tracking-wider lowercase font-body leading-none mt-0.5">
                  @{profile.username}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* ==========================================
            MIDDLE FEED: Main Discussion Content
            ========================================== */}
        <div className={`
          ${activeMobileTab === "feed" ? "flex" : "hidden lg:flex"}
          flex-1 flex-col h-full overflow-hidden
        `}>
          {/* Top filter and Search Section */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
            {/* Search Bar */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--muted-foreground)]/65" />
              <input
                type="text"
                placeholder="Search doubts, tips, mudras..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="
                  w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--gold-royal)]/15
                  bg-[var(--card)]/40 text-[0.95rem] font-body text-[var(--foreground)]
                  focus:outline-none focus:border-[var(--gold-bright)]/60
                  transition-all duration-300
                "
              />
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  if (!currentUser) {
                    router.push("/login?redirect=/community");
                  } else {
                    setIsModalOpen(true);
                  }
                }}
                className="
                  flex items-center gap-2 px-5 py-2.5 rounded-xl
                  font-nav text-sm tracking-[0.12em] uppercase font-bold
                  bg-[var(--gold-bright)] text-[var(--maroon-black)]
                  hover:scale-[1.02] active:scale-95 transition-all duration-300
                  shadow-lg shadow-black/10
                "
              >
                <Plus className="w-4 h-4 shrink-0" />
                Ask a Doubt
              </button>
            </div>
          </div>

          {/* Sorting / Filter tabs */}
          <div className="flex items-center gap-2 border-b border-[var(--gold-royal)]/10 pb-3 mb-4 overflow-x-auto scrollbar-hide">
            {[
              { id: "latest", label: "Latest" },
              { id: "trending", label: "Trending 🔥" },
              { id: "most_starred", label: "Most Starred ⭐" },
              { id: "most_answered", label: "Recently Answered" },
              { id: "saved", label: "Bookmarked 🔖" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterType(tab.id)}
                className={`
                  px-4 py-2.5 rounded-xl text-sm font-nav uppercase tracking-[0.1em] whitespace-nowrap transition-all duration-300
                  ${
                    filterType === tab.id
                      ? "bg-[var(--gold-bright)]/10 border border-[var(--gold-bright)]/30 text-[var(--gold-bright)] font-bold shadow-[0_0_12px_rgba(255,215,0,0.15)]"
                      : "text-[var(--text-cream)]/70 hover:text-[var(--gold-bright)] hover:bg-[var(--card)]/40 border border-transparent"
                  }
                `}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Posts Feed */}
          <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-hide">
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-[var(--muted-foreground)]">
                <Loader className="w-8 h-8 animate-spin mb-3 text-[var(--gold-bright)]" />
                <p className="text-sm font-body">Gathering community queries...</p>
              </div>
            ) : displayedPosts.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center glass-maroon p-8 rounded-2xl border border-[var(--gold-royal)]/10">
                <MessageSquare className="w-12 h-12 text-[var(--gold-bright)] opacity-20 mb-3" />
                <h3 className="text-base font-serif text-[var(--foreground)] mb-1">
                  No discussions found
                </h3>
                <p className="text-xs font-body text-[var(--muted-foreground)] max-w-xs">
                  {selectedChannel
                    ? "Be the first one to start a conversation in this channel!"
                    : "No matching community posts found. Try different filters or ask a doubt!"}
                </p>
              </div>
            ) : (
              displayedPosts.map((post) => (
                <motion.div
                  key={post.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="
                    p-5 rounded-2xl glass-maroon border border-[var(--gold-royal)]/15
                    hover:border-[var(--gold-bright)]/30 hover:scale-[1.005]
                    transition-all duration-300 cursor-pointer relative group flex flex-col justify-between
                  "
                  onClick={() => router.push(`/community/post/${post.id}`)}
                >
                  {/* Category and star toggle */}
                  <div className="flex items-center justify-between mb-3.5">
                    <span className="
                      px-2.5 py-0.5 rounded-full text-xs font-nav uppercase tracking-wider font-semibold
                      bg-[var(--gold-royal)]/10 text-[var(--gold-bright)] border border-[var(--gold-bright)]/20
                    ">
                      #{post.channel_name}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleToggleStar(post.id);
                        }}
                        className="p-2 rounded-full hover:bg-[var(--card)]/50 text-[var(--gold-pale)] hover:text-[var(--gold-bright)] transition-colors"
                        aria-label="Star post"
                      >
                        <Star
                          className={`w-4 h-4 transition-transform active:scale-125 ${
                            post.is_starred ? "fill-[var(--gold-bright)] text-[var(--gold-bright)] drop-shadow-[0_0_5px_rgba(255,215,0,0.5)]" : ""
                          }`}
                        />
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (savedItems.some(i => i.id === post.id)) {
                            alert("Already saved");
                            return;
                          }
                          toggleSavedItem({
                            id: post.id,
                            sessionId: "community",
                            topic: post.title,
                            blockType: "community_post",
                            content: post.content,
                            timestamp: Date.now(),
                          });
                        }}
                        className="p-2 rounded-full hover:bg-[var(--card)]/50 text-[var(--gold-pale)] hover:text-[var(--gold-bright)] transition-colors"
                        aria-label="Bookmark post"
                      >
                        <Bookmark
                          className={`w-4 h-4 transition-transform active:scale-125 ${
                            savedItems.some(i => i.id === post.id) ? "fill-[var(--gold-bright)] text-[var(--gold-bright)] drop-shadow-[0_0_5px_rgba(255,215,0,0.5)]" : ""
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* Creator header */}
                  <div className="flex items-center gap-3 mb-3">
                    <img
                      src={post.avatar_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${post.username}`}
                      alt={post.display_name}
                      className="w-8 h-8 rounded-full border border-[var(--gold-royal)]/20"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--foreground)]">
                          {post.display_name}
                        </span>
                        {(post.user_role === "expert" || post.user_role === "guru") && (
                          <span className="flex items-center gap-0.5 bg-yellow-500/10 text-yellow-500 text-[10.5px] px-1.5 py-0.2 rounded-full border border-yellow-500/20 font-nav uppercase font-semibold">
                            <Award className="w-2.5 h-2.5" /> Guru
                          </span>
                        )}
                        {(post.user_role === "member" || post.user_role === "learner") && (
                          <span className="flex items-center gap-0.5 bg-blue-500/10 text-blue-400 text-[10.5px] px-1.5 py-0.2 rounded-full border border-blue-500/20 font-nav uppercase font-semibold">
                            <BookOpen className="w-2.5 h-2.5" /> Learner
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[var(--muted-foreground)]/80">
                        @{post.username} • {new Date(post.created_at).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit"
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Title and content */}
                  <h3 className="font-serif text-[1.12rem] lg:text-[1.25rem] text-[var(--foreground)] mb-2 group-hover:text-[var(--gold-bright)] transition-colors leading-snug">
                    {post.title}
                  </h3>
                  
                  <p className="font-body text-sm lg:text-[0.95rem] text-[var(--text-primary)]/85 line-clamp-3 leading-relaxed mb-4">
                    {post.content}
                  </p>

                  {/* Tags */}
                  {post.hashtags && post.hashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {post.hashtags.map((tag) => (
                        <span
                          key={tag}
                          className="text-xs font-body text-[var(--gold-bright)]/70 hover:text-[var(--gold-bright)]"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Metadata and Stats */}
                  <div className="flex items-center gap-4 mt-auto pt-3 border-t border-[var(--gold-royal)]/5 text-sm text-[var(--muted-foreground)]">
                    <span className="flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5" /> {post.stars_count} stars
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" /> {post.replies_count} replies
                    </span>
                    {post.best_answer_id && (
                      <span className="flex items-center gap-1 text-green-500 text-xs uppercase font-nav font-semibold ml-auto">
                        <CheckCircle className="w-3.5 h-3.5" /> Best Answer Selected
                      </span>
                    )}
                    {post.stars_count >= 5 && (
                      <span className="flex items-center gap-0.5 text-yellow-500 text-[10px] uppercase font-nav font-semibold bg-yellow-500/5 px-2 py-0.5 rounded border border-yellow-500/20 ml-auto">
                        <Sparkles className="w-2.5 h-2.5 animate-pulse" /> Highly Recommended
                      </span>
                    )}
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </div>

        {/* ==========================================
            RIGHT COLUMN: Peer Help Desk & Unresolved Doubts
            ========================================== */}
        <div className={`
          ${activeMobileTab === "chat" ? "flex flex-1" : "hidden lg:flex"}
          w-full lg:w-80 flex-col lg:shrink-0 h-full overflow-hidden p-4 rounded-2xl glass-maroon border border-[var(--gold-royal)]/15
        `}>
          
          {/* Header */}
          <div className="flex items-center justify-between mb-4 border-b border-[var(--gold-royal)]/10 pb-3 shrink-0">
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4.5 h-4.5 text-[var(--gold-bright)] animate-pulse" />
              <h2 className="font-nav text-sm tracking-[0.2em] uppercase font-bold text-[var(--gold-bright)]">
                Help Desk
              </h2>
            </div>
            <span className="text-[10px] uppercase font-semibold font-nav text-yellow-500/90 bg-yellow-500/10 px-2 py-0.5 rounded border border-yellow-500/20">
              P2P Solving
            </span>
          </div>

          {/* Community Stats Widget */}
          <div className="bg-gradient-to-br from-[var(--gold-royal)]/10 to-transparent p-3.5 rounded-xl border border-[var(--gold-royal)]/10 mb-4 shrink-0">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider font-semibold">
                Doubt Resolution
              </span>
              <span className="text-sm font-bold text-[var(--gold-bright)] drop-shadow-[0_0_8px_rgba(245,200,120,0.3)]">
                {communityStats.resolution_rate}%
              </span>
            </div>
            {/* Progress bar */}
            <div className="w-full bg-[var(--maroon-black)]/60 rounded-full h-1.5 border border-[var(--gold-royal)]/10 mb-2">
              <div 
                className="bg-gradient-to-r from-yellow-600 to-[var(--gold-bright)] h-full rounded-full transition-all duration-500" 
                style={{ width: `${communityStats.resolution_rate}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-[var(--muted-foreground)]">
              <span>{communityStats.solved_posts} solved doubts</span>
              <span>{communityStats.total_posts} total</span>
            </div>
          </div>

          {/* Title for Doubts Section */}
          <div className="flex items-center gap-1.5 mb-2.5 px-1 shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-yellow-500" />
            <span className="text-xs uppercase font-semibold tracking-wider text-[var(--gold-bright)]">
              Open Doubts (Help a Dancer)
            </span>
          </div>

          {/* Unresolved doubts feed */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1 scrollbar-hide text-sm">
            {loadingUnresolved ? (
              <div className="flex flex-col items-center justify-center py-12 text-[var(--muted-foreground)] gap-2">
                <Loader className="w-6 h-6 animate-spin text-[var(--gold-bright)]" />
                <span className="text-xs italic">Loading open doubts...</span>
              </div>
            ) : unresolvedDoubts.length === 0 ? (
              <div className="text-center py-10 text-[var(--muted-foreground)] border border-dashed border-[var(--gold-royal)]/10 rounded-xl p-4">
                <CheckCircle className="w-6 h-6 text-green-500/80 mx-auto mb-2" />
                <p className="font-semibold text-xs text-[var(--foreground)] mb-1">All Caught Up!</p>
                <p className="text-[11px] leading-relaxed">Every doubt has been solved. Check back later or ask a new doubt!</p>
              </div>
            ) : (
              unresolvedDoubts.map((doubt) => (
                <motion.div
                  key={doubt.id}
                  whileHover={{ scale: 1.02 }}
                  onClick={() => router.push(`/community/post/${doubt.id}`)}
                  className="
                    flex flex-col gap-2 bg-[var(--card)]/20 p-3 rounded-xl border border-[var(--gold-royal)]/10 
                    hover:border-[var(--gold-bright)]/40 hover:bg-[var(--card)]/40 cursor-pointer transition-all duration-200
                  "
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[10px] text-[var(--gold-bright)] bg-[var(--gold-royal)]/5 px-2 py-0.5 rounded border border-[var(--gold-royal)]/25 font-nav font-medium">
                      #{doubt.channel_name.toLowerCase()}
                    </span>
                    <span className="text-[10px] text-[var(--muted-foreground)]">
                      {doubt.replies_count === 0 ? "No answers yet" : `${doubt.replies_count} replies`}
                    </span>
                  </div>

                  <h3 className="font-semibold text-sm text-[var(--foreground)] line-clamp-2 leading-snug group-hover:text-[var(--gold-bright)]">
                    {doubt.title}
                  </h3>

                  <div className="flex items-center gap-2 mt-1 border-t border-[var(--gold-royal)]/5 pt-2">
                    <img
                      src={doubt.avatar_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${doubt.username}`}
                      alt={doubt.display_name}
                      className="w-5 h-5 rounded-full border border-[var(--gold-royal)]/10 shrink-0"
                    />
                    <div className="flex items-center justify-between w-full">
                      <span className="text-[11px] font-medium text-[var(--muted-foreground)] truncate max-w-[100px]">
                        {doubt.display_name}
                      </span>
                      <span className="flex items-center gap-0.5 text-[10px] text-[var(--gold-bright)] font-semibold hover:underline">
                        Solve Doubt <ChevronRight className="w-2.5 h-2.5" />
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>

          {/* Gamified Call To Action Widget */}
          <div className="mt-4 p-3 bg-gradient-to-r from-[var(--gold-royal)]/10 to-[var(--gold-royal)]/5 border border-[var(--gold-royal)]/15 rounded-xl text-center shrink-0">
            <div className="flex justify-center gap-1.5 mb-1.5">
              <Award className="w-4 h-4 text-yellow-500 animate-bounce" />
              <span className="text-xs font-bold text-[var(--gold-bright)] font-nav tracking-wide uppercase">
                Earn Guru Status
              </span>
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--muted-foreground)]">
              Submit the **Best Answer** on your peers' doubts to build reputation and gain verified Guru badges!
            </p>
          </div>
        </div>

      </div>

      {/* ==========================================
          MODAL: Ask a Doubt / New Post Form
          ========================================== */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />

            <motion.div
              initial={{ scale: 0.95, y: 15 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 15 }}
              className="
                relative w-full max-w-xl p-6 rounded-2xl glass-maroon border border-[var(--gold-bright)]/30
                shadow-2xl shadow-black/45 z-10 flex flex-col max-h-[90vh] overflow-hidden
              "
            >
              <div className="flex items-center justify-between border-b border-[var(--gold-royal)]/10 pb-4 mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[var(--gold-bright)]" />
                  <h3 className="font-serif text-lg text-[var(--gold-bright)]">
                    Create Community Doubt / Discussion
                  </h3>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 rounded-lg text-[var(--gold-pale)] hover:bg-[var(--card)]/50 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSubmitPost} className="space-y-4 overflow-y-auto pr-1 flex-1 scrollbar-hide">
                {/* Title */}
                <div>
                  <label className="block text-sm font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1.5">
                    Title / Summary
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. How do you improve balance during turns?"
                    value={newPostTitle}
                    onChange={(e) => setNewPostTitle(e.target.value)}
                    className="
                      w-full px-4 py-2.5 rounded-xl border border-[var(--gold-royal)]/20
                      bg-[var(--card)]/30 text-base font-body text-[var(--foreground)]
                      focus:outline-none focus:border-[var(--gold-bright)]/60
                    "
                  />
                </div>

                {/* Channel Category */}
                <div>
                  <label className="block text-sm font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1.5">
                    Category Channel
                  </label>
                  <select
                    required
                    value={newPostChannel}
                    onChange={(e) => setNewPostChannel(e.target.value)}
                    className="
                      w-full px-4 py-2.5 rounded-xl border border-[var(--gold-royal)]/20
                      bg-[var(--card)]/30 text-base font-nav uppercase tracking-wider text-[var(--gold-bright)]
                      focus:outline-none focus:border-[var(--gold-bright)]/60
                    "
                  >
                    <option value="" disabled style={{ backgroundColor: "#1e0f0f", color: "#bfa37a" }}>
                      -- Select Channel Category --
                    </option>
                    {channels.map((chan) => (
                      <option
                        key={chan.id}
                        value={chan.id}
                        style={{ backgroundColor: "#1e0f0f", color: "#F5C878" }}
                      >
                        {chan.name}
                      </option>
                    ))}
                  </select>
                </div>

                {newPostChannel === "other" && (
                  <div className="mt-3 animate-[fadeIn_0.3s_ease-out]">
                    <label className="block text-xs font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1.5">
                      Custom Category Name / Specialized Domain
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sattriya, Mohiniyattam, Folk"
                      value={customChannelName}
                      onChange={(e) => setCustomChannelName(e.target.value)}
                      className="
                        w-full px-4 py-2.5 rounded-xl border border-[var(--gold-royal)]/20
                        bg-[var(--card)]/30 text-base font-body text-[var(--foreground)]
                        focus:outline-none focus:border-[var(--gold-bright)]/60
                      "
                    />
                  </div>
                )}

                {/* Content */}
                <div>
                  <label className="block text-sm font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1.5">
                    Discussion Content
                  </label>
                  <textarea
                    required
                    rows={5}
                    placeholder="Write your detailed query or share your practice experience here casually..."
                    value={newPostContent}
                    onChange={(e) => setNewPostContent(e.target.value)}
                    className="
                      w-full px-4 py-2.5 rounded-xl border border-[var(--gold-royal)]/20
                      bg-[var(--card)]/30 text-base font-body text-[var(--foreground)]
                      focus:outline-none focus:border-[var(--gold-bright)]/60 resize-none
                    "
                  />
                </div>

                {/* Hashtags */}
                <div>
                  <label className="block text-sm font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1.5">
                    Hashtags (Comma separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. balance, makeup, beginner"
                    value={newPostTags}
                    onChange={(e) => setNewPostTags(e.target.value)}
                    className="
                      w-full px-4 py-2.5 rounded-xl border border-[var(--gold-royal)]/20
                      bg-[var(--card)]/30 text-base font-body text-[var(--foreground)]
                      focus:outline-none focus:border-[var(--gold-bright)]/60
                    "
                  />
                </div>

                {/* Submit button */}
                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submittingPost}
                    className="
                      w-full flex items-center justify-center gap-2 py-3 rounded-xl
                      font-nav text-sm tracking-[0.2em] uppercase font-bold
                      bg-[var(--gold-bright)] text-[var(--maroon-black)] hover:scale-[1.01] active:scale-95
                      transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed
                    "
                  >
                    {submittingPost ? <Loader className="w-5 h-5 animate-spin" /> : <Send className="w-4 h-4" />}
                    <span>Post to Community</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Sloka 2: Center bottom of community page in desktop view */}
      <div className="hidden md:block w-full py-4 border-t border-[var(--gold-royal)]/15 bg-[var(--background)] text-center shrink-0 z-10">
        <p className="font-sanskrit text-[1.1rem] font-medium text-[var(--gold-bright)] leading-relaxed select-none">
          श्रद्धावाँल्लभते ज्ञानं तत्परः संयतेन्द्रियः ।<br />
          ज्ञानं लब्ध्वा परां शान्तिमचिरेणाधिगच्छति ॥
        </p>
      </div>
    </div>
  );
}

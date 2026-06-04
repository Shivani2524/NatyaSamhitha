"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  Star,
  Plus,
  Send,
  Users,
  ChevronLeft,
  Award,
  CheckCircle,
  BookOpen,
  X,
  Trash2,
  Edit2,
  CornerDownRight,
  Loader,
  Bookmark
} from "lucide-react";
import { Header } from "@/components/header";
import { createBrowserClient } from "@supabase/ssr";
import { useAppStore } from "@/lib/store";

// API Endpoint
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

interface Reply {
  id: string;
  post_id: string;
  parent_reply_id: string | null;
  content: string;
  stars_count: number;
  is_best: boolean;
  created_at: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  user_role: string;
  is_starred: boolean;
  replies: Reply[];
}

interface PostDetail {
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
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string;
  user_role: string;
  channel_name: string;
  is_starred: boolean;
  replies: Reply[];
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default function PostDetailPage({ params }: PageProps) {
  const router = useRouter();
  const { savedItems, toggleSavedItem } = useAppStore();
  const { id } = use(params);

  // Supabase auth
  const [supabase] = useState(() =>
    createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    )
  );
  const [currentUser, setCurrentUser] = useState<any>(null);

  // States
  const [post, setPost] = useState<PostDetail | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Reply Forms State
  const [rootReplyContent, setRootReplyContent] = useState<string>(" ");
  const [submittingReply, setSubmittingReply] = useState<boolean>(false);
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [nestedReplyContent, setNestedReplyContent] = useState<string>("");

  // Edit Reply State
  const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
  const [editingReplyContent, setEditingReplyContent] = useState<string>("");

  // Edit Post State
  const [isEditingPost, setIsEditingPost] = useState<boolean>(false);
  const [editingPostTitle, setEditingPostTitle] = useState<string>("");
  const [editingPostContent, setEditingPostContent] = useState<string>("");
  const [editingPostTags, setEditingPostTags] = useState<string>("");
  const [savingPost, setSavingPost] = useState<boolean>(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setCurrentUser(session.user);
      }
    });

    supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setCurrentUser(session.user);
      } else {
        setCurrentUser(null);
      }
    });
  }, []);

  useEffect(() => {
    fetchPostDetail();
  }, [id, currentUser]);

  const fetchPostDetail = async () => {
    setLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const headers: Record<string, string> = {};
      if (session?.access_token) {
        headers["Authorization"] = `Bearer ${session.access_token}`;
      }

      const res = await fetch(`${API_BASE}/api/v1/community/posts/${id}`, { headers });
      if (res.ok) {
        const data = await res.json();
        setPost(data);
      } else {
        router.push("/community");
      }
    } catch (err) {
      console.error("Error fetching post detail:", err);
      router.push("/community");
    } finally {
      setLoading(false);
    }
  };

  // Star Post
  const handleTogglePostStar = async () => {
    if (!post) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push(`/login?redirect=/community/post/${post.id}`);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/community/posts/${post.id}/star`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (res.ok) {
        const json = await res.json();
        setPost((prev) =>
          prev ? { ...prev, is_starred: json.starred, stars_count: json.stars_count } : null
        );
      }
    } catch (err) {
      console.error("Error toggling post star:", err);
    }
  };

  // Star Reply
  const handleToggleReplyStar = async (replyId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push(`/login?redirect=/community/post/${id}`);
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/community/replies/${replyId}/star`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (res.ok) {
        const json = await res.json();
        
        // Update reply star count and starred state locally in post.replies
        const updateRepliesRecursively = (repliesList: Reply[]): Reply[] => {
          return repliesList.map((r) => {
            if (r.id === replyId) {
              return { ...r, is_starred: json.starred, stars_count: json.stars_count };
            }
            if (r.replies && r.replies.length > 0) {
              return { ...r, replies: updateRepliesRecursively(r.replies) };
            }
            return r;
          });
        };

        setPost((prev) =>
          prev ? { ...prev, replies: updateRepliesRecursively(prev.replies) } : null
        );
      }
    } catch (err) {
      console.error("Error toggling reply star:", err);
    }
  };

  // Mark Best Answer
  const handleMarkBestAnswer = async (replyId: string) => {
    if (!post) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    try {
      const res = await fetch(`${API_BASE}/api/v1/community/posts/${post.id}/best-answer/${replyId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (res.ok) {
        // Fetch fresh details
        fetchPostDetail();
      }
    } catch (err) {
      console.error("Error marking best answer:", err);
    }
  };

  // Add Comment (Root or Nested)
  const handleAddReply = async (e: React.FormEvent, parentId: string | null = null) => {
    e.preventDefault();
    const content = parentId ? nestedReplyContent : rootReplyContent;
    if (!content.trim()) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
      router.push(`/login?redirect=/community/post/${id}`);
      return;
    }

    setSubmittingReply(true);
    try {
      const res = await fetch(`${API_BASE}/api/v1/community/posts/${id}/replies`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          content: content.trim(),
          parent_reply_id: parentId,
        }),
      });

      if (res.ok) {
        if (parentId) {
          setNestedReplyContent("");
          setReplyingToId(null);
        } else {
          setRootReplyContent(" ");
        }
        fetchPostDetail();
      }
    } catch (err) {
      console.error("Error submitting reply:", err);
    } finally {
      setSubmittingReply(false);
    }
  };

  // Delete Reply
  const handleDeleteReply = async (replyId: string) => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    if (!confirm("Are you sure you want to delete this reply?")) return;

    try {
      const res = await fetch(`${API_BASE}/api/v1/community/replies/${replyId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (res.ok) {
        fetchPostDetail();
      }
    } catch (err) {
      console.error("Error deleting reply:", err);
    }
  };

  // Edit Reply
  const handleSaveEditReply = async (e: React.FormEvent, replyId: string) => {
    e.preventDefault();
    if (!editingReplyContent.trim()) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    try {
      const res = await fetch(`${API_BASE}/api/v1/community/replies/${replyId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ content: editingReplyContent.trim() }),
      });

      if (res.ok) {
        setEditingReplyId(null);
        setEditingReplyContent("");
        fetchPostDetail();
      }
    } catch (err) {
      console.error("Error saving reply edit:", err);
    }
  };

  // Delete Post
  const handleDeletePost = async () => {
    if (!post) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    if (!confirm("Are you sure you want to delete this discussion?")) return;

    try {
      const res = await fetch(`${API_BASE}/api/v1/community/posts/${post.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (res.ok) {
        router.push("/community");
      }
    } catch (err) {
      console.error("Error deleting post:", err);
    }
  };

  // Save Post Edit
  const handleSavePostEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!post || !editingPostTitle.trim() || !editingPostContent.trim()) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;

    setSavingPost(true);
    try {
      const tagsArray = editingPostTags
        .split(",")
        .map((tag) => tag.trim())
        .filter((tag) => tag !== "");

      const res = await fetch(`${API_BASE}/api/v1/community/posts/${post.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          title: editingPostTitle.trim(),
          content: editingPostContent.trim(),
          hashtags: tagsArray,
        }),
      });

      if (res.ok) {
        setIsEditingPost(false);
        fetchPostDetail();
      } else {
        const err = await res.json();
        const errMsg = err.detail
          ? typeof err.detail === "string"
            ? err.detail
            : Array.isArray(err.detail)
            ? err.detail.map((d: any) => `${d.loc ? d.loc[d.loc.length - 1] : ""}: ${d.msg}`).join("\n")
            : JSON.stringify(err.detail)
          : "Failed to update discussion";
        alert(errMsg);
      }
    } catch (err) {
      console.error("Error saving post edit:", err);
    } finally {
      setSavingPost(false);
    }
  };

  // Reddit style threaded reply renderer (Recursive Component)
  const ReplyNode = ({ reply, depth = 0 }: { reply: Reply; depth: number }) => {
    const isOwner = currentUser && String(reply.user_id) === String(currentUser.id);
    const isPostCreator = post && String(post.user_id) === String(currentUser?.id);

    return (
      <div className="flex flex-col mt-4">
        {/* Connection line for visual hierarchy */}
        <div className="flex gap-3">
          {depth > 0 && (
            <div className="flex flex-col items-center">
              <CornerDownRight className="w-4.5 h-4.5 text-[var(--gold-royal)]/30 mt-1 shrink-0" />
            </div>
          )}

          <div className="flex-1 bg-[var(--card)]/15 border border-[var(--gold-royal)]/10 rounded-2xl p-4 relative">
            
            {/* Header info */}
            <div className="flex items-center gap-2.5 mb-2">
              <img
                src={reply.avatar_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${reply.username}`}
                alt={reply.display_name}
                className="w-7 h-7 rounded-full border border-[var(--gold-royal)]/20"
              />
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-sm font-semibold text-[var(--foreground)]">
                    {reply.display_name}
                  </span>
                  <span className="text-xs text-[var(--muted-foreground)]">
                    @{reply.username}
                  </span>
                  {(reply.user_role === "expert" || reply.user_role === "guru") && (
                    <span className="flex items-center gap-0.5 bg-yellow-500/10 text-yellow-500 text-[10px] px-1.5 py-0.1 rounded-full border border-yellow-500/20 font-nav uppercase font-semibold">
                      <Award className="w-2.5 h-2.5" /> Guru
                    </span>
                  )}
                  {(reply.user_role === "member" || reply.user_role === "learner") && (
                    <span className="flex items-center gap-0.5 bg-blue-500/10 text-blue-400 text-[10px] px-1.5 py-0.1 rounded-full border border-blue-500/20 font-nav uppercase font-semibold">
                      <BookOpen className="w-2.5 h-2.5" /> Learner
                    </span>
                  )}
                  {reply.is_best && (
                    <span className="flex items-center gap-0.5 bg-green-500/10 text-green-500 text-[10px] px-1.5 py-0.1 rounded-full border border-green-500/20 font-nav uppercase font-semibold">
                      <CheckCircle className="w-2.5 h-2.5" /> Best Answer
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-[var(--muted-foreground)]/60">
                  {new Date(reply.created_at).toLocaleDateString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit"
                  })}
                </span>
              </div>
            </div>

            {/* Content text / edit input */}
            {editingReplyId === reply.id ? (
              <form onSubmit={(e) => handleSaveEditReply(e, reply.id)} className="space-y-2 mt-2">
                <textarea
                  value={editingReplyContent}
                  onChange={(e) => setEditingReplyContent(e.target.value)}
                  className="w-full bg-[var(--card)]/30 border border-[var(--gold-royal)]/30 rounded-xl p-2.5 text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--gold-bright)]/60"
                  rows={3}
                />
                <div className="flex gap-2 justify-end">
                  <button
                    type="button"
                    onClick={() => setEditingReplyId(null)}
                    className="px-3 py-1 text-xs uppercase font-nav text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 text-xs bg-[var(--gold-bright)] text-[var(--maroon-black)] uppercase font-nav rounded-lg font-bold"
                  >
                    Save
                  </button>
                </div>
              </form>
            ) : (
              <p className="font-body text-sm lg:text-[0.95rem] text-[var(--text-primary)] leading-relaxed pl-1">
                {reply.content}
              </p>
            )}

            {/* Actions Footer */}
            <div className="flex items-center gap-4 mt-3 pt-2 border-t border-[var(--gold-royal)]/5 text-xs text-[var(--muted-foreground)]">
              <button
                onClick={() => handleToggleReplyStar(reply.id)}
                className={`flex items-center gap-1 hover:text-[var(--gold-bright)] transition-colors ${
                  reply.is_starred ? "text-[var(--gold-bright)] font-semibold" : ""
                }`}
              >
                <Star className={`w-3.5 h-3.5 ${reply.is_starred ? "fill-[var(--gold-bright)]" : ""}`} />
                <span>{reply.stars_count} stars</span>
              </button>

              <button
                onClick={() => {
                  if (savedItems.some((i) => i.id === reply.id)) {
                    alert("Already saved");
                    return;
                  }
                  toggleSavedItem({
                    id: reply.id,
                    sessionId: `community_post_${post?.id || ""}`,
                    topic: `Comment by @${reply.username} on "${post?.title || ""}"`,
                    blockType: "community_comment",
                    content: reply.content,
                    timestamp: Date.now(),
                  });
                }}
                className={`flex items-center gap-1 hover:text-[var(--gold-bright)] transition-colors ${
                  savedItems.some((i) => i.id === reply.id) ? "text-[var(--gold-bright)] font-semibold" : ""
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${savedItems.some((i) => i.id === reply.id) ? "fill-[var(--gold-bright)]" : ""}`} />
                <span>{savedItems.some((i) => i.id === reply.id) ? "Bookmarked" : "Bookmark"}</span>
              </button>

              {currentUser && (
                <button
                  onClick={() => {
                    setReplyingToId(replyingToId === reply.id ? null : reply.id);
                    setNestedReplyContent(`@${reply.username} `);
                  }}
                  className="hover:text-[var(--gold-bright)] transition-colors"
                >
                  Reply
                </button>
              )}

              {/* Mark Best Answer button for Post Creator */}
              {isPostCreator && !reply.is_best && (
                <button
                  onClick={() => handleMarkBestAnswer(reply.id)}
                  className="flex items-center gap-0.5 hover:text-green-500 font-semibold text-green-500/80 transition-colors ml-auto text-xs uppercase font-nav"
                >
                  <CheckCircle className="w-3 h-3" /> Mark Best
                </button>
              )}

              {/* Edit/Delete options for Owner */}
              {isOwner && (
                <div className="flex items-center gap-3.5 ml-auto">
                  <button
                    onClick={() => {
                      setEditingReplyId(reply.id);
                      setEditingReplyContent(reply.content);
                    }}
                    className="flex items-center gap-1 hover:text-[var(--gold-bright)]"
                    aria-label="Edit reply"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => handleDeleteReply(reply.id)}
                    className="flex items-center gap-1 hover:text-red-400"
                    aria-label="Delete reply"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>

            {/* Inline Nested Reply Input box */}
            <AnimatePresence>
              {replyingToId === reply.id && (
                <motion.form
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  onSubmit={(e) => handleAddReply(e, reply.id)}
                  className="mt-3 flex gap-2 overflow-hidden"
                >
                  <input
                    type="text"
                    required
                    placeholder="Reply casually in your own words..."
                    value={nestedReplyContent}
                    onChange={(e) => setNestedReplyContent(e.target.value)}
                    className="
                      flex-1 bg-[var(--card)]/40 border border-[var(--gold-royal)]/15 rounded-xl px-3 py-2 text-sm
                      focus:outline-none focus:border-[var(--gold-bright)]/60 text-[var(--foreground)]
                    "
                  />
                  <button
                    type="submit"
                    className="
                      px-3 py-2 rounded-xl bg-[var(--gold-bright)] text-[var(--maroon-black)] hover:scale-[1.02] active:scale-95
                      transition-all duration-200
                    "
                  >
                    <Send className="w-3.5 h-3.5" />
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

          </div>
        </div>

        {/* Recursive Children Nodes */}
        {reply.replies && reply.replies.length > 0 && (
          <div className="pl-4 lg:pl-8 border-l border-[var(--gold-royal)]/10 ml-3.5 lg:ml-7 mt-2 space-y-2">
            {reply.replies.map((child) => (
              <ReplyNode key={child.id} reply={child} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-screen overflow-hidden bg-[var(--background)]">
      <Header showBack backUrl="/community" title="Community Discussions" />

      {/* Main Container */}
      <div className="flex-1 overflow-y-auto p-4 lg:p-6 scrollbar-hide">
        <div className="max-w-3xl mx-auto space-y-6">
          
          {/* Back button */}
          <button
            onClick={() => router.push("/community")}
            className="
              flex items-center justify-center w-9 h-9 rounded-xl
              border border-[var(--gold-royal)]/25 text-[var(--gold-bright)]
              hover:bg-[var(--glass-gold)] transition-all duration-300 mb-2
            "
            title="Back to Community"
            aria-label="Back to Community"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-[var(--muted-foreground)]">
              <Loader className="w-8 h-8 animate-spin mb-3 text-[var(--gold-bright)]" />
              <p className="text-sm font-body">Unfolding discussion thread...</p>
            </div>
          ) : !post ? (
            <div className="text-center py-20 text-[var(--muted-foreground)]">
              <p>Discussion not found or has been removed.</p>
            </div>
          ) : (
            <>
              {/* ==========================================
                  POST DETAILS CARD
                  ========================================== */}
              <div className="p-6 rounded-2xl glass-maroon border border-[var(--gold-bright)]/20 shadow-xl relative">
                {/* Channel badge and delete action */}
                <div className="flex items-center justify-between mb-4">
                  <span className="
                    px-2.5 py-0.5 rounded-full text-xs font-nav uppercase tracking-wider font-semibold
                    bg-[var(--gold-royal)]/10 text-[var(--gold-bright)] border border-[var(--gold-bright)]/20
                  ">
                    #{post.channel_name}
                  </span>

                  {currentUser && String(post.user_id) === String(currentUser.id) && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setIsEditingPost(true);
                          setEditingPostTitle(post.title);
                          setEditingPostContent(post.content);
                          setEditingPostTags(post.hashtags.join(", "));
                        }}
                        className="p-2 rounded-full hover:bg-[var(--card)]/50 text-[var(--muted-foreground)] hover:text-[var(--gold-bright)] transition-colors"
                        aria-label="Edit post"
                      >
                        <Edit2 className="w-4.5 h-4.5" />
                      </button>
                      <button
                        onClick={handleDeletePost}
                        className="p-2 rounded-full hover:bg-[var(--card)]/50 text-[var(--muted-foreground)] hover:text-red-400 transition-colors"
                        aria-label="Delete post"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Creator Header */}
                <div className="flex items-center gap-3.5 mb-5">
                  <img
                    src={post.avatar_url || `https://api.dicebear.com/7.x/adventurer/svg?seed=${post.username}`}
                    alt={post.display_name}
                    className="w-10 h-10 rounded-full border border-[var(--gold-bright)]/30"
                  />
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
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
                    <span className="text-xs text-[var(--muted-foreground)]">
                      @{post.username} • {new Date(post.created_at).toLocaleDateString(undefined, {
                        month: "long",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit"
                      })}
                    </span>
                  </div>
                </div>

                {isEditingPost ? (
                  <form onSubmit={handleSavePostEdit} className="space-y-4 mb-6">
                    <div>
                      <label className="block text-xs font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1">
                        Title
                      </label>
                      <input
                        type="text"
                        required
                        value={editingPostTitle}
                        onChange={(e) => setEditingPostTitle(e.target.value)}
                        className="w-full bg-[var(--card)]/30 border border-[var(--gold-royal)]/30 rounded-xl px-3 py-2 text-base text-[var(--foreground)] focus:outline-none focus:border-[var(--gold-bright)]/60"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1">
                        Content
                      </label>
                      <textarea
                        required
                        rows={6}
                        value={editingPostContent}
                        onChange={(e) => setEditingPostContent(e.target.value)}
                        className="w-full bg-[var(--card)]/30 border border-[var(--gold-royal)]/30 rounded-xl p-3 text-base text-[var(--foreground)] focus:outline-none focus:border-[var(--gold-bright)]/60 resize-none font-body"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-nav uppercase tracking-wider text-[var(--gold-bright)] mb-1">
                        Hashtags (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={editingPostTags}
                        onChange={(e) => setEditingPostTags(e.target.value)}
                        className="w-full bg-[var(--card)]/30 border border-[var(--gold-royal)]/30 rounded-xl px-3 py-2 text-base text-[var(--foreground)] focus:outline-none focus:border-[var(--gold-bright)]/60 font-body"
                      />
                    </div>
                    <div className="flex gap-3 justify-end pt-2">
                      <button
                        type="button"
                        onClick={() => setIsEditingPost(false)}
                        className="px-4 py-2 text-sm uppercase font-nav text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingPost}
                        className="flex items-center gap-1.5 px-4 py-2 bg-[var(--gold-bright)] text-[var(--maroon-black)] uppercase font-nav text-sm rounded-xl font-bold hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50"
                      >
                        {savingPost ? <Loader className="w-3.5 h-3.5 animate-spin" /> : null}
                        Save Changes
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    {/* Title and Content */}
                    <h1 className="font-serif text-xl lg:text-2xl text-[var(--foreground)] mb-3.5 leading-tight">
                      {post.title}
                    </h1>
                    
                    <p className="font-body text-sm lg:text-base text-[var(--text-primary)]/90 leading-relaxed whitespace-pre-line mb-6 pl-0.5">
                      {post.content}
                    </p>

                    {/* Hashtags */}
                    {post.hashtags && post.hashtags.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-6">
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
                  </>
                )}

                 {/* Stars/Star Action and Replies count */}
                <div className="flex items-center gap-4 pt-4 border-t border-[var(--gold-royal)]/10 text-sm text-[var(--muted-foreground)]">
                  <button
                    onClick={handleTogglePostStar}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--card)]/40 hover:text-[var(--gold-bright)] transition-all ${
                      post.is_starred ? "text-[var(--gold-bright)] border border-[var(--gold-bright)]/30 font-semibold" : ""
                    }`}
                  >
                    <Star className={`w-4 h-4 transition-transform active:scale-125 ${post.is_starred ? "fill-[var(--gold-bright)] text-[var(--gold-bright)] drop-shadow-[0_0_5px_rgba(255,215,0,0.4)]" : ""}`} />
                    <span>{post.stars_count} stars</span>
                  </button>

                  <button
                    onClick={() => {
                      if (savedItems.some((i) => i.id === post.id)) {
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
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--card)]/40 hover:text-[var(--gold-bright)] transition-all ${
                      savedItems.some((i) => i.id === post.id) ? "text-[var(--gold-bright)] border border-[var(--gold-bright)]/30 font-semibold" : ""
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 transition-transform active:scale-125 ${savedItems.some((i) => i.id === post.id) ? "fill-[var(--gold-bright)] text-[var(--gold-bright)] drop-shadow-[0_0_5px_rgba(255,215,0,0.4)]" : ""}`} />
                    <span>{savedItems.some((i) => i.id === post.id) ? "Bookmarked" : "Bookmark"}</span>
                  </button>

                  <span className="flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4" /> {post.replies_count} replies
                  </span>
                </div>
              </div>

              {/* ==========================================
                  REPLIES / DISCUSSIONS THREAD HEADER
                  ========================================== */}
              <div className="pt-4">
                <h2 className="font-serif text-lg text-[var(--gold-bright)] border-b border-[var(--gold-royal)]/15 pb-2.5">
                  Conversations ({post.replies_count})
                </h2>

                {/* Main reply input box */}
                {currentUser ? (
                  <form onSubmit={(e) => handleAddReply(e, null)} className="mt-4 flex gap-3">
                    <img
                      src={`https://api.dicebear.com/7.x/adventurer/svg?seed=${currentUser.email?.split("@")[0]}`}
                      alt="User Avatar"
                      className="w-9 h-9 rounded-full border border-[var(--gold-royal)]/20 shrink-0 mt-1"
                    />
                    <div className="flex-1 flex flex-col gap-2">
                      <textarea
                        required
                        rows={3}
                        placeholder="Join the discussion in your own words, casually..."
                        value={rootReplyContent}
                        onChange={(e) => setRootReplyContent(e.target.value)}
                        className="
                          w-full bg-[var(--card)]/30 border border-[var(--gold-royal)]/15 rounded-xl p-3.5 text-base
                          focus:outline-none focus:border-[var(--gold-bright)]/60 text-[var(--foreground)] resize-none
                        "
                      />
                      <button
                        type="submit"
                        disabled={submittingReply || !rootReplyContent.trim()}
                        className="
                          self-end flex items-center gap-2 px-5 py-2 rounded-xl
                          font-nav text-sm tracking-[0.1em] uppercase font-bold
                          bg-[var(--gold-bright)] text-[var(--maroon-black)] hover:scale-[1.01] active:scale-95
                          transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed
                        "
                      >
                        {submittingReply ? <Loader className="w-4.5 h-4.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Submit Reply</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="mt-4 p-4 rounded-xl border border-dashed border-[var(--gold-royal)]/20 text-center">
                    <p className="text-sm font-body text-[var(--muted-foreground)]">
                      Want to join the conversation?{" "}
                      <button
                        onClick={() => router.push(`/login?redirect=/community/post/${post.id}`)}
                        className="text-[var(--gold-bright)] hover:underline font-semibold"
                      >
                        Sign in to reply
                      </button>
                    </p>
                  </div>
                )}

                {/* Recursive threaded comments list */}
                <div className="mt-6 space-y-4">
                  {post.replies.length === 0 ? (
                    <div className="py-8 text-center text-sm italic text-[var(--muted-foreground)]">
                      No comments yet. Share your experience or insights!
                    </div>
                  ) : (
                    post.replies.map((reply) => (
                      <ReplyNode key={reply.id} reply={reply} depth={0} />
                    ))
                  )}
                </div>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  );
}

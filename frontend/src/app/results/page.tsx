"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, User, ThumbsUp, ThumbsDown } from "lucide-react";
import Link from "next/link";
import { SearchBar } from "@/components/search/SearchBar";
import { ConsolidatedSlokaBox } from "@/components/results/ConsolidatedSlokaBox";
import { ScriptToggle } from "@/components/script-toggle";

import { BookmarkButton } from "@/components/results/BookmarkButton";
import { useChat } from "@/hooks/use-chat";
import { useAppStore } from "@/lib/store";
import { submitFeedback } from "@/lib/api";
import { parseAIResponse } from "@/lib/parseResult";
import type { ChatMessage } from "@/types";

function ThumbsFeedback({
  queryId,
  onSubmit,
}: {
  queryId: string;
  onSubmit: (qid: string, fb: 1 | -1) => Promise<void>;
}) {
  const [selected, setSelected] = useState<"like" | "dislike" | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handle = async (type: "like" | "dislike") => {
    if (selected || isSubmitting) return;
    setIsSubmitting(true);
    setSelected(type);
    try {
      await onSubmit(queryId, type === "like" ? 1 : -1);
    } catch {
      setSelected(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mt-5 flex items-center gap-3">
      <motion.button
        type="button"
        onClick={() => handle("like")}
        disabled={selected !== null}
        whileHover={!selected ? { scale: 1.15 } : {}}
        whileTap={!selected ? { scale: 0.9 } : {}}
        aria-label="Helpful"
        className={`
          p-2 rounded-lg border transition-all duration-200
          ${
            selected === "like"
              ? "border-[var(--gold-bright)] text-[var(--gold-bright)] bg-[var(--gold-bright)]/10"
              : selected === "dislike"
              ? "border-[var(--gold-royal)]/20 text-[var(--gold-royal)]/30 cursor-not-allowed"
              : "border-[var(--gold-royal)]/30 text-[var(--gold-royal)] hover:border-[var(--gold-bright)] hover:text-[var(--gold-bright)] hover:bg-[var(--gold-bright)]/10"
          }
        `}
      >
        <ThumbsUp size={16} strokeWidth={2} />
      </motion.button>

      <motion.button
        type="button"
        onClick={() => handle("dislike")}
        disabled={selected !== null}
        whileHover={!selected ? { scale: 1.15 } : {}}
        whileTap={!selected ? { scale: 0.9 } : {}}
        aria-label="Not helpful"
        className={`
          p-2 rounded-lg border transition-all duration-200
          ${
            selected === "dislike"
              ? "border-[var(--bronze-temple)] text-[var(--bronze-temple)] bg-[var(--bronze-temple)]/10"
              : selected === "like"
              ? "border-[var(--gold-royal)]/20 text-[var(--gold-royal)]/30 cursor-not-allowed"
              : "border-[var(--gold-royal)]/30 text-[var(--gold-royal)] hover:border-[var(--bronze-temple)] hover:text-[var(--bronze-temple)] hover:bg-[var(--bronze-temple)]/10"
          }
        `}
      >
        <ThumbsDown size={16} strokeWidth={2} />
      </motion.button>
    </div>
  );
}

function ChatMessageBubble({ 
  msg, 
  sessionId, 
  topic 
}: { 
  msg: ChatMessage; 
  sessionId: string; 
  topic: string;
}) {
  if (msg.role === "user") {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-end mb-6"
      >
        <div
          className="
            px-5 py-3 rounded-2xl rounded-tr-sm
            border border-[var(--gold-royal)]/50
            bg-[var(--glass-gold)]
            font-body user-message-text
            text-[var(--gold-royal)]
            shadow-lg shadow-[var(--shadow-warm)]
            max-w-[85%] sm:max-w-[70%]
            flex gap-3 items-start
          "
        >
          <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex justify-center mb-8 w-full"
    >
      <div className="relative w-full max-w-5xl group">
        <div
          className="
            w-full
            glass-card rounded-2xl p-6 sm:p-8
            border border-[var(--gold-royal)]/20
            shadow-xl shadow-[var(--shadow-warm)]
          "
        >

          {/* 2. AI Explanation */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-nav text-[0.9rem] tracking-[0.15em] uppercase text-[#B8860B] font-semibold">
                Explanation
              </h3>
              <BookmarkButton 
                item={{
                  id: `${sessionId}-explanation`,
                  sessionId,
                  topic,
                  blockType: "Explanation",
                  content: msg.content
                }}
              />
            </div>
            <div
              className="ai-response sacred-content chat-content font-body leading-relaxed text-[var(--text-primary)]"
              dangerouslySetInnerHTML={{ __html: parseAIResponse(msg.content) }}
            />
            {msg.isLoading && (
              <motion.span
                animate={{ opacity: [0, 1, 0] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
                className="inline-block mt-2 w-2 h-5 bg-[var(--gold-bright)] align-middle rounded-sm"
              />
            )}
          </div>

          {/* 3. Feedback at the bottom-left */}
          {!msg.isLoading && msg.queryId && (
            <ThumbsFeedback
              queryId={msg.queryId}
              onSubmit={(qid, fb) => submitFeedback(qid, fb as 1 | -1)}
            />
          )}
        </div>
      </div>
    </motion.div>
  );
}

function ChatUI() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("sessionId");
  const initialQuery = searchParams.get("q");
  const router = useRouter();

  const { messages, sendMessage, isTyping } = useChat();
  const { setActiveSessionId, sessions } = useAppStore();
  const hasSentInitialRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Set active session from URL, or create one if missing but initialQuery is present
  useEffect(() => {
    if (!sessionId && initialQuery) {
      const newSessionId = Date.now().toString();
      useAppStore.getState().createNewSession(newSessionId, initialQuery);
      router.replace(`/results?sessionId=${newSessionId}&q=${encodeURIComponent(initialQuery)}`);
      return;
    }
    if (sessionId) {
      setActiveSessionId(sessionId);
    }
  }, [sessionId, initialQuery, setActiveSessionId, router]);

  // Handle initial query if coming from home page
  useEffect(() => {
    if (sessionId && initialQuery && !hasSentInitialRef.current) {
      hasSentInitialRef.current = true;
      const session = useAppStore.getState().sessions[sessionId];
      
      // Only send if the session is brand new and has no messages yet
      if (session && session.messages.length === 0) {
        sendMessage(initialQuery, sessionId);
      }
      
      // Clean up the URL to remove the 'q' parameter so it doesn't re-trigger on refresh
      window.history.replaceState({}, "", `/results?sessionId=${sessionId}`);
    }
  }, [sessionId, initialQuery, sendMessage]);

  const handleNewInquiry = (query: string) => {
    if (query.trim() && sessionId && !isTyping) {
      sendMessage(query, sessionId);
    }
  };

  // Event delegation for dynamically injected "related topic" links
  const handleContentClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    const suggestionElement = target.closest(".next-suggestion");
    if (suggestionElement) {
      const topic = suggestionElement.getAttribute("data-topic");
      if (topic) {
        handleNewInquiry(topic);
      }
    }
  };

  // Auto-scroll to bottom when messages change or typing
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isTyping]);

  return (
    <div className="relative flex-1 flex flex-col h-full overflow-hidden">
      {/* Nataraja background watermark */}
      <div
        className="fixed inset-0 flex items-center justify-center pointer-events-none select-none z-0"
        aria-hidden="true"
      >
        <img
          src="/nataraja-bg.png"
          alt=""
          className="w-[708px] h-[708px] object-contain opacity-[0.04]"
          draggable={false}
        />
      </div>

      {/* Chat Messages Area (Scrollable) */}
      <div 
        className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4"
        onClick={handleContentClick}
      >
        <div className="max-w-5xl mx-auto w-full">
          {/* Header with Back Button */}
          <div className="flex items-center gap-4 mb-10">
            <button
              onClick={() => router.push("/")}
              className="
                flex items-center gap-2 px-4 py-2.5 rounded-xl
                bg-black/20 border border-[var(--gold-royal)]/20
                text-[var(--gold-royal)] hover:text-[var(--gold-bright)]
                hover:bg-black/40 hover:border-[var(--gold-bright)]/40
                transition-all duration-300 group shadow-lg
              "
            >
              <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
              <span className="font-nav text-[0.8rem] tracking-[0.2em] uppercase font-bold">Back</span>
            </button>
            
            <div className="flex flex-col">
              <span className="font-nav text-[0.6rem] tracking-[0.3em] uppercase text-[var(--gold-royal)]/50 font-bold mb-1">
                Current Inquiry
              </span>
              <h2 className="font-nav text-lg tracking-widest uppercase text-[var(--gold-bright)] font-bold line-clamp-1">
                {sessionId && sessions[sessionId]?.title ? sessions[sessionId].title : "Knowledge Retrieval"}
              </h2>
            </div>
          </div>

          {messages.length === 0 && !isTyping && (
            <div className="flex justify-center items-center h-[60vh] opacity-50">
              <p className="font-nav text-sm tracking-widest text-[var(--gold-royal)]">
                Waiting for inquiry...
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <ChatMessageBubble 
              key={msg.id} 
              msg={msg} 
              sessionId={sessionId || ""} 
              topic={sessions[sessionId || ""]?.title || "Inquiry"} 
            />
          ))}

          <div ref={bottomRef} className="h-32" />
        </div>
      </div>

      {/* Search Bar Area (Pinned to Bottom) */}
      <div className="absolute bottom-6 left-0 right-0 z-50 pointer-events-none flex justify-center w-full px-4">
        <div className="w-full max-w-sm pointer-events-auto">
          <div className="bg-[var(--sidebar)] border border-[var(--gold-royal)]/20 p-1.5 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
            <SearchBar
              compact
              autoFocus
              onSearch={handleNewInquiry}
              onVoiceResult={handleNewInquiry}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex flex-col min-h-screen items-center justify-center">
          <p className="font-nav text-sm tracking-widest text-[var(--gold-royal)] animate-pulse">
            Loading Sacred Space...
          </p>
        </div>
      }
    >
      <ChatUI />
    </Suspense>
  );
}

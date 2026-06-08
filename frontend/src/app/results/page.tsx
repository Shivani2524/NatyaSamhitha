"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft, User, ThumbsUp, ThumbsDown, Edit2, Check, X } from "lucide-react";
import Link from "next/link";
import { SearchBar } from "@/components/search/SearchBar";
import { HistorySuggestions } from "@/components/search/HistorySuggestions";
import { ConsolidatedSlokaBox } from "@/components/results/ConsolidatedSlokaBox";
import { ScriptToggle } from "@/components/script-toggle";

import { BookmarkButton } from "@/components/results/BookmarkButton";
import { useChat } from "@/hooks/use-chat";
import { useAppStore } from "@/lib/store";
import { submitFeedback } from "@/lib/api";
import { getUserId } from "@/lib/user-id";
import { parseAIResponse } from "@/lib/parseResult";
import DOMPurify from "dompurify";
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
    <div className="mt-3 flex items-center gap-3">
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

const VALID_HASTAS_INDICES = [
  0, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28
];

// Pad to an even length (28 items) by repeating the first item at the end.
// This ensures that the alternate skipping pattern (idx % 2 === 0) remains mathematically 
// synchronized and loops seamlessly across the infinite scroll seam.
const ALL_HASTAS = [...VALID_HASTAS_INDICES, VALID_HASTAS_INDICES[0]].map(
  idx => `/hastas/real_hasta_${idx}.png`
);

function HastaBorderStrip({ 
  allImages, 
  className = "",
  direction = "down"
}: { 
  allImages: string[], 
  className?: string,
  direction?: "down" | "up"
}) {
  return (
    <div
      className={`w-16 md:w-20 relative overflow-hidden shrink-0 self-stretch ${className}`}
    >
      <style>{`
        @keyframes scrollMudraStripDown {
          0% {
            transform: translateY(-50%);
          }
          100% {
            transform: translateY(0%);
          }
        }
        @keyframes scrollMudraStripUp {
          0% {
            transform: translateY(0%);
          }
          100% {
            transform: translateY(-50%);
          }
        }
        @keyframes lineMovingDown {
          0% {
            background-position: 0 -150px;
          }
          100% {
            background-position: 0 150px;
          }
        }
        @keyframes lineMovingUp {
          0% {
            background-position: 0 150px;
          }
          100% {
            background-position: 0 -150px;
          }
        }
        .animate-mudra-scroll-down {
          animation: scrollMudraStripDown 25s linear infinite;
        }
        .animate-mudra-scroll-up {
          animation: scrollMudraStripUp 25s linear infinite;
        }
        .animate-mudra-scroll-down:hover,
        .animate-mudra-scroll-up:hover {
          animation-play-state: paused;
        }
        .mudra-continuous-line {
          position: absolute;
          top: 0;
          bottom: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 1.5px;
          background: linear-gradient(to bottom, 
            rgba(218, 165, 32, 0.15) 0%, 
            rgba(218, 165, 32, 0.2) 30%, 
            #ffd080 46%, 
            #ffffff 50%, 
            #ffd080 54%, 
            rgba(218, 165, 32, 0.2) 70%, 
            rgba(218, 165, 32, 0.15) 100%
          );
          background-size: 100% 300px;
          opacity: 0.85;
          z-index: 0;
        }
        .line-move-down {
          animation: lineMovingDown 2.2s linear infinite;
        }
        .line-move-up {
          animation: lineMovingUp 2.2s linear infinite;
        }
      `}</style>

      {/* Absolutely positioned container so it doesn't affect page height */}
      <div className="absolute inset-0 z-10 overflow-hidden">
        <div className={`flex flex-col items-center ${direction === "down" ? "animate-mudra-scroll-down" : "animate-mudra-scroll-up"}`}>
          {/* Copy 1 */}
          <div className="flex flex-col items-center gap-12 py-6 w-full shrink-0 relative">
            <div className={`mudra-continuous-line ${direction === "down" ? "line-move-down" : "line-move-up"}`} />
            {allImages.map((img, idx) => (
              <div key={`copy1-${idx}`} className="flex flex-col items-center w-full relative shrink-0 z-10">
                <div className="relative cursor-default group/hasta p-2.5 rounded-full bg-[var(--background)] transition-transform duration-300 hover:scale-110">
                  {/* Clean, borderless floating outline frame */}
                  <div className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center transition-all duration-300 ease-out group-hover/hasta:scale-125 group-hover/hasta:filter group-hover/hasta:drop-shadow-[0_0_8px_rgba(255,208,128,0.85)]">
                    <img
                      src={img}
                      alt={`Hasta ${idx}`}
                      className="w-full h-full object-contain mix-blend-normal dark:mix-blend-screen opacity-85 transition-opacity duration-300 group-hover/hasta:opacity-100"
                      draggable={false}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Copy 2 (identical to copy 1 for seamless scroll looping) */}
          <div className="flex flex-col items-center gap-12 py-6 w-full shrink-0 relative">
            <div className={`mudra-continuous-line ${direction === "down" ? "line-move-down" : "line-move-up"}`} />
            {allImages.map((img, idx) => (
              <div key={`copy2-${idx}`} className="flex flex-col items-center w-full relative shrink-0 z-10">
                <div className="relative cursor-default group/hasta p-2.5 rounded-full bg-[var(--background)] transition-transform duration-300 hover:scale-110">
                  {/* Clean, borderless floating outline frame */}
                  <div className="w-10 h-10 md:w-12 md:h-12 flex items-center justify-center transition-all duration-300 ease-out group-hover/hasta:scale-125 group-hover/hasta:filter group-hover/hasta:drop-shadow-[0_0_8px_rgba(255,208,128,0.85)]">
                    <img
                      src={img}
                      alt={`Hasta ${idx}`}
                      className="w-full h-full object-contain mix-blend-normal dark:mix-blend-screen opacity-85 transition-opacity duration-300 group-hover/hasta:opacity-100"
                      draggable={false}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}



/**
 * Returns true if the AI explanation is an off-topic rejection / refusal.
 * In these cases the backend still sends slokas (from RAG retrieval),
 * so we must suppress the ConsolidatedSlokaBox ourselves.
 */
function isOffTopicResponse(content: string): boolean {
  if (!content) return false;
  const lower = content.toLowerCase();
  return (
    lower.includes("i can only answer questions about") ||
    lower.includes("i'm only able to answer") ||
    lower.includes("i am only able to answer") ||
    lower.includes("outside the scope of") ||
    lower.includes("not within my area") ||
    lower.includes("natya shastra and classical indian") ||
    lower.includes("explore topics like rasa") ||
    lower.includes("please ask about natya")
  );
}

function ChatMessageBubble({ 
  msg, 
  sessionId, 
  topic,
  onEditMessage
}: { 
  msg: ChatMessage; 
  sessionId: string; 
  topic: string;
  onEditMessage: (messageId: string, newQuery: string) => Promise<void>;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState(msg.content);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editedText.trim() || editedText.trim() === msg.content) {
      setIsEditing(false);
      return;
    }
    await onEditMessage(msg.id, editedText.trim());
    setIsEditing(false);
  };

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
            relative group/userBubble
          "
        >
          {isEditing ? (
            <form onSubmit={handleEditSubmit} className="flex flex-col gap-2 min-w-[200px] sm:min-w-[300px]">
              <textarea
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                className="w-full bg-black/35 border border-[var(--gold-royal)]/40 rounded-xl p-2.5 text-sm text-[var(--gold-bright)] focus:outline-none focus:border-[var(--gold-bright)]/70 resize-none font-body"
                rows={2}
                autoFocus
              />
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="p-1.5 rounded-lg hover:bg-red-500/10 text-red-400/80 hover:text-red-400 transition-colors"
                  aria-label="Cancel"
                >
                  <X size={15} />
                </button>
                <button
                  type="submit"
                  className="p-1.5 rounded-lg bg-[var(--gold-bright)] hover:bg-[var(--gold-royal)] text-[var(--maroon-black)] font-bold transition-colors flex items-center justify-center"
                  aria-label="Save"
                >
                  <Check size={15} />
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-start gap-4 pr-6">
              <p className="leading-relaxed whitespace-pre-wrap">{msg.content}</p>
              
              <button
                onClick={() => {
                  setIsEditing(true);
                  setEditedText(msg.content);
                }}
                className="
                  absolute top-2 right-2
                  opacity-0 group-hover/userBubble:opacity-100
                  md:opacity-0 md:group-hover/userBubble:opacity-75
                  hover:!opacity-100 transition-opacity duration-200
                  p-1 rounded-md hover:bg-black/25 text-[var(--gold-royal)]/80 hover:text-[var(--gold-bright)]
                "
                aria-label="Edit query"
              >
                <Edit2 size={13} />
              </button>
            </div>
          )}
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
      <div className="relative w-full max-w-4xl group flex flex-col gap-6">
        {/* Sloka box on top — returns null automatically when no valid slokas */}
        {msg.slokas && msg.slokas.length > 0 && !isOffTopicResponse(msg.content) && (
          <ConsolidatedSlokaBox slokas={msg.slokas} />
        )}

        <div
          className="
            w-full flex flex-col
            rounded-2xl overflow-visible
            bg-[var(--card)]
            border border-[var(--gold-royal)]/20
            shadow-[0_20px_50px_-10px_rgba(0,0,0,0.25)]
            px-6 py-6 sm:px-8 sm:py-8
            relative z-20
          "
        >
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
            dangerouslySetInnerHTML={{
              __html: DOMPurify.sanitize(parseAIResponse(msg.content), {
                ALLOWED_TAGS: [
                  "strong", "em", "p", "ul", "li", "div", "span",
                  "table", "thead", "tbody", "tr", "th", "td", "br", "img",
                ],
                ALLOWED_ATTR: [
                  "class", "lang", "aria-label", "role", "tabindex",
                  "data-topic", "style", "src", "alt",
                ],
              }),
            }}
          />
          {msg.isLoading && (
            <motion.span
              animate={{ opacity: [0, 1, 0] }}
              transition={{ repeat: Infinity, duration: 1.5 }}
              className="inline-block mt-2 w-2 h-5 bg-[var(--gold-bright)] align-middle rounded-sm"
            />
          )}

          {/* Feedback at the bottom-left */}
          {!msg.isLoading && msg.queryId && (
            <ThumbsFeedback
              queryId={msg.queryId}
              onSubmit={(qid, fb) => submitFeedback(qid, fb, getUserId())}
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

  const { messages, sendMessage, editMessage, isTyping } = useChat();
  const { setActiveSessionId, sessions, sidebarOpen } = useAppStore();
  const hasSentInitialRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [inputText, setInputText] = useState("");


  useEffect(() => {
    if (!sessionId) {
      const newSessionId = Date.now().toString();
      const queryParams = new URLSearchParams();
      queryParams.set("sessionId", newSessionId);
      if (initialQuery) {
        queryParams.set("q", initialQuery);
      }
      router.replace(`/results?${queryParams.toString()}`, { scroll: false });
      return;
    }

    const safeSessionId = sessionId;

    // Always set the active session first
    setActiveSessionId(safeSessionId);

    // If there's an initial query and we haven't sent it yet, send it now
    if (initialQuery && !hasSentInitialRef.current) {
      hasSentInitialRef.current = true; // Set early to prevent any double-send

      // Use a small timeout to ensure the store has processed setActiveSessionId
      // before sendMessage reads from it, while still passing overrideSessionId
      // as the primary session anchor (so it never relies on stale state).
      setTimeout(() => {
        let session = useAppStore.getState().sessions[safeSessionId];

        // Guard against Zustand persist rehydration race condition:
        // On first render the store may not have hydrated from localStorage yet,
        // so `session` can be undefined even though we just navigated here with a
        // valid sessionId. Create the session now if it's missing so the message
        // is always sent.
        if (!session) {
          useAppStore.getState().createNewSession(safeSessionId, initialQuery);
          session = useAppStore.getState().sessions[safeSessionId];
        }

        // Only send if the session has no messages yet (fresh query)
        if (session && session.messages.length === 0) {
          sendMessage(initialQuery, safeSessionId);
        }
      }, 50);

      // Clean up URL so refresh doesn't re-trigger this effect
      router.replace(`/results?sessionId=${safeSessionId}`, { scroll: false });
    }
  }, [sessionId, initialQuery, setActiveSessionId, sendMessage, router]);

  const handleNewInquiry = (query: string) => {
    if (query.trim() && sessionId && !isTyping) {
      // Ensure session exists before sending
      const state = useAppStore.getState();
      if (!state.sessions[sessionId]) {
        state.createNewSession(sessionId, query, state.userSettings.email);
      }
      state.addRecentSearch(query);
      sendMessage(query, sessionId);
      setInputText("");
    }
  };

  const handleSuggestionSelect = (query: string) => {
    handleNewInquiry(query);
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

  // Dynamic tooltip alignment to keep tooltips inside the result card
  const handleTooltipHover = (e: React.SyntheticEvent) => {
    const target = e.target as HTMLElement;
    const tooltip = target.closest(".term-tooltip") as HTMLElement;
    if (!tooltip) return;

    const content = tooltip.querySelector(".tooltip-content") as HTMLElement;
    if (!content) return;

    const tooltipRect = tooltip.getBoundingClientRect();
    const card = tooltip.closest(".rounded-2xl") as HTMLElement;
    if (!card) return;
    const cardRect = card.getBoundingClientRect();

    const halfWidth = 125; // max-width of tooltip is 250px
    const termCenter = tooltipRect.left + tooltipRect.width / 2;

    const leftDist = termCenter - cardRect.left;
    const rightDist = cardRect.right - termCenter;

    if (leftDist < halfWidth + 16) {
      // Near left boundary
      const shift = (halfWidth + 16) - leftDist;
      content.style.left = `calc(50% + ${shift}px)`;
      content.style.setProperty("--arrow-left", `calc(50% - ${shift}px)`);
    } else if (rightDist < halfWidth + 16) {
      // Near right boundary
      const shift = (halfWidth + 16) - rightDist;
      content.style.left = `calc(50% - ${shift}px)`;
      content.style.setProperty("--arrow-left", `calc(50% + ${shift}px)`);
    } else {
      // Perfectly centered
      content.style.left = "50%";
      content.style.setProperty("--arrow-left", "50%");
    }
  };

  // Auto-scroll to bottom only when a NEW message is added (user or assistant),
  // not when the stream finishes typing. This prevents jerking the user away
  // from where they're reading mid-response.
  const prevMsgCountRef = useRef(0);
  useEffect(() => {
    if (messages.length > prevMsgCountRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length]);

  // Viewport scroll stabilizer for mobile WebViews (like Android).
  // Recalculating container layout boundaries (unmounting streaming cursor,
  // rendering action buttons) triggers browser's scroll anchoring and yanks 
  // the user to the bottom of the page. This locks the scrollTop value for a short 
  // duration (150ms) to ensure layout settling without disturbing manual scrolling.
  const prevIsTypingRef = useRef(isTyping);
  useEffect(() => {
    if (prevIsTypingRef.current && !isTyping && scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const targetScrollTop = container.scrollTop;

      let frameId: number;
      const startTime = performance.now();
      const lockScroll = () => {
        if (container.scrollTop !== targetScrollTop) {
          container.scrollTop = targetScrollTop;
        }
        if (performance.now() - startTime < 150) {
          frameId = requestAnimationFrame(lockScroll);
        }
      };

      frameId = requestAnimationFrame(lockScroll);
      return () => cancelAnimationFrame(frameId);
    }
    prevIsTypingRef.current = isTyping;
  }, [isTyping]);


  const leftImages = ALL_HASTAS;
  const rightImages = [...ALL_HASTAS].reverse();

  return (
    <div className="relative flex-1 flex h-full overflow-hidden bg-[var(--background)] justify-center">

      <div className="relative w-full max-w-6xl h-full flex overflow-hidden">
        {/* Left Hasta Border Strip (continuous outside results) */}
        <HastaBorderStrip 
          allImages={leftImages} 
          direction="down" 
          className="hidden md:flex bg-transparent" 
        />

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

      {/* Main Center Area */}
      <div className="relative flex-1 flex flex-col h-full overflow-hidden">
        {/* Chat Messages Area (Scrollable) */}
        <div 
          ref={scrollContainerRef}
          className="relative z-10 flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 pt-8 pb-4 scrollbar-hide"
          style={{ overflowAnchor: "none" }}
          onClick={handleContentClick}
          onMouseOver={handleTooltipHover}
          onFocusCapture={handleTooltipHover}
        >

          <div className="max-w-5xl mx-auto w-full">
          {/* Header with Back Button */}
          <div className={`flex items-center gap-4 mb-10 transition-all duration-300 ${!sidebarOpen ? "pl-14 sm:pl-10 lg:pl-0" : ""}`}>
            <button
              onClick={() => router.push("/")}
              className="
                flex items-center justify-center w-10 h-10 rounded-xl
                bg-black/20 border border-[var(--gold-royal)]/20
                text-[var(--gold-royal)] hover:text-[var(--gold-bright)]
                hover:bg-black/40 hover:border-[var(--gold-bright)]/40
                transition-all duration-300 group shadow-lg
              "
              title="Back"
              aria-label="Back"
            >
              <ArrowLeft className="w-4.5 h-4.5 transition-transform group-hover:-translate-x-1" />
            </button>
            
            <div className="flex flex-col">
              <span className="font-nav text-[0.6rem] tracking-[0.3em] uppercase text-[var(--gold-royal)]/50 font-bold mb-1">
                Current Inquiry
              </span>
              <h2 className="font-nav text-lg tracking-widest uppercase text-[var(--gold-bright)] font-bold line-clamp-1">
                {sessionId && sessions[sessionId || ""]?.title ? sessions[sessionId || ""].title : "Knowledge Retrieval"}
              </h2>
            </div>
          </div>

          {messages.length === 0 && !isTyping && (
            <div className="flex flex-col justify-center items-center h-[60vh] gap-6">
              <HistorySuggestions
                onSelect={handleSuggestionSelect}
                filterText={inputText}
              />
              {inputText.trim() === "" && (
                <p className="font-nav text-xs tracking-widest text-[var(--gold-royal)]/40 mt-4">
                  Ask a question or pick from your history
                </p>
              )}
            </div>
          )}

          {messages.map((msg) => (
            <ChatMessageBubble 
              key={msg.id} 
              msg={msg} 
              sessionId={sessionId || ""} 
              topic={sessions[sessionId || ""]?.title || "Inquiry"} 
              onEditMessage={editMessage}
            />
          ))}

          <div ref={bottomRef} className="h-32" />
        </div>
      </div>

      {/* Search Bar Area (Pinned to Bottom of center panel) */}
      <div className="absolute bottom-6 left-0 right-0 z-50 pointer-events-none flex justify-center w-full px-4">
        <div className="w-full max-w-sm pointer-events-auto">
          <div className="bg-[var(--background)]/90 backdrop-blur-md border border-[var(--gold-royal)]/20 p-1.5 rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.25)]">
            <SearchBar
              compact
              autoFocus
              onSearch={handleNewInquiry}
              onVoiceResult={handleNewInquiry}
              onInputChange={setInputText}
            />
          </div>
        </div>
      </div>
      </div>

      {/* Right Hasta Border Strip (continuous outside results) */}
      <HastaBorderStrip 
        allImages={rightImages} 
        direction="up" 
        className="hidden md:flex bg-transparent" 
      />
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

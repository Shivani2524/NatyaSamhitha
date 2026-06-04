"use client";

import { useMemo, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Clock, Compass } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { staggerContainer, chipReveal } from "@/lib/animations";

/**
 * Pool of curated Natya Shastra questions.
 * A random subset is shown as "Relevant Questions" each session.
 */
const QUESTION_POOL = [
  "What are the nine rasas in Natya Shastra?",
  "Explain the concept of Abhinaya",
  "What is the significance of Tandava?",
  "Describe the Asamyuta Hastas",
  "What are the different types of Nayikas?",
  "How is Angika Abhinaya classified?",
  "What is the role of Sutradhara in Natya?",
  "Explain Rasa theory by Bharata Muni",
  "What are the Samyuta Hastas?",
  "Describe the concept of Bhava in dance",
  "What is Lasya in Indian classical dance?",
  "Explain the Dashavataras in dance form",
  "What are the Charis in Natya Shastra?",
  "Describe the Mandala system of footwork",
  "What is Aharya Abhinaya?",
  "Explain the relationship between Raga and Rasa",
  "What are the Sthanas (standing postures)?",
  "How does Natya Shastra classify emotions?",
  "What is the significance of Pushpanjali?",
  "Describe the concept of Sringara Rasa",
  "What are the Karanas described by Bharata?",
  "Explain the role of Tala in Natya Shastra",
  "What is Vachika Abhinaya?",
  "Describe the Nritta, Nritya, and Natya distinction",
  "What are the Ashtanayikas?",
  "Explain the Prayoga of Rasa in performance",
  "What is Sattvika Abhinaya?",
  "How many chapters does Natya Shastra contain?",
  "Describe the Purvaranga rituals",
  "What is the significance of Nataraja?",
  "What are the four types of Abhinaya?",
  "Explain the origin of Natya according to legend",
  "How does the Natya Shastra describe the playhouse (Prekshagrha)?",
  "What are the different types of stages described by Bharata?",
  "Explain the concept of Lokadharmi and Natyadharmi",
  "What are the Uparupakas in Indian drama?",
  "What is the significance of the Rangapitha?",
  "Explain the term Sahrdaya in aesthetic appreciation",
  "What are the Vibhavas, Anubhavas, and Vyabhichari Bhavas?",
  "Describe the role of the Vidushaka in Sanskrit plays",
  "What is the concept of Angahara?",
  "Explain the significance of Kaku (vocal intonation)",
  "How does Bharata classify musical instruments (Atodya)?",
  "What is the distinction between Sushira and Ghana vadya?",
  "What are the Shiras bhedas (head movements)?",
  "Describe the Griva bhedas (neck movements)",
  "Describe the Drishti bhedas (eye movements)",
  "What is the concept of Sadharanikarana in aesthetic theory?",
  "Explain the classification of heroines based on status",
  "Who is a Dhirodatta hero according to Natya Shastra?",
  "What are the four Vrittis (modes of dramatic production)?",
  "Explain the significance of the Bharata Vakya",
  "What is the difference between Ranga-seersha and Ranga-pitha?",
  "Describe the function of the Jarjara banner in dramatic rituals",
  "What are the Pravrittis (regional styles) mentioned in the text?",
  "Describe the different types of postures (Charis) for combat scenes",
  "What is the role of the Nandi verse in the prologue?",
];

interface HistorySuggestionsProps {
  onSelect: (query: string) => void;
  filterText?: string;
}

/**
 * Fisher-Yates shuffle — returns a new shuffled array.
 */
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * HistorySuggestions — Two-section suggestion panel:
 * 1. "Previous Searches" — up to 5 recent searches from history
 * 2. "Relevant Questions" — random curated questions that rotate per session
 */
export function HistorySuggestions({ onSelect, filterText = "" }: HistorySuggestionsProps) {
  const recentSearches = useAppStore((s) => s.recentSearches);

  // Defer random shuffle to client-side only to avoid SSR hydration mismatch
  // (Math.random produces different results on server vs client)
  const [relevantQuestions, setRelevantQuestions] = useState<string[]>([]);

  useEffect(() => {
    const recentLower = new Set(
      useAppStore.getState().recentSearches.map((r) => r.query.trim().toLowerCase())
    );
    const pool = QUESTION_POOL.filter((q) => !recentLower.has(q.toLowerCase()));
    setRelevantQuestions(shuffle(pool).slice(0, 5));
  }, []); // Runs once on mount — new shuffle each navigation

  // Recent searches (max 5)
  const recentItems = useMemo(
    () => recentSearches.slice(0, 5).map((r) => r.query),
    [recentSearches]
  );

  // Filter by current input text
  const filterLower = filterText.trim().toLowerCase();
  const filteredRecent = filterLower
    ? recentItems.filter((q) => q.toLowerCase().includes(filterLower))
    : recentItems;
  const filteredRelevant = filterLower
    ? relevantQuestions.filter((q) => q.toLowerCase().includes(filterLower))
    : relevantQuestions;

  const hasAny = filteredRecent.length > 0 || filteredRelevant.length > 0;

  if (!hasAny) return null;

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="flex flex-col items-center gap-8 w-full max-w-2xl mx-auto"
    >
      {/* ── Section 1: Previous Searches ── */}
      {filteredRecent.length > 0 && (
        <div className="w-full flex flex-col items-center gap-3">
          <motion.div
            variants={chipReveal}
            className="flex items-center gap-2 text-[var(--gold-bright)]/60"
          >
            <Clock className="w-3 h-3" />
            <span className="text-[0.65rem] font-nav uppercase tracking-[0.3em] font-semibold">
              Previous Searches
            </span>
          </motion.div>

          <div className="flex flex-wrap justify-center gap-2">
            {filteredRecent.map((query) => (
              <motion.button
                key={`recent-${query}`}
                variants={chipReveal}
                type="button"
                onClick={() => onSelect(query)}
                className="
                  group flex items-center gap-2 px-4 py-2 rounded-full
                  bg-[var(--card)]/50 backdrop-blur-sm
                  border border-[var(--gold-royal)]/20
                  font-body text-xs sm:text-sm font-medium tracking-wide
                  text-[var(--gold-pale)]
                  transition-all duration-300
                  hover:bg-[var(--gold-royal)]/15 hover:text-[var(--gold-bright)]
                  hover:border-[var(--gold-bright)]/40 hover:scale-[1.03]
                  hover:shadow-[0_4px_16px_rgba(218,165,32,0.15)]
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-bright)]
                  active:scale-[0.97]
                  cursor-pointer
                "
              >
                <Clock className="w-3 h-3 opacity-40 group-hover:opacity-70 transition-opacity shrink-0" />
                <span className="line-clamp-1">{query}</span>
              </motion.button>
            ))}
          </div>
        </div>
      )}

      {/* ── Section 2: Relevant Questions ── */}
      {filteredRelevant.length > 0 && (
        <div className="w-full flex flex-col items-center gap-3">
          <motion.div
            variants={chipReveal}
            className="flex items-center gap-2 text-[var(--gold-bright)]/60"
          >
            <Compass className="w-3 h-3" />
            <span className="text-[0.65rem] font-nav uppercase tracking-[0.3em] font-semibold">
              Relevant Questions
            </span>
          </motion.div>

          <div className="flex flex-wrap justify-center gap-2">
            {filteredRelevant.map((query) => (
              <motion.button
                key={`relevant-${query}`}
                variants={chipReveal}
                type="button"
                onClick={() => onSelect(query)}
                className="
                  group flex items-center gap-2 px-4 py-2 rounded-full
                  bg-[var(--card)]/50 backdrop-blur-sm
                  border border-[var(--gold-royal)]/15
                  font-body text-xs sm:text-sm font-medium tracking-wide
                  text-[var(--gold-pale)]/80
                  transition-all duration-300
                  hover:bg-[var(--gold-royal)]/15 hover:text-[var(--gold-bright)]
                  hover:border-[var(--gold-bright)]/40 hover:scale-[1.03]
                  hover:shadow-[0_4px_16px_rgba(218,165,32,0.12)]
                  focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-bright)]
                  active:scale-[0.97]
                  cursor-pointer
                "
              >
                <Compass className="w-3 h-3 opacity-30 group-hover:opacity-60 transition-opacity shrink-0" />
                <span className="line-clamp-1">{query}</span>
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}

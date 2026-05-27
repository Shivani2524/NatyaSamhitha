"use client";

import { useState, useEffect } from "react";

interface TopicChipsProps {
  onSuggestionTap: (label: string) => void;
}

const QUESTION_POOL = [
  "What are the Navarasas?",
  "Tell me about Shringara Rasa",
  "How to perform Hasta Mudras?",
  "What is the Tandava dance?",
  "Explain Lasya in dance",
  "What is Angika Abhinaya?",
  "Explain Sattvik Abhinaya",
  "What are the Drishti Bhedas?",
  "Explain Charis & Mandala",
  "What are the Tala Systems?",
  "What is Natyadharmi?",
  "What is Lokadharmi?",
  "Who is Bharata Muni?",
  "What is the origin of Natya Shastra?",
  "Explain Vachika Abhinaya",
  "What are the 108 Karanas?",
  "Tell me about Aharya Abhinaya",
  "Significance of the Purvaranga?",
  "Role of the Sutradhara in drama?",
  "What are the four types of Abhinaya?",
  "What is Rasa Theory (Rasa Utpatti)?",
  "Explain Bhava and Vibhava",
  "Difference between Tandava and Lasya",
  "Tell me about the Nayika Bhedas",
  "Classical mudras for hand gestures?",
  "What is the role of Natya Veda?"
];

/**
 * Sacred topic suggestion chips.
 * Selects and displays exactly 5 dynamically randomized questions from the pool.
 * Arranges them in a balanced, static, staggered pyramidal layout (3 in Row 1, 2 in Row 2).
 * Shuffles dynamically on load, refresh, or page navigation.
 */
export function TopicChips({ onSuggestionTap }: TopicChipsProps) {
  const [row1, setRow1] = useState<string[]>([]);
  const [row2, setRow2] = useState<string[]>([]);

  useEffect(() => {
    // Fisher-Yates sort-shuffle on mount
    const shuffled = [...QUESTION_POOL].sort(() => Math.random() - 0.5);
    
    // Select exactly 5 unique randomized questions
    const selected = shuffled.slice(0, 5);
    
    // Split into dynamic staggered rows (3 in Row 1, 2 in Row 2)
    setRow1(selected.slice(0, 3));
    setRow2(selected.slice(3, 5));
  }, []);

  // Hydration-safe initial tracks (prevents Next.js layout shift)
  const activeRow1 = row1.length > 0 ? row1 : QUESTION_POOL.slice(0, 3);
  const activeRow2 = row2.length > 0 ? row2 : QUESTION_POOL.slice(3, 5);

  return (
    <div className="w-full max-w-5xl mx-auto px-4 mt-6 space-y-3.5 select-none animate-ink-reveal">
      {/* Row 1: 3 Questions Centered */}
      <div className="flex flex-wrap justify-center gap-3">
        {activeRow1.map((topic) => (
          <button
            key={`row1-${topic}`}
            type="button"
            onClick={() => onSuggestionTap(topic)}
            className="
              px-5 py-2.5 rounded-full
              bg-[var(--sidebar)]
              border border-[var(--gold-royal)]/40
              font-body text-xs sm:text-sm font-semibold tracking-wide
              text-[var(--gold-bright)]
              transition-all duration-300
              hover:bg-[var(--gold-royal)] hover:text-[var(--maroon-black)]
              hover:border-[var(--gold-bright)] hover:scale-105
              hover:shadow-[0_4px_16px_rgba(218,165,32,0.25)]
              focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-bright)]
              cursor-pointer
            "
          >
            {topic}
          </button>
        ))}
      </div>

      {/* Row 2: 2 Questions Centered */}
      <div className="flex flex-wrap justify-center gap-3">
        {activeRow2.map((topic) => (
          <button
            key={`row2-${topic}`}
            type="button"
            onClick={() => onSuggestionTap(topic)}
            className="
              px-5 py-2.5 rounded-full
              bg-[var(--sidebar)]
              border border-[var(--gold-royal)]/40
              font-body text-xs sm:text-sm font-semibold tracking-wide
              text-[var(--gold-bright)]
              transition-all duration-300
              hover:bg-[var(--gold-royal)] hover:text-[var(--maroon-black)]
              hover:border-[var(--gold-bright)] hover:scale-105
              hover:shadow-[0_4px_16px_rgba(218,165,32,0.25)]
              focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold-bright)]
              cursor-pointer
            "
          >
            {topic}
          </button>
        ))}
      </div>
    </div>
  );
}

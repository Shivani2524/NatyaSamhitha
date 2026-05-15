"use client";

import { motion } from "framer-motion";
import { MessageSquareQuote } from "lucide-react";

interface SuggestionChipsProps {
  onSuggestionTap: (label: string) => void;
}

const suggestions = [
  "How to express anger in dance?",
  "What is abhinaya?",
  "How is sorrow represented?",
  "Rules of stage design",
];

export function SuggestionChips({ onSuggestionTap }: SuggestionChipsProps) {
  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-lg">
      {suggestions.map((suggestion, index) => (
        <motion.button
          key={suggestion}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: index * 0.1 }}
          type="button"
          onClick={() => onSuggestionTap(suggestion)}
          className="
            w-full flex items-center justify-between
            px-[18px] py-[10px] rounded-[999px]
            bg-[rgba(60,8,8,0.35)] backdrop-blur-[2px]
            border border-[var(--gold-royal)]/20
            text-left text-[13px] text-[var(--gold-royal)] font-medium
            transition-all duration-300
            hover:bg-[rgba(80,10,10,0.5)] hover:border-[var(--gold-royal)]/40 hover:shadow-lg hover:shadow-black/20
            hover:-translate-y-0.5
            focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7A2A2A]
          "
        >
          <span>{suggestion}</span>
          <MessageSquareQuote className="w-4 h-4 text-[#B8860B]/40" />
        </motion.button>
      ))}
    </div>
  );
}

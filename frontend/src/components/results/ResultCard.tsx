"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronDown, BookOpen } from "lucide-react";
import type { Sloka } from "@/types";
import { useAppStore } from "@/lib/store";
import { GhungrooSeparator } from "@/components/ornaments/GhungrooSeparator";
import { RangoliBorder } from "@/components/ornaments/RangoliBorder";
import { cardRevealEnhanced, inkReveal } from "@/lib/animations";

interface ResultCardProps {
  sloka: Sloka;
  index: number;
}

/**
 * Sacred Manuscript Result Card — v2.0
 *
 * Features:
 * - Spun Gold gradient border (light catches top-left)
 * - Diya radial glow on hover (warm gold halo)
 * - Ink Reveal text animations (blur → sharp)
 * - Parchment manuscript texture with rangoli corners
 */
const renderExplanation = (text: string) => {
  if (!text) return null;
  
  // Split by double newlines to separate paragraphs/sections
  const paragraphs = text.split("\n\n");
  const elements = [];
  
  for (let i = 0; i < paragraphs.length; i++) {
    const para = paragraphs[i].trim();
    if (!para) continue;
    
    // Check if paragraph contains Devanagari characters
    const hasDevanagari = /[\u0900-\u097F]/.test(para);
    
    if (hasDevanagari) {
      const lines = para.split("\n").map(l => l.trim()).filter(Boolean);
      const devanagariLines: string[] = [];
      const iastLines: string[] = [];
      
      for (const line of lines) {
        // Strip any "IAST:" or "IAST :" prefix
        const stripped = line.replace(/^IAST\s*:\s*/i, "");
        if (/[\u0900-\u097F]/.test(stripped)) {
          devanagariLines.push(stripped.replace(/^[^\u0900-\u097F]+/, "").trim());
        } else if (stripped.length > 0) {
          iastLines.push(stripped);
        }
      }
      
      const shlokaText = devanagariLines.join("\n");
      const iastText = iastLines.join("\n");
      
      elements.push(
        <div key={`shloka-${i}`}>
          <div 
            className="p-3 rounded-md my-3 border border-yellow-600/30"
            style={{ backgroundColor: "var(--shloka-box-bg)", color: "var(--shloka-box-text)" }}
          >
            {/* Line 1: Sanskrit */}
            <p className="font-sanskrit text-xl text-center whitespace-pre-line font-bold">
              {shlokaText}
            </p>
            {/* Line 2: IAST (smaller, italic) */}
            {iastText && (
              <p className="text-sm italic mt-2 leading-relaxed font-body text-center opacity-90">
                {iastText}
              </p>
            )}
          </div>
        </div>
      );
    } else {
      // Normal paragraph (English explanation)
      const isHeader = para.startsWith("**") || para.startsWith("#") || para === "SHLOKA REFERENCE";
      
      elements.push(
        <div key={`para-${i}`} className="mb-3">
          <p className={`
            ${isHeader ? "font-nav text-[0.9rem] tracking-[0.14em] text-[var(--gold-bright)] mt-5 mb-2 uppercase" : "text-base leading-relaxed font-body"}
            whitespace-pre-line
          `}>
            {para.replace(/\*\*/g, "").replace(/#/g, "").trim()}
          </p>
        </div>
      );
    }
  }
  
  return elements;
};

export function ResultCard({ sloka, index }: ResultCardProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { scriptMode } = useAppStore();

  // Determine which text to show based on script mode
  const primaryText =
    scriptMode === "devanagari"
      ? sloka.sanskrit || sloka.shloka_iast   // Prefer Sanskrit, fallback to IAST
      : sloka.shloka_iast || sloka.sanskrit;  // Prefer IAST, fallback to Sanskrit

  const isDevanagari =
    scriptMode === "devanagari" && !!sloka.sanskrit;

  return (
    <motion.article
      variants={cardRevealEnhanced}
      initial="hidden"
      animate="visible"
      transition={{ delay: index * 0.12 }}
      className="
        relative rounded-2xl overflow-hidden
        manuscript-page
        spun-gold-border diya-glow
        shadow-xl
        transition-all duration-500
        hover:-translate-y-1.5
        hover:shadow-[0_12px_48px_var(--shadow-warm),0_0_0_1px_rgba(200,146,42,0.25)]
      "
    >
      {/* Rangoli corner ornaments */}
      <RangoliBorder />

      <div className="relative p-5 sm:p-6 md:p-7 lg:p-8">
        {/* Chapter / Category header */}
        {(sloka.chapter || sloka.category) && (
          <motion.div
            variants={inkReveal}
            initial="hidden"
            animate="visible"
            transition={{ delay: index * 0.12 + 0.1 }}
            className="flex items-center justify-between mb-5"
          >
            <span className="font-nav text-[0.9rem] tracking-[0.14em] text-[var(--gold-royal)]/70 uppercase">
              {sloka.chapter && `Adhyaya · ${sloka.chapter}`}
            </span>
            {sloka.category && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/20 border border-[#5A0606] text-[0.85rem] font-nav tracking-[0.1em] text-[var(--gold-bright)] uppercase">
                <BookOpen className="w-3 h-3 text-[var(--gold-bright)]/50" />
                {sloka.category}
              </span>
            )}
          </motion.div>
        )}

        {/* Ghungroo divider */}
        <GhungrooSeparator animate={false} className="mb-5" />

        {/* Sacred Shloka text — dynamically switches between Sanskrit / IAST */}
        {primaryText && (
          <motion.div
            variants={inkReveal}
            initial="hidden"
            animate="visible"
            transition={{ delay: index * 0.12 + 0.2 }}
            className="sacred-content mb-6 p-5 sm:p-6 rounded-xl border border-[#5A0606] relative overflow-hidden"
            style={{ backgroundColor: "#F0DFC0" }}
          >
            {/* Subtle light effect inside the sloka box */}
            <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
            
            <p
              className={`
                ${isDevanagari ? "font-sanskrit text-2xl sm:text-3xl leading-[2.2]" : "font-body text-lg sm:text-xl leading-[1.9] italic"}
                font-medium
                whitespace-pre-line tracking-wide relative z-10
              `}
              lang={isDevanagari ? "sa" : "sa-Latn"}
              style={{
                color: "#3B0505",
                textShadow: "none",
              }}
            >
              {primaryText}
            </p>
            {scriptMode === "devanagari" && (sloka.shloka_iast || sloka.transliteration) && (
              <p className="text-sm text-[#3B0505]/80 italic mt-4 leading-relaxed font-body whitespace-pre-line relative z-10">
                {(sloka.shloka_iast || sloka.transliteration || "").replace(/^IAST:\s*/i, "").replace(
                  / (Chapter|Adhyaya)/g,
                  "\n\n$1"
                )}
              </p>
            )}
          </motion.div>
        )}

        {/* Translation */}
        {sloka.translation && (
          <motion.p
            variants={inkReveal}
            initial="hidden"
            animate="visible"
            transition={{ delay: index * 0.12 + 0.35 }}
            className="text-lg text-[var(--text-cream)] leading-[1.8] mb-5 font-body"
          >
            {sloka.translation}
          </motion.p>
        )}

        {/* Application */}
        {sloka.application && (
          <motion.div
            variants={inkReveal}
            initial="hidden"
            animate="visible"
            transition={{ delay: index * 0.12 + 0.4 }}
            className="flex items-start gap-3 mb-5 p-4 rounded-xl border border-[#5A0606]"
          >
            <span className="font-nav text-[0.8rem] tracking-[0.18em] text-[var(--gold-bright)] mt-0.5 flex-shrink-0 uppercase">
              PRACTICE
            </span>
            <p className="text-base text-[var(--text-cream)]/90 leading-relaxed font-body">
              {sloka.application}
            </p>
          </motion.div>
        )}

        {/* Expand toggle */}
        {sloka.explanation && (
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="
              flex items-center gap-2
              text-sm font-body font-semibold
              text-[var(--gold-royal)] hover:text-[var(--gold-bright)]
              transition-colors duration-300
              cursor-pointer
              focus:outline-none focus-visible:underline
              group
            "
            aria-expanded={isExpanded}
            aria-controls={`explanation-${sloka.id}`}
          >
            <span>{isExpanded ? "Hide details" : "Read explanation & context"}</span>
            <motion.span
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: 0.3, ease: "easeInOut" }}
            >
              <ChevronDown className="w-4 h-4 transition-transform group-hover:translate-y-0.5" />
            </motion.span>
          </button>
        )}

        {/* Expandable explanation */}
        <AnimatePresence initial={false}>
          {isExpanded && sloka.explanation && (
            <motion.div
              id={`explanation-${sloka.id}`}
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <div className="pt-5 mt-5">
                <GhungrooSeparator animate={false} className="mb-5" />
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: 0.15 }}
                  className="text-sm text-[var(--text-cream)]/90 leading-[1.85] font-body"
                >
                  {renderExplanation(sloka.explanation)}
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.article>
  );
}

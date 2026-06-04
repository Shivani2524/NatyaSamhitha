"use client";

import { useAppStore } from "@/lib/store";
import { motion } from "framer-motion";
import { GhungrooSeparator } from "@/components/ornaments/GhungrooSeparator";
import { RangoliBorder } from "@/components/ornaments/RangoliBorder";
import { cardRevealEnhanced } from "@/lib/animations";
import { BookOpen, AlertCircle } from "lucide-react";
import type { Sloka } from "@/types";
import { devanagariToIast, isMismatchedIast, formatShlokaText } from "@/lib/transliterate";

interface ConsolidatedSlokaBoxProps {
  slokas: Sloka[];
}

function isAcademicCommentary(text: string): boolean {
  if (!text) return false;
  const lowercase = text.toLowerCase();
  
  const indicators = [
    "reads differently",
    "reads as",
    "not clear",
    "explains these",
    "explains this",
    "explains as follows",
    "connected with this word",
    "variant reading",
    "manuscript",
    "footnote",
    "ed. p.",
    "see oka",
    "jivananda",
    "sivarama",
    "tripathi",
    "subandhu",
    "vāsavadattā",
  ];
  
  let matchCount = 0;
  for (const indicator of indicators) {
    if (lowercase.includes(indicator)) {
      matchCount++;
    }
  }
  
  if (/\([^)]*\b(?:ed|p|pp)\b[^)]*\)/i.test(lowercase)) {
    matchCount++;
  }
  
  return matchCount >= 1;
}

function cleanTranslation(text: string): string {
  if (!text) return "";
  
  let cleaned = text;

  // 1. Remove academic annotations and footnotes
  // Remove superscripts
  cleaned = cleaned.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, "");

  // Remove patterns like "K reads 88b differently." or "K reads differently..."
  cleaned = cleaned.replace(/[A-Z]\s+reads\s+\w+\s+differently\.?/gi, "");
  cleaned = cleaned.replace(/[A-Z]\s+reads\s+differently\.?/gi, "");

  // Remove patterns like "Cf. Lévi, p.61."
  cleaned = cleaned.replace(/Cf\.\s+[A-Za-z]+,\s+p\.\d+\.?/g, "");
  // General "Cf. [Text]"
  cleaned = cleaned.replace(/Cf\.\s+[A-Z][a-z]+[a-zA-Z\s,.\d]+/g, "");

  // Remove manuscript variations like "savitarkam, C. (savikalpam, K.)"
  cleaned = cleaned.replace(/[a-z]+,\s+[A-Z]\.\s*\([^)]*\)\.?/gi, "");
  cleaned = cleaned.replace(/[a-z]+,\s+[A-Z]\s*\([^)]*\)\.?/gi, "");
  cleaned = cleaned.replace(/[a-z]+\s+[A-Z]\s*\([^)]*\)\.?/gi, "");

  // Remove coordinate ranges/verse references like "88-90 (C.84-85; KXXV.93-94)." or "90-91 (C.86, K.XXV.95)."
  cleaned = cleaned.replace(/\d+-\d+\s*\([^)]*\)\.?/g, "");
  cleaned = cleaned.replace(/\d+-\d+\.?/g, "");

  // Remove empty parentheses left over
  cleaned = cleaned.replace(/\(\s*\)/g, "");

  // 2. Remove specific academic commentary prefixes
  cleaned = cleaned.replace(/But all this does not seem to fit in well with the examples of the \w+ available in extant dramas\.?/gi, "");

  // 3. Clean up formatting: multiple spaces, dots, dangling punctuation
  cleaned = cleaned.replace(/\s+/g, " ");
  cleaned = cleaned.trim();

  // If the result is empty or too short, return the original text but stripped of footnote symbols
  if (cleaned.length < 10) {
    return text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, "").trim();
  }

  return cleaned;
}

export function ConsolidatedSlokaBox({ slokas }: ConsolidatedSlokaBoxProps) {
  const { scriptMode } = useAppStore();

  // Filter only the unique slokas that have at least Devanagari or IAST text
  const validSlokas = slokas.filter(
    (s) =>
      (s.sanskrit && s.sanskrit.trim().length > 0) ||
      (s.shloka_iast && s.shloka_iast.trim().length > 0)
  );

  const hasSlokas = validSlokas.length > 0;

  return (
    <motion.article
      variants={cardRevealEnhanced}
      initial="hidden"
      animate="visible"
      className="
        relative rounded-2xl overflow-hidden
        manuscript-page
        spun-gold-border diya-glow
        shadow-xl
        transition-all duration-500
        w-full mb-8
      "
    >
      {/* Corner Ornaments */}
      <RangoliBorder />

      <div className="relative p-6 sm:p-8 md:p-10">
        {!hasSlokas ? (
          /* "No sloka available" state */
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="w-14 h-14 rounded-full bg-black/30 border border-[var(--gold-royal)]/20 flex items-center justify-center mb-5 text-[var(--gold-royal)]/70 shadow-inner">
              <AlertCircle className="w-7 h-7 opacity-60" />
            </div>
            <h4 className="font-nav text-[0.8rem] tracking-[0.25em] text-[var(--gold-bright)] font-semibold uppercase mb-3">
              No Sloka Available
            </h4>
            <p className="text-xs font-body text-[var(--text-cream)]/50 max-w-md leading-relaxed">
              This passage from the academic source does not contain a direct Sanskrit Devanagari transcription in the original text.
            </p>
          </div>
        ) : (
          /* Display valid slokas in a unified stack */
          <div className="space-y-10">
            {validSlokas.map((sloka, idx) => {
              const isDevanagari = scriptMode === "devanagari" && !!sloka.sanskrit;
              const primaryText = (isDevanagari
                ? sloka.sanskrit
                : sloka.shloka_iast || sloka.sanskrit) || "";

              return (
                <div key={sloka.id || idx} className="space-y-6">
                  {idx > 0 && (
                    <div className="py-4 flex justify-center">
                      <GhungrooSeparator animate={false} className="w-full max-w-xs opacity-30" />
                    </div>
                  )}

                  {/* Metadata Header */}
                  {(sloka.chapter || sloka.category) && (
                    <div className="flex items-center justify-between">
                      <span className="font-nav text-[0.75rem] tracking-[0.18em] text-[var(--gold-royal)]/75 uppercase font-semibold">
                        {sloka.chapter ? `Adhyaya · ${sloka.chapter}` : "Scripture Passage"}
                      </span>
                      {sloka.category && (
                        <span className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-black/20 border border-[#5A0606] text-[0.55rem] font-nav tracking-[0.12em] text-[#B8860B]/90 uppercase font-medium">
                          <BookOpen className="w-3 h-3 text-[#B8860B]/40" />
                          {sloka.category}
                        </span>
                      )}
                    </div>
                  )}

                  {/* The Sacred Sanskrit Text Frame */}
                  <div className="sacred-content p-6 sm:p-8 rounded-xl bg-black/25 border border-[#5A0606] relative overflow-hidden shadow-inner">
                    <div className="absolute top-0 left-0 w-full h-full bg-gradient-to-br from-white/5 via-transparent to-transparent pointer-events-none" />
                    <p
                      className={`
                        ${isDevanagari ? "font-sanskrit text-2xl sm:text-3xl md:text-4xl leading-[2.2]" : "font-body text-lg sm:text-xl md:text-2xl leading-[1.9] italic"}
                        text-[#C9A84C] font-medium text-center
                        whitespace-pre-wrap break-words tracking-wide relative z-10 max-w-full overflow-hidden
                      `}
                      lang={isDevanagari ? "sa" : "sa-Latn"}
                      style={{
                        textShadow: "0 1px 3px rgba(200, 146, 42, 0.1), 0 0 20px rgba(244, 193, 70, 0.15)",
                        wordBreak: "break-word",
                        overflowWrap: "anywhere",
                      }}
                    >
                      {formatShlokaText(primaryText)}
                    </p>
                  </div>

                  {/* Secondary transliteration for accessibility */}
                  {scriptMode === "devanagari" && (() => {
                    const devanagariText = sloka.sanskrit || "";
                    let translitText = sloka.shloka_iast || sloka.transliteration || "";
                    if (!translitText || isMismatchedIast(translitText, devanagariText)) {
                      translitText = devanagariToIast(devanagariText);
                    }
                    if (!translitText) return null;
                    return (
                      <p 
                        className="text-sm text-[#C9A84C] italic leading-relaxed font-body text-center px-4 whitespace-pre-wrap break-words max-w-full overflow-hidden"
                        style={{
                          wordBreak: "break-word",
                          overflowWrap: "anywhere"
                        }}
                      >
                        {formatShlokaText(translitText)}
                      </p>
                    );
                  })()}

                  {/* Combined Verse Translation directly underneath */}
                  {sloka.translation && !isAcademicCommentary(sloka.translation) && (
                    <div className="pt-2 pb-1 text-center px-4">
                      <p className="text-[0.95rem] sm:text-base text-[var(--text-cream)]/90 leading-relaxed font-body italic">
                        &ldquo;{cleanTranslation(sloka.translation)}&rdquo;
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.article>
  );
}

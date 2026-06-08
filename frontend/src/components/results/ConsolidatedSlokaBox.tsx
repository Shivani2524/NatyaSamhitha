"use client";

import { useAppStore } from "@/lib/store";
import { motion } from "framer-motion";
import { GhungrooSeparator } from "@/components/ornaments/GhungrooSeparator";
import { RangoliBorder } from "@/components/ornaments/RangoliBorder";
import { cardRevealEnhanced } from "@/lib/animations";
import { BookOpen } from "lucide-react";
import type { Sloka } from "@/types";
import { devanagariToIast, isMismatchedIast, formatShlokaText } from "@/lib/transliterate";

interface ConsolidatedSlokaBoxProps {
  slokas: Sloka[];
}

function isAcademicCommentary(text: string): boolean {
  if (!text) return true;
  const cleaned = cleanTranslation(text);
  return cleaned.length < 10;
}

/** Detects whether a string is predominantly raw academic footnote/commentary text
 * (as opposed to an actual verse translation). Uses signal scoring — if 3+ signals
 * are found, the text is treated as academic and skipped entirely. */
function isRawAcademicText(text: string): boolean {
  if (!text) return false;
  let signals = 0;

  // Edition coordinate refs: (B.22-23a), (G.21c), OR bare "G. 44b-45", "B. 50b" etc.
  // The old pattern only caught refs with a leading '(' — widen it.
  if (/\b[BCGKX]\.\s*\d+[a-z]?/.test(text)) signals += 2;
  // Also catch the older parenthesised form explicitly
  if (/\([BCGKX]\.\s*\d+/.test(text)) signals += 1;
  // "65 ff." style page cross-references
  if (/\b\d+\s+ff\./i.test(text)) signals += 2;
  // Manuscript abbreviations
  if (/\bmss?\./.test(text)) signals += 2;
  // "see above" / "see below" / "see note" cross-refs
  if (/\bsee\s+(?:above|below|note\b)/i.test(text)) signals++;
  // Scholarly abbreviations (expanded: sub voce, loc. cit., op. cit., ibid)
  if (/\b(?:cf\.|ibid\.|op\.\s*cit\.|emend|sub\s+voce|loc\.\s*cit\.)/i.test(text)) signals += 2;
  // "sub voce" separately just in case of spacing variations
  if (/\bsub\s+voce\b/i.test(text)) signals += 1;
  // Variant notation (word=word meaning alternate reading)
  if (/\b\w+=\w+/.test(text) && signals > 0) signals++;
  // Verse/chapter refs like [V. 26- or [I. 15-
  if (/\[(?:V{0,3}I{0,3}|I{1,3}V?|X{0,3})\.\s*\d+/.test(text)) signals += 2;
  // All-caps book title like "THE NATYASASTRA" or "THE ORIGIN OF DRAMA"
  if (/\bTHE\s+[A-Z]{5,}/.test(text)) signals += 2;
  // Natyasastra abbreviation cross-ref: "NS, XXIV." or "NS. 4"
  if (/\bNS[,.\s]\s*[IVXLC\d]/.test(text)) signals += 2;

  // --- NEW SIGNALS ---

  // Leading page number followed by uppercase text, e.g. "404 THE NATYASASTRA"
  if (/^\s*\d{3,}\s+[A-Z]{3,}/.test(text)) signals += 2;

  // Roman-numeral bracket cross-refs WITHOUT a period, e.g. "[ XXI, 26-" or "[V 12"
  if (/\[\s*[IVXLC]{1,6}[,\s\d]/.test(text)) signals += 2;

  // Parenthetical list of 3+ verse/chapter numbers: (24, 28, 30)
  if (/\(\s*\d+(?:,\s*\d+){2,}\s*\)/.test(text)) signals += 1;

  // Canonical scholarly phrase: "Canons of Drama" / "Canons of Theatre"
  if (/\bCanons\s+of\s+(?:Drama|Theatre|Natya)/i.test(text)) signals += 2;

  // Scholarly commentary phrase: "are silent on" (e.g. Purāṇas … are silent on this)
  if (/\bare\s+silent\s+on\b/i.test(text)) signals += 1;

  // Authority / commentary marker: "the authority on the"
  if (/\bthe\s+authority\s+on\s+the\b/i.test(text)) signals += 1;

  return signals >= 3;
}

function cleanTranslation(text: string): string {
  if (!text) return "";

  // Footnote coordinate marker regex: e.g. "55-56 (C.56-57; K.53-54)."
  const coordPattern = /\b\d+(?:-\d+)?\s*\([^)]*\b(?:[CKX]\.?|K\.\w+|[CKX]\s*[IVX]+|[CKX]\s*vīmara)\b[^)]*\)\.?/gi;

  // Split the entire text by these coordinate markers
  const parts = text.split(coordPattern);

  const subParts: string[] = [];
  for (const part of parts) {
    // Split by verse starts: e.g. "78. As"
    const verseParts = part.split(/(?=\b\d+(?:-\d+)?\.\s+[A-Z])/);
    for (const vp of verseParts) {
      const trimmed = vp.trim();
      if (trimmed) {
        subParts.push(trimmed);
      }
    }
  }

  const cleanedLines: string[] = [];
  let prevDropped = false;

  for (const line of subParts) {
    const cleaned = line.trim();
    if (!cleaned) continue;

    const isVerse = /^\d+(?:-\d+)?\.\s+[A-Z]/.test(cleaned);

    const isFootnoteStart = 
      /^[⁰¹²³⁴⁵⁶⁷⁸⁹*†‡]/.test(cleaned) ||
      /^[CKX]\b\.?\s+(?:omits|reads|has)\b/i.test(cleaned) ||
      /^(?:cf|see|read|reads|omits|has)\b/i.test(cleaned) ||
      /^\d+\s*note\.?$/i.test(cleaned) ||
      /^\d+\.?$/.test(cleaned);

    const lowercase = cleaned.toLowerCase();
    const isAcademic = 
      lowercase.includes("reads differently") ||
      lowercase.includes("reads as") ||
      lowercase.includes("variant reading") ||
      lowercase.includes("manuscript") ||
      lowercase.includes("footnote") ||
      lowercase.includes("sensible warning") ||
      lowercase.includes("ms.") || lowercase.includes("mss.") ||
      /^(?:dr|sd|nl|bhp)\b\.?\s*\b[ivx\d]/i.test(lowercase);

    let shouldDrop = (isFootnoteStart || isAcademic) && !isVerse;

    if (!shouldDrop && !isVerse && prevDropped) {
      const firstChar = cleaned[0] || "";
      const isFirstCharLower = firstChar === firstChar.toLowerCase() && firstChar !== firstChar.toUpperCase();
      if (isFirstCharLower || ".,;:-([{)'\"".includes(firstChar)) {
        shouldDrop = true;
      }
    }

    if (shouldDrop) {
      prevDropped = true;
      continue;
    }

    prevDropped = false;

    // Inline cleanups
    let inlineCleaned = cleaned;
    inlineCleaned = inlineCleaned.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹*†‡]/g, "");
    inlineCleaned = inlineCleaned.replace(/\b\([^)]*\b(?:[CKX]\.?|K\.\w+|[CKX]\s*[IVX]+)\b[^)]*\)\.?/gi, "");
    inlineCleaned = inlineCleaned.replace(/[a-z]+,\s+[A-Z]\b\.?\s*\([^)]*\)\.?/gi, "");
    inlineCleaned = inlineCleaned.replace(/[a-z]+,\s+[A-Z]\b\s*\([^)]*\)\.?/gi, "");
    inlineCleaned = inlineCleaned.replace(/[a-z]+\s+[A-Z]\b\s*\([^)]*\)\.?/gi, "");
    inlineCleaned = inlineCleaned.replace(/\(\s*\)/g, "");
    inlineCleaned = inlineCleaned.replace(/\[\s*\]/g, "");

    inlineCleaned = inlineCleaned.replace(/\s+/g, " ").trim();
    if (inlineCleaned) {
      cleanedLines.push(inlineCleaned);
    }
  }

  const result = cleanedLines.join(" ").replace(/\s+/g, " ").trim();

  if (result.length < 10) {
    // If the original was entirely academic commentary, don't fall back to raw text.
    if (isRawAcademicText(text)) return "";
    const fallback = text.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹*†‡]/g, "");
    return fallback.replace(/\s+/g, " ").trim();
  }

  return result;
}

export function ConsolidatedSlokaBox({ slokas }: ConsolidatedSlokaBoxProps) {
  const { scriptMode } = useAppStore();

  // Filter only slokas that have substantive content.
  // Translation-only slokas are excluded when their translation is raw academic text.
  const validSlokas = slokas.filter((s) => {
    const hasDevanagari = !!(s.sanskrit && s.sanskrit.trim().length > 0);
    const hasIAST = !!(s.shloka_iast && s.shloka_iast.trim().length > 0);
    const rawTranslation = s.translation?.trim() || "";
    const hasUsableTranslation =
      rawTranslation.length > 0 && !isRawAcademicText(rawTranslation);
    return hasDevanagari || hasIAST || hasUsableTranslation;
  });

  const hasSlokas = validSlokas.length > 0;

  // If nothing valid to show, render nothing at all
  if (!hasSlokas) return null;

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
        {/* Display valid slokas in a unified stack */}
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
                  {primaryText && primaryText.trim().length > 0 && (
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
                  )}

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
                  {(() => {
                    const rawTranslation = sloka.translation || "";
                    // Pre-filter: skip entirely if the raw text is academic commentary
                    if (isRawAcademicText(rawTranslation)) return null;
                    const cleaned = cleanTranslation(rawTranslation);
                    if (!cleaned || cleaned.length < 10) return null;
                    return (
                      <div className="pt-2 pb-1 text-center px-4">
                        <p className="text-[0.95rem] sm:text-base text-[var(--text-cream)]/90 leading-relaxed font-body italic">
                          &ldquo;{cleaned}&rdquo;
                        </p>
                      </div>
                    );
                  })()}
                </div>
              );
            })}
        </div>
      </div>
    </motion.article>
  );
}

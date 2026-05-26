"use client";

import { useState, useEffect } from "react";
import { BookOpen, Sparkles } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";

/**
 * A curated set of Sanskrit shlokas with translations.
 * In production, these would be fetched from the database.
 */
const SHLOKA_POOL = [
  {
    devanagari: "नाट्यं भिन्नरुचेर्जनस्य बहुधाप्येकं समाराधनम्",
    iast: "nāṭyaṃ bhinnarucer janasya bahudhāpyekaṃ samārādhanam",
    translation: "Drama is the one unified offering to the diverse tastes of people.",
    source: "Nāṭyaśāstra, Chapter 1",
  },
  {
    devanagari: "रसो वै सः",
    iast: "raso vai saḥ",
    translation: "He (Brahman) is verily Rasa (aesthetic essence).",
    source: "Taittirīya Upaniṣad 2.7",
  },
  {
    devanagari: "यतो हस्तस्ततो दृष्टिर्यतो दृष्टिस्ततो मनः",
    iast: "yato hastastato dṛṣṭiryato dṛṣṭistato manaḥ",
    translation: "Where the hand goes, the eyes follow; where the eyes go, the mind follows.",
    source: "Nāṭyaśāstra, Abhinaya",
  },
  {
    devanagari: "शृङ्गारहास्यकरुणरौद्रवीरभयानकाः। बीभत्साद्भुतसंज्ञौ चेत्यष्टौ नाट्ये रसाः स्मृताः॥",
    iast: "śṛṅgārahāsyakaruṇaraudravīrabhayānakāḥ। bībhatsādbhutasaṃjñau cetyaṣṭau nāṭye rasāḥ smṛtāḥ॥",
    translation: "Śṛṅgāra, Hāsya, Karuṇa, Raudra, Vīra, Bhayānaka, Bībhatsa and Adbhuta — these eight are the Rasas in drama.",
    source: "Nāṭyaśāstra, Chapter 6 (Rasādhyāya)",
  },
  {
    devanagari: "विभावानुभावव्यभिचारिसंयोगाद्रसनिष्पत्तिः",
    iast: "vibhāvānubhāvavyabhicārisaṃyogādrasaniṣpattiḥ",
    translation: "Rasa arises from the combination of Vibhāva (determinants), Anubhāva (consequents), and Vyabhicāri-bhāvas (transient states).",
    source: "Nāṭyaśāstra, Rasasūtra",
  },
  {
    devanagari: "अङ्गिकं वाचिकं चैव आहार्यं सात्त्विकं तथा",
    iast: "āṅgikaṃ vācikaṃ caiva āhāryaṃ sāttvikaṃ tathā",
    translation: "The four types of Abhinaya (acting) are Āṅgika (body), Vācika (speech), Āhārya (costume), and Sāttvika (emotional).",
    source: "Nāṭyaśāstra, Chapter 8",
  },
  {
    devanagari: "न तज्ज्ञानं न तच्छिल्पं न सा विद्या न सा कला। न असौ योगो न तत्कर्म नाट्येऽस्मिन् यन्न दृश्यते॥",
    iast: "na tajjñānaṃ na tacchilpaṃ na sā vidyā na sā kalā। na asau yogo na tatkarma nāṭye'smin yanna dṛśyate॥",
    translation: "There is no knowledge, no craft, no learning, no art, no yoga, no action that is not seen in Nāṭya (drama).",
    source: "Nāṭyaśāstra, Chapter 1",
  },
  {
    devanagari: "लोकधर्मी नाट्यधर्मी चेति द्विविधा प्रवृत्तिः",
    iast: "lokadharmī nāṭyadharmī ceti dvividhā pravṛttiḥ",
    translation: "There are two modes of representation: Lokadharmī (realistic) and Nāṭyadharmī (stylized/dramatic).",
    source: "Nāṭyaśāstra, Chapter 14",
  },
];

const CACHE_KEY = "natya_samhita_daily_shloka_v2";

function getWindowIndex() {
  const sixHoursMs = 6 * 60 * 60 * 1000;
  return Math.floor(Date.now() / sixHoursMs);
}

function getDefaultShlokas(windowIndex: number) {
  const idx = windowIndex % SHLOKA_POOL.length;
  return [SHLOKA_POOL[idx]];
}

function devanagariToIast(text: string): string {
  if (!text) return "";
  
  const vowels: Record<string, string> = {
    'अ': 'a', 'आ': 'ā', 'इ': 'i', 'ई': 'ī', 'उ': 'u', 'ऊ': 'ū',
    'ऋ': 'ṛ', 'ॠ': 'ṝ', 'ऌ': 'ḷ', 'ॡ': 'ḹ', 'ए': 'e', 'ऐ': 'ai',
    'ओ': 'o', 'औ': 'au'
  };
  
  const matras: Record<string, string> = {
    'ा': 'ā', 'ि': 'i', 'ी': 'ī', 'ु': 'u', 'ू': 'ū',
    'ृ': 'ṛ', 'ॄ': 'ṝ', 'ॢ': 'ḷ', 'ॣ': 'ḹ', 'े': 'e', 'ै': 'ai',
    'ो': 'o', 'ौ': 'au'
  };
  
  const consonants: Record<string, string> = {
    'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'ṅ',
    'च': 'c', 'छ': 'ch', 'ज': 'j', 'झ': 'jh', 'ञ': 'ñ',
    'ट': 'ṭ', 'ठ': 'ṭh', 'ड': 'ḍ', 'ढ': 'ḍh', 'ण': 'ṇ',
    'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
    'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm',
    'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
    'श': 'ś', 'ष': 'ṣ', 'स': 's', 'ह': 'h',
    'ळ': 'ḷ', 'क्ष': 'kṣ', 'त्र': 'tr', 'ज्ञ': 'jñ'
  };

  const specials: Record<string, string> = {
    'ं': 'ṃ',
    'ः': 'ḥ',
    'ँ': 'm̐',
    'ऽ': '\''
  };

  let result = "";
  let i = 0;
  
  while (i < text.length) {
    const char = text[i];
    
    if (consonants[char] !== undefined) {
      const consonant = consonants[char];
      const nextChar = text[i + 1];
      
      if (nextChar === '्') {
        result += consonant;
        i += 2;
      } else if (nextChar !== undefined && matras[nextChar] !== undefined) {
        result += consonant + matras[nextChar];
        i += 2;
      } else {
        result += consonant + 'a';
        i += 1;
      }
    } 
    else if (vowels[char] !== undefined) {
      result += vowels[char];
      i += 1;
    }
    else if (specials[char] !== undefined) {
      result += specials[char];
      i += 1;
    }
    else if (char === '्') {
      i += 1;
    }
    else {
      result += char;
      i += 1;
    }
  }
  
  return result;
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

export function DailyShloka({ onShlokaClick }: { onShlokaClick?: (query: string) => void }) {
  const { userSettings, scriptMode } = useAppStore();
  const [shlokas, setShlokas] = useState(() => getDefaultShlokas(getWindowIndex()));
  const [fadeKey, setFadeKey] = useState(0);
  const [selectedShloka, setSelectedShloka] = useState<typeof SHLOKA_POOL[0] | null>(null);

  useEffect(() => {
    let mounted = true;

    async function fetchDailyShlokas() {
      const windowIndex = getWindowIndex();

      // Try to load from cache
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.windowIndex === windowIndex && parsed.shlokas && parsed.shlokas.length > 0) {
            if (mounted) setShlokas(parsed.shlokas.slice(0, 1));
            return;
          }
        }
      } catch (e) {
        console.error("Failed to parse shloka cache", e);
      }

      // Fetch from Supabase
      try {
        const supabase = createClient();
        const { data, error } = await supabase.rpc('get_random_shlokas');

        if (error) throw error;

        if (data && data.length > 0 && mounted) {
          const mappedShlokas = data.slice(0, 1).map((d: any) => ({
            devanagari: d.sanskrit || "",
            iast: d.shloka_iast || d.transliteration || "",
            translation: d.translation || "",
            source: `Nāṭyaśāstra${d.chapter ? `, Chapter ${d.chapter}` : ''}`
          }));
          setShlokas(mappedShlokas);
          localStorage.setItem(CACHE_KEY, JSON.stringify({ windowIndex, shlokas: mappedShlokas }));
        } else {
          const defaultShlokas = getDefaultShlokas(windowIndex);
          if (mounted) setShlokas(defaultShlokas);
        }
      } catch (error) {
        console.error("Error fetching daily shlokas:", error);
        if (mounted) {
          setShlokas(getDefaultShlokas(windowIndex));
        }
      }
    }

    fetchDailyShlokas();

    const sixHoursMs = 6 * 60 * 60 * 1000;
    const msUntilNext = sixHoursMs - (Date.now() % sixHoursMs);
    const timeout = setTimeout(() => {
      fetchDailyShlokas();
      setFadeKey((k) => k + 1);
    }, msUntilNext);

    return () => {
      mounted = false;
      clearTimeout(timeout);
    };
  }, [fadeKey]);

  if (!userSettings.dailyShloka) return null;

  return (
    <div className="w-full max-w-2xl mx-auto mt-6 space-y-3">
      <div className="flex items-center justify-center gap-2 text-[var(--gold-bright)]">
        <div className="h-px flex-1 bg-[var(--gold-royal)]/30" />
        <BookOpen className="w-3.5 h-3.5" />
        <span className="text-[0.65rem] font-nav uppercase tracking-[0.3em]">Daily Verse</span>
        <BookOpen className="w-3.5 h-3.5" />
        <div className="h-px flex-1 bg-[var(--gold-royal)]/30" />
      </div>
      {shlokas.map((shloka, i) => (
        <div
          key={`${fadeKey}-${i}`}
          onClick={() => setSelectedShloka(shloka)}
          className="group px-6 py-5 rounded-xl bg-[var(--card)]/50 border border-[var(--gold-royal)]/10 space-y-3 text-center sacred-content daily-shloka-text cursor-pointer hover:bg-[var(--card)]/70 transition-all duration-300 hover:scale-[1.01] hover:border-[var(--gold-royal)]/30 active:scale-[0.99]"
        >
          <p className="font-body text-base sm:text-lg lg:text-xl leading-relaxed text-[var(--gold-pale)] font-medium tracking-wide text-center sacred-content">
            {shloka.devanagari}
          </p>
          <p className="font-body text-xs sm:text-sm text-[var(--gold-pale)]/70 italic text-center">
            {shloka.iast}
          </p>
        </div>
      ))}

      <AnimatePresence>
        {selectedShloka && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedShloka(null)}
              className="absolute inset-0 bg-[#120300]/80 backdrop-blur-sm"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="relative w-full max-w-lg bg-[#270602] border border-[var(--gold-royal)]/30 rounded-2xl p-6 shadow-2xl overflow-hidden"
            >
              {/* Decorative top border */}
              <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-transparent via-[var(--gold-royal)] to-transparent" />



              <div className="flex flex-col items-center text-center space-y-5 pt-2">
                {/* Header Icon & Subtitle */}
                <div className="flex items-center gap-2 text-[var(--gold-royal)]/80">
                  <Sparkles className="w-4 h-4 text-[var(--gold-bright)] animate-pulse" />
                  <span className="text-xs font-nav uppercase tracking-[0.25em]">SACRED VERSE INSIGHT</span>
                  <Sparkles className="w-4 h-4 text-[var(--gold-bright)] animate-pulse" />
                </div>

                {/* Sanskrit Devanagari */}
                <div className="px-5 py-4 rounded-xl bg-[var(--gold-royal)]/5 border border-[var(--gold-royal)]/15 w-full">
                  <p className="font-body text-xl sm:text-2xl lg:text-3xl leading-relaxed text-[var(--gold-bright)] font-semibold sacred-content tracking-wide">
                    {selectedShloka.devanagari}
                  </p>
                </div>

                {/* Transliteration Block in place of Meaning & Essence */}
                <div className="space-y-1.5 w-full bg-[var(--gold-royal)]/5 py-3 px-4 rounded-xl border border-[var(--gold-royal)]/15">
                  <span className="block font-nav uppercase tracking-[0.2em] text-[10px] text-[var(--gold-bright)]/80 font-bold">Transliteration</span>
                  <p className="font-body text-base sm:text-lg text-[var(--gold-pale)] font-semibold leading-relaxed italic select-all text-center">
                    {selectedShloka.iast || devanagariToIast(selectedShloka.devanagari)}
                  </p>
                </div>

                {/* Source Citation */}
                <div className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[var(--gold-royal)]/10 border border-[var(--gold-royal)]/20">
                  <span className="font-nav text-xs sm:text-sm tracking-widest text-[var(--gold-bright)] uppercase font-medium">
                    Source: {selectedShloka.source}
                  </span>
                </div>



                {/* CTA Actions */}
                <div className="flex flex-col sm:flex-row gap-3 w-full pt-2">
                  <button
                    onClick={() => {
                      setSelectedShloka(null);
                      onShlokaClick?.(`Explain the meaning of this sloka: ${selectedShloka.devanagari}`);
                    }}
                    className="flex-1 py-3.5 px-5 rounded-xl font-nav uppercase tracking-widest text-xs sm:text-sm font-bold border border-[rgba(255,180,50,0.4)] text-[#ffe9a0] bg-[rgba(200,120,10,0.35)] hover:bg-[rgba(200,120,10,0.55)] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    <BookOpen className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                    Deep Inquire
                  </button>
                  <button
                    onClick={() => setSelectedShloka(null)}
                    className="py-3.5 px-6 rounded-xl font-nav uppercase tracking-widest text-xs sm:text-sm border border-white/10 hover:bg-white/5 transition-all text-white font-semibold"
                  >
                    Close
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

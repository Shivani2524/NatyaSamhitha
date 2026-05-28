"use client";

import { useState, useEffect } from "react";
import { BookOpen, Sparkles } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";
import { motion, AnimatePresence } from "framer-motion";
import { createPortal } from "react-dom";
import { devanagariToIast, isMismatchedIast } from "@/lib/transliterate";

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

const CACHE_KEY = "natya_samhita_daily_shloka_v3";

function getWindowIndex() {
  const sixHoursMs = 6 * 60 * 60 * 1000;
  return Math.floor(Date.now() / sixHoursMs);
}

function getDefaultShlokas(windowIndex: number) {
  const idx = windowIndex % SHLOKA_POOL.length;
  return [SHLOKA_POOL[idx]];
}

// Local devanagariToIast function removed in favor of importing from @/lib/transliterate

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
          const mappedShlokas = data.slice(0, 1).map((d: any) => {
            const devanagariText = d.sanskrit || "";
            let iastText = d.shloka_iast || d.transliteration || "";
            
            if (!iastText || isMismatchedIast(iastText, devanagariText)) {
              iastText = devanagariToIast(devanagariText);
            }

            return {
              devanagari: devanagariText,
              iast: iastText,
              translation: d.translation || "",
              source: `Nāṭyaśāstra${d.chapter ? `, Chapter ${d.chapter}` : ''}`
            };
          });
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
        <span className="text-xs font-nav uppercase tracking-[0.3em]">Daily Verse</span>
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
              className="absolute inset-0 bg-black/60 dark:bg-[#120300]/80 backdrop-blur-sm"
            />

            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              transition={{ type: "spring", duration: 0.5 }}
              className="relative w-full max-w-2xl bg-[var(--card)] border border-[var(--gold-royal)]/30 rounded-2xl p-8 shadow-2xl overflow-hidden"
            >
              {/* Decorative top border */}
              <div className="absolute top-0 right-0 left-0 h-1 bg-gradient-to-r from-transparent via-[var(--gold-royal)] to-transparent" />

              <div className="flex flex-col items-center text-center space-y-6 pt-2">
                {/* Header Icon & Subtitle */}
                <div className="flex items-center gap-2 text-[var(--gold-royal)]/80">
                  <Sparkles className="w-4 h-4 text-[var(--gold-bright)] animate-pulse" />
                  <span className="text-xs font-nav uppercase tracking-[0.25em]">SACRED VERSE INSIGHT</span>
                  <Sparkles className="w-4 h-4 text-[var(--gold-bright)] animate-pulse" />
                </div>

                {/* Sanskrit Devanagari */}
                <div className="px-6 py-5 rounded-xl bg-[var(--gold-royal)]/5 border border-[var(--gold-royal)]/15 w-full">
                  <p className="font-sanskrit text-2xl sm:text-3xl md:text-4xl leading-relaxed text-[var(--gold-bright)] font-normal tracking-wide">
                    {selectedShloka.devanagari}
                  </p>
                </div>

                {/* Transliteration Block */}
                <div className="space-y-2 w-full bg-[var(--gold-royal)]/5 py-4 px-5 rounded-xl border border-[var(--gold-royal)]/15 text-center">
                  <span className="block font-nav uppercase tracking-[0.2em] text-[11px] text-[var(--gold-bright)]/80 font-bold">Transliteration</span>
                  <p className="font-['var(--font-eb-garamond)'] text-lg sm:text-xl md:text-2xl text-[var(--gold-pale)]/85 leading-relaxed italic select-all">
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
                    className="flex-1 py-3.5 px-5 rounded-xl font-nav uppercase tracking-widest text-xs sm:text-sm font-bold border border-[var(--gold-bright)]/40 text-[var(--gold-bright)] dark:text-[#ffe9a0] bg-[var(--gold-royal)]/10 dark:bg-[rgba(200,120,10,0.35)] hover:bg-[var(--gold-royal)]/20 dark:hover:bg-[rgba(200,120,10,0.55)] active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    <BookOpen className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                    Know More
                  </button>
                  <button
                    onClick={() => setSelectedShloka(null)}
                    className="py-3.5 px-6 rounded-xl font-nav uppercase tracking-widest text-xs sm:text-sm border border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5 transition-all text-[var(--text-primary)] dark:text-white font-semibold"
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

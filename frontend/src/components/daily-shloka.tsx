"use client";

import { useState, useEffect } from "react";
import { BookOpen } from "lucide-react";
import { useAppStore } from "@/lib/store";
import { createClient } from "@/lib/supabase/client";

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

export function DailyShloka({ onShlokaClick }: { onShlokaClick?: (query: string) => void }) {
  const { userSettings, scriptMode } = useAppStore();
  const [shlokas, setShlokas] = useState(() => getDefaultShlokas(getWindowIndex()));
  const [fadeKey, setFadeKey] = useState(0);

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
      <div className="flex items-center justify-center gap-2 text-[var(--gold-royal)]/60">
        <div className="h-px flex-1 bg-[var(--gold-royal)]/15" />
        <BookOpen className="w-3.5 h-3.5" />
        <span className="text-[0.65rem] font-nav uppercase tracking-[0.3em]">Daily Verse</span>
        <BookOpen className="w-3.5 h-3.5" />
        <div className="h-px flex-1 bg-[var(--gold-royal)]/15" />
      </div>
      {shlokas.map((shloka, i) => (
        <div
          key={`${fadeKey}-${i}`}
          onClick={() => onShlokaClick?.(`Explain the meaning of this sloka: ${shloka.devanagari}`)}
          className="px-6 py-4 rounded-xl bg-[var(--card)]/50 border border-[var(--gold-royal)]/10 space-y-2 text-center sacred-content daily-shloka-text cursor-pointer hover:bg-[var(--card)]/70 transition-all duration-300"
        >
          <p className="font-body text-sm leading-relaxed text-[var(--gold-pale)]/90 italic">
            {shloka.devanagari}
          </p>
          <p className="font-body text-xs text-[var(--gold-pale)]/60">
            {shloka.iast}
          </p>
        </div>
      ))}
    </div>
  );
}

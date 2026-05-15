"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

const faqs = [
  { q: "What is Natya Samhitha?", a: "Natya Samhitha is an AI-powered research tool for exploring the Natya Shastra and related Sanskrit texts. It uses Retrieval-Augmented Generation (RAG) to provide accurate, source-backed responses." },
  { q: "Is this app free?", a: "Yes, Natya Samhitha is completely free and open-source. There are no subscription plans or paywalls." },
  { q: "Can I copy the shlokas?", a: "To protect the integrity of the texts, direct copying is disabled. You can export conversations as watermarked PDFs through the secure export feature." },
  { q: "What scripts are supported?", a: "We support both Devanagari (देवनागरी) and IAST (International Alphabet of Sanskrit Transliteration). You can toggle between them or set a default in Preferences." },
  { q: "How accurate are the translations?", a: "Translations are AI-generated using retrieval-augmented generation from verified source texts. While we strive for accuracy, always cross-reference with a scholar for critical academic research." },
  { q: "How do I report a bug?", a: "Use the 'Report a Bug' link in the About section, or raise an issue on our GitHub repository at github.com/Alonzo-Spark/natyaSamhita." },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">FAQ</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Frequently asked questions</p>
      </div>

      <div className="space-y-2">
        {faqs.map((faq, i) => (
          <div key={i} className="rounded-xl border border-[var(--border)] overflow-hidden">
            <button
              onClick={() => setOpenIndex(openIndex === i ? null : i)}
              className="w-full flex items-center justify-between px-5 py-4 text-left bg-[var(--card)] hover:bg-[var(--accent)] transition-colors"
            >
              <span className="text-sm text-[var(--foreground)]/80 font-body font-medium pr-4">{faq.q}</span>
              <ChevronDown className={`w-4 h-4 text-[var(--muted-foreground)] shrink-0 transition-transform duration-200 ${openIndex === i ? "rotate-180" : ""}`} />
            </button>
            <AnimatePresence>
              {openIndex === i && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <p className="px-5 pb-4 text-sm text-[var(--muted-foreground)] font-body leading-relaxed">{faq.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </div>
  );
}

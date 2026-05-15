"use client";

import { Scale } from "lucide-react";

const sections = [
  { title: "Acceptance of Terms", content: "By accessing and using Natya Samhitha, you acknowledge that you have read, understood, and agree to be bound by these Terms and Conditions. If you do not agree, please discontinue use of the application." },
  { title: "Intellectual Property", content: "All source texts, translations, curated content, and the underlying AI models are protected by intellectual property laws. Unauthorized reproduction, distribution, or commercial use of any content from this platform is strictly prohibited." },
  { title: "User Conduct", content: "Users agree not to attempt to bypass copy protection mechanisms, scrape content through automated tools, redistribute exported PDFs without watermarks, or engage in any activity that undermines the platform's data protection measures." },
  { title: "Data Privacy", content: "We collect minimal data necessary for the service (email address, preferences). We do not sell, share, or distribute your personal data to third parties. Session data is stored locally on your device." },
  { title: "Disclaimer", content: "AI-generated translations and interpretations are provided for educational and research purposes only. Natya Samhitha is not liable for inaccuracies in translations. Users are advised to cross-reference with qualified scholars for critical academic work." },
  { title: "Modifications", content: "We reserve the right to update these Terms and Conditions at any time without prior notice. Continued use of the application after modifications constitutes acceptance of the updated terms." },
];

export function TermsSection() {
  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">Terms & Conditions</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Last updated: May 2026</p>
      </div>

      <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--gold-royal)]/10 border border-[var(--gold-royal)]/20">
        <Scale className="w-5 h-5 text-[var(--gold-bright)] shrink-0" />
        <p className="text-xs text-[var(--foreground)]/60 font-body">These terms will be expanded with detailed legal language in a future update.</p>
      </div>

      <div className="space-y-6">
        {sections.map((section, i) => (
          <div key={i} className="space-y-2">
            <h3 className="text-sm font-body font-semibold text-[var(--foreground)]/80">{i + 1}. {section.title}</h3>
            <p className="text-sm text-[var(--muted-foreground)] font-body leading-relaxed">{section.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

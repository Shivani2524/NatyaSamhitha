"use client";

import { Scale } from "lucide-react";

export interface Point {
  num?: string;
  text?: string;
  isCustom?: boolean;
  render?: () => React.ReactNode;
}

export interface Section {
  num: string;
  title: string;
  points: Point[];
}

export const termsSections: Section[] = [
  {
    num: "1",
    title: "Acceptance & Eligibility",
    points: [
      { num: "1.1", text: "By creating an account or using this app, you agree to these Terms & Conditions and our Privacy Policy." },
      { num: "1.2", text: "You must be at least 15 years old. If you are below 15, you confirm you have parental/guardian consent." },
      { num: "1.3", text: "You agree to provide accurate and complete registration information." }
    ]
  },
  {
    num: "2",
    title: "Description of Service",
    points: [
      { num: "2.1", text: "The app provides access to Natyashastra texts, translations, search tools, comparative analysis, supplementary details, and community chat." },
      { num: "2.2", text: "Content is for educational and research purposes only. It is not a substitute for professional training in performing arts." },
      { num: "2.3", text: "Interpretations and analyses reflect scholarly views and may vary. We do not guarantee a single authoritative meaning." }
    ]
  },
  {
    num: "3",
    title: "User Accounts & Responsibilities",
    points: [
      { num: "3.1", text: "You are responsible for maintaining the confidentiality of your login credentials and for all activity under your account." },
      { num: "3.2", text: "You agree to use the app lawfully and respect other users in community chat." },
      { 
        num: "3.3", 
        isCustom: true, 
        render: () => (
          <span>
            <strong className="text-[var(--gold-bright)]">Prohibited</strong>: Hate speech, discrimination, obscenity, spam, misinformation, copyright infringement, uploading malware, or scraping data.
          </span>
        ) 
      }
    ]
  },
  {
    num: "4",
    title: "Content & Intellectual Property",
    points: [
      { 
        num: "4.1", 
        isCustom: true, 
        render: () => (
          <span>
            <strong className="text-[var(--gold-bright)]">Source Text</strong>: The Natyashastra itself is in the public domain.
          </span>
        ) 
      },
      { 
        num: "4.2", 
        isCustom: true, 
        render: () => (
          <span>
            <strong className="text-[var(--gold-bright)]">Our Content</strong>: All app features, UI, translations, analyses, databases, and compilations created by us are owned by us or our licensors. You may not copy, republish, or distribute them without permission.
          </span>
        ) 
      },
      { 
        num: "4.3", 
        isCustom: true, 
        render: () => (
          <span>
            <strong className="text-[var(--gold-bright)]">User Content</strong>: You retain ownership of content you post in community chat. By posting, you grant us a worldwide, non-exclusive, royalty-free license to host, display, and moderate that content within the app.
          </span>
        ) 
      },
      { 
        num: "4.4", 
        isCustom: true, 
        render: () => (
          <span>
            To report copyright infringement, email <code className="text-xs font-mono bg-black/30 px-1 py-0.5 rounded text-[var(--gold-bright)]">copyright@yourapp.com</code>. We respond to valid DMCA notices.
          </span>
        ) 
      }
    ]
  },
  {
    num: "5",
    title: "Accuracy & Disclaimer",
    points: [
      { num: "5.1", text: "We strive for accuracy but do not warrant that texts, translations, or analyses are error-free or complete." },
      { num: "5.2", text: "Different manuscripts have variations. For academic work, consult critical editions." },
      { num: "5.3", text: "The app is provided “as is” and “as available” without warranties of any kind. We are not liable for any damages arising from use of the app." }
    ]
  },
  {
    num: "6",
    title: "Community Chat Rules",
    points: [
      { num: "6.1", text: "Keep discussions relevant to Natyashastra and Indian performing arts." },
      { num: "6.2", text: "No personal attacks, trolling, political debates, or promotional content." },
      { num: "6.3", text: "Moderators may remove content or suspend accounts without prior notice for violations." },
      { num: "6.4", text: "Do not share personal info like phone numbers or addresses. You post at your own risk." }
    ]
  },
  {
    num: "7",
    title: "Data & Privacy",
    points: [
      { num: "7.1", text: "We collect your name, email, search history, and chat messages to operate and improve the service." },
      { num: "7.2", text: "We do not sell your personal data. See our Privacy Policy for details on data use, storage, and your rights." },
      { 
        num: "7.3", 
        isCustom: true, 
        render: () => (
          <span>
            To request data deletion, email <code className="text-xs font-mono bg-black/30 px-1 py-0.5 rounded text-[var(--gold-bright)]">privacy@yourapp.com</code>.
          </span>
        ) 
      },
      { 
        num: "7.4", 
        isCustom: true, 
        render: () => (
          <span>
            We comply with applicable laws including India’s DPDP Act, 2023.{" "}
            <a 
              href="https://www.meity.gov.in/writereaddata/files/The%20Digital%20Personal%20Data%20Protection%20Act%252C%202023.pdf" 
              target="_blank" 
              rel="noopener noreferrer" 
              className="text-[var(--gold-bright)] hover:underline hover:text-white transition-colors"
            >
              [link]
            </a>
          </span>
        ) 
      }
    ]
  },
  {
    num: "9",
    title: "Termination",
    points: [
      { num: "9.1", text: "You may delete your account anytime from Settings." },
      { num: "9.2", text: "We may suspend or terminate accounts that violate these Terms, with or without notice." }
    ]
  },
  {
    num: "10",
    title: "Changes to Terms",
    points: [
      { num: "10.1", text: "We may update these Terms. Material changes will be notified in-app or via email." },
      { num: "10.2", text: "Continued use after changes means you accept the new Terms." }
    ]
  },
  {
    num: "11",
    title: "Governing Law",
    points: [
      { num: "11.1", text: "These Terms are governed by the laws of India." },
      { num: "11.2", text: "Courts in Hyderabad, Telangana shall have exclusive jurisdiction for any disputes." }
    ]
  },
  {
    num: "12",
    title: "Contact",
    points: [
      { 
        isCustom: true, 
        render: () => (
          <span>
            Questions? Email <code className="text-xs font-mono bg-black/30 px-1 py-0.5 rounded text-[var(--gold-bright)]">support@yourapp.com</code>
          </span>
        ) 
      }
    ]
  }
];

export function TermsSection() {
  return (
    <div className="space-y-8 max-w-xl">
      <div>
        <h2 className="font-nav text-xl tracking-[0.1em] uppercase text-[var(--gold-bright)] mb-1">Terms & Conditions</h2>
        <p className="text-sm text-[var(--muted-foreground)] font-body">Last updated: June 2026</p>
      </div>

      <div className="flex items-center gap-3 p-4 rounded-xl bg-[var(--gold-royal)]/10 border border-[var(--gold-royal)]/20">
        <Scale className="w-5 h-5 text-[var(--gold-bright)] shrink-0" />
        <p className="text-xs text-[var(--foreground)]/60 font-body">
          Please review these terms and conditions carefully. Your use of the application indicates your acceptance of these terms.
        </p>
      </div>

      <div className="space-y-6">
        {termsSections.map((section) => (
          <div key={section.num} className="space-y-3">
            <h3 className="text-sm font-body font-semibold text-[var(--foreground)]/80">
              {section.num}. {section.title}
            </h3>
            <div className="space-y-2.5 pl-4 border-l border-[var(--gold-royal)]/15">
              {section.points.map((point, index) => (
                <div key={point.num || index} className="text-sm text-[var(--muted-foreground)] font-body leading-relaxed flex items-start gap-2">
                  {point.num && (
                    <span className="text-xs font-mono font-semibold text-[var(--gold-bright)]/70 shrink-0 mt-0.5">
                      {point.num}
                    </span>
                  )}
                  <div>
                    {point.isCustom && point.render ? point.render() : point.text}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

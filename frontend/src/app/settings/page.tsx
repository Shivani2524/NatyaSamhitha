"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import {
  User, Settings2, Shield, Info, BarChart3, Keyboard, HelpCircle, FileText,
  ArrowLeft, ChevronRight, Menu,
} from "lucide-react";
import { useAppStore } from "@/lib/store";

import { ProfileSection } from "./sections/ProfileSection";
import { PreferencesSection } from "./sections/PreferencesSection";
import { SecuritySection } from "./sections/SecuritySection";
import { AboutSection } from "./sections/AboutSection";
import { JourneySection } from "./sections/JourneySection";
import { ShortcutsSection } from "./sections/ShortcutsSection";
import { FaqSection } from "./sections/FaqSection";
import { TermsSection } from "./sections/TermsSection";

const tabs = [
  { id: "profile", label: "My Profile", icon: User },
  { id: "preferences", label: "Preferences", icon: Settings2 },
  { id: "security", label: "Data Security", icon: Shield },
  { id: "about", label: "About", icon: Info },
  { id: "journey", label: "My Journey", icon: BarChart3 },
  { id: "shortcuts", label: "Shortcuts", icon: Keyboard },
  { id: "faq", label: "FAQ", icon: HelpCircle },
  { id: "terms", label: "Terms", icon: FileText },
] as const;

type TabId = (typeof tabs)[number]["id"];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<TabId>("profile");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(true);
  const router = useRouter();
  const { sidebarOpen, toggleSidebar } = useAppStore();

  const renderSection = () => {
    switch (activeTab) {
      case "profile": return <ProfileSection />;
      case "preferences": return <PreferencesSection />;
      case "security": return <SecuritySection />;
      case "about": return <AboutSection />;
      case "journey": return <JourneySection />;
      case "shortcuts": return <ShortcutsSection />;
      case "faq": return <FaqSection />;
      case "terms": return <TermsSection />;
    }
  };

  return (
    <div className="h-screen flex flex-col bg-[var(--maroon-black)] overflow-hidden">
      {/* Top bar */}
      <div className="shrink-0 h-[76px] px-6 border-b border-[var(--gold-royal)]/15 flex items-center gap-4">
        {sidebarOpen ? (
          <button
            onClick={() => router.back()}
            className="p-2 rounded-lg text-[var(--gold-bright)] hover:bg-[var(--glass-gold)] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={toggleSidebar}
            className="p-3 rounded-xl bg-[var(--maroon-black)]/80 backdrop-blur-md border border-[var(--gold-royal)]/30 text-[var(--gold-bright)] shadow-xl hover:bg-[var(--maroon-deep)] transition-all duration-300"
            aria-label="Open Sidebar"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <h1 className="font-nav text-xl tracking-[0.15em] uppercase text-[var(--gold-bright)] font-bold">
          Settings
        </h1>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Desktop sidebar */}
        <nav className="hidden md:flex flex-col w-64 shrink-0 border-r border-[var(--gold-royal)]/10 py-6 px-4 gap-1 overflow-y-auto scrollbar-hide">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`
                  flex items-center gap-3 px-4 py-3 rounded-xl text-base font-body transition-all duration-200 w-full text-left
                  ${isActive
                    ? "bg-[var(--gold-royal)]/15 text-[var(--gold-bright)] border border-[var(--gold-royal)]/25"
                    : "text-[var(--foreground)]/60 hover:text-[var(--foreground)]/90 hover:bg-[var(--accent)] border border-transparent"
                  }
                `}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="tracking-wide font-semibold">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Mobile tab selector */}
        <div className="md:hidden flex flex-col w-full">
          <AnimatePresence mode="wait">
            {mobileMenuOpen ? (
              <motion.div
                key="mobile-menu"
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="flex-1 overflow-y-auto p-4 space-y-2"
              >
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => { setActiveTab(tab.id); setMobileMenuOpen(false); }}
                      className="flex items-center justify-between w-full px-4 py-4 rounded-xl bg-[var(--card)] border border-[var(--gold-royal)]/10 text-[var(--foreground)]/80 hover:bg-[var(--accent)] transition-all"
                    >
                      <div className="flex items-center gap-3">
                        <Icon className="w-6 h-6 text-[var(--gold-bright)]" />
                        <span className="text-base font-body font-semibold">{tab.label}</span>
                      </div>
                      <ChevronRight className="w-5 h-5 text-[var(--foreground)]/30" />
                    </button>
                  );
                })}
              </motion.div>
            ) : (
              <motion.div
                key="mobile-content"
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                className="flex-1 overflow-y-auto"
              >
                <button
                  onClick={() => setMobileMenuOpen(true)}
                  className="flex items-center gap-2 px-4 py-3 text-[var(--gold-bright)] text-base font-semibold"
                >
                  <ArrowLeft className="w-5 h-5" /> Back to sections
                </button>
                <div className="px-4 pb-8">{renderSection()}</div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Desktop content area */}
        <div className="hidden md:block flex-1 overflow-y-auto px-10 py-8 scrollbar-hide">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
            >
              {renderSection()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

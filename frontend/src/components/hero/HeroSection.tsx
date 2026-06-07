"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import Image from "next/image";
import { Sun, Moon } from "lucide-react";
import { heroSearch, heroChips, heroTitle } from "@/lib/animations";
import { useAppStore } from "@/lib/store";

interface HeroSectionProps {
  children: React.ReactNode;
  chips?: React.ReactNode;
}

/**
 * HeroSection — Full viewport immersive landing experience.
 * Background is handled via the nataraj dark/light body background images.
 * Renders the "Natya Samhita" heading image (theme-aware) above the search bar.
 */
export function HeroSection({ children, chips }: HeroSectionProps) {
  // Determine current resolved theme (dark or light) by watching the <html> class
  const [isDark, setIsDark] = useState(true);
  const updateUserSettings = useAppStore((s) => s.updateUserSettings);

  useEffect(() => {
    const root = document.documentElement;

    function checkTheme() {
      setIsDark(!root.classList.contains("light"));
    }

    // Initial check
    checkTheme();

    // Watch for class changes on <html> to catch theme toggles
    const observer = new MutationObserver(checkTheme);
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });

    return () => observer.disconnect();
  }, []);

  const toggleTheme = () => {
    updateUserSettings({ theme: isDark ? "light" : "dark" });
  };

  return (
    <section className="relative h-full w-full flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 overflow-hidden">
      {/* ── Theme toggle — top right ── */}
      <button
        onClick={toggleTheme}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
        className="absolute top-5 right-5 z-20 p-2.5 rounded-full
          bg-[var(--glass-gold)] border border-[var(--gold-royal)]/20
          text-[var(--gold-bright)] hover:bg-[var(--gold-royal)]/20
          hover:border-[var(--gold-royal)]/40 hover:scale-110
          transition-all duration-300 ease-out
          backdrop-blur-sm shadow-lg shadow-black/10
          cursor-pointer"
      >
        {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
      </button>
      <div className="hero-content-container max-w-xl sm:max-w-2xl md:max-w-4xl lg:max-w-5xl px-4 sm:px-6">

        {/* ── Calligraphic Heading Logo ── */}
        <motion.div
          variants={heroTitle}
          initial="hidden"
          animate="visible"
          className="mb-1 w-[270px] sm:w-[350px] md:w-[460px] lg:w-[540px] aspect-[1498/464] relative flex items-center justify-center"
        >
          {/* Enhanced radial gradient mask behind the heading for high visibility */}
          <div
            className={`absolute inset-x-[-15%] inset-y-[-10%] sm:inset-x-[-25%] sm:inset-y-[-20%] pointer-events-none -z-10 blur-2xl transition-all duration-500 ${isDark
              ? "bg-[radial-gradient(ellipse,rgba(8,4,0,0.95)_0%,rgba(8,4,0,0.85)_40%,rgba(8,4,0,0.4)_70%,transparent_90%)]"
              : "bg-[radial-gradient(ellipse,rgba(245,236,216,0.98)_0%,rgba(245,236,216,0.88)_40%,rgba(245,236,216,0.4)_70%,transparent_90%)]"
              }`}
          />
          <Image
            src="/Natya Samhita heading.png"
            alt="Natya Samhita"
            fill
            priority
            sizes="(max-width: 640px) 270px, (max-width: 768px) 350px, (max-width: 1024px) 460px, 540px"
            className={`object-contain z-10 opacity-100 transition-all duration-300 ${isDark
              ? "drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)] drop-shadow-[0_0_15px_rgba(184,134,11,0.25)]"
              : "drop-shadow-[0_2px_8px_rgba(42,27,14,0.25)]"
              }`}
          />
        </motion.div>

        {/* ── Search bar ── */}
        <motion.div
          variants={heroSearch}
          initial="hidden"
          animate="visible"
          className="hero-search-wrapper z-20"
        >
          {children}
        </motion.div>

        {/* Topic chips slot */}
        {chips && (
          <motion.div
            variants={heroChips}
            initial="hidden"
            animate="visible"
            className="w-full hidden sm:block"
          >
            {chips}
          </motion.div>
        )}
      </div>
    </section>
  );
}

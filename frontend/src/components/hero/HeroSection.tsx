"use client";

import { motion } from "framer-motion";
import { heroSearch, heroChips } from "@/lib/animations";

interface HeroSectionProps {
  children: React.ReactNode;
  chips?: React.ReactNode;
}

/**
 * HeroSection — Full viewport immersive landing experience.
 * Background is handled via the NS dark/light body background images.
 * Renders only the search bar, centered on the viewport.
 */
export function HeroSection({ children, chips }: HeroSectionProps) {
  return (
    <section className="relative h-full w-full flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 overflow-hidden">
      <div className="absolute top-[35%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center text-center max-w-xl sm:max-w-2xl md:max-w-4xl lg:max-w-5xl w-full px-4 sm:px-6">
        <motion.div
          variants={heroSearch}
          initial="hidden"
          animate="visible"
          className="w-full"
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

      {/* Sloka 1: Center bottom in desktop view only */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 hidden md:block text-center z-10 max-w-2xl px-4 pointer-events-none select-none">
        <p className="font-sanskrit text-lg font-medium text-[var(--gold-bright)] leading-relaxed drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
          प्रतिबोधविदितं मतममृतत्वं हि विन्दते ।<br />
          आत्मना विन्दते वीर्यं विद्यया विन्दतेऽमृतम् ॥
        </p>
      </div>
    </section>
  );
}

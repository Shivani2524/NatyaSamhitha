"use client";

import { motion } from "framer-motion";
import { SanskritParticles } from "./SanskritParticles";
import { MandalaBackground } from "./MandalaBackground";
import { heroTitle, heroSubtitle, heroSearch, heroChips } from "@/lib/animations";

interface HeroSectionProps {
  children: React.ReactNode;
  chips?: React.ReactNode;
}

/**
 * HeroSection — Full viewport immersive landing experience.
 *
 * Background layers:
 * 1. Deep maroon radial gradient (via CSS body)
 * 2. Grain texture overlay
 * 3. Rotating mandala
 * 4. Nataraja watermark
 * 5. Floating Sanskrit particles
 * 6. Warm diya glow from below
 */
export function HeroSection({ children, chips }: HeroSectionProps) {
  return (
    <section className="relative h-full w-full flex flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-12 overflow-hidden">
      {/* Layer 1: Grain texture */}
      <div className="grain-overlay absolute inset-0" />

      {/* Layer 2: Mandala */}
      <MandalaBackground />

      {/* Layer 3: Nataraja watermark */}
      <div
        className="absolute inset-0 flex items-center justify-center pointer-events-none select-none"
        aria-hidden="true"
      >
        <img
          src="/nataraja-bg.png"
          alt=""
          className="w-[580px] h-[580px] sm:w-[780px] sm:h-[780px] md:w-[930px] md:h-[930px] lg:w-[1080px] lg:h-[1080px] object-contain opacity-[0.09]"
          draggable={false}
        />
      </div>

      {/* Layer 4: Sanskrit particles removed as per user request */}

      {/* Layer 5: Diya glow from below */}
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at 50% 100%, rgba(255, 160, 60, 0.15) 0%, transparent 70%)",
        }}
        aria-hidden="true"
      />

      {/* Content */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center text-center max-w-xl sm:max-w-2xl md:max-w-4xl lg:max-w-5xl w-full px-4 sm:px-6">
          <motion.h1
            variants={heroTitle}
            initial="hidden"
            animate="visible"
            className="tracking-[0.2em] mb-4"
            style={{
              fontFamily: "'Cinzel Decorative', serif",
              fontWeight: 300,
              background: "linear-gradient(135deg, #BF953F 0%, #FCF6BA 25%, #B38728 50%, #FBF5B7 75%, #AA771C 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
              fontSize: "clamp(2.5rem, 5vw, 4.5rem)",
              filter: "drop-shadow(0 2px 4px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 20px rgba(253, 244, 180, 0.25))"
            }}
          >
            NATYA SAMHITA
          </motion.h1>

        <motion.p
          variants={heroSubtitle}
          initial="hidden"
          animate="visible"
          className="font-body text-sm sm:text-base md:text-lg text-[var(--text-cream)] mb-6 italic"
        >
          &ldquo;Explore the Wisdom of Natyam Through AI&rdquo;
        </motion.p>

        {/* Search bar slot */}
        <motion.div
          variants={heroSearch}
          initial="hidden"
          animate="visible"
          className="w-full mb-6"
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

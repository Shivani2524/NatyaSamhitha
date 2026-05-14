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
          className="w-[500px] h-[500px] sm:w-[700px] sm:h-[700px] md:w-[850px] md:h-[850px] lg:w-[1000px] lg:h-[1000px] object-contain opacity-[0.04]"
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
              fontFamily: "'Cinzel Decorative', cursive",
              fontWeight: 400,
              color: "#C9A84C",
              fontSize: "clamp(2.5rem, 5vw, 4.5rem)"
            }}
          >
            NATYA SAMHITHA
          </motion.h1>

        {/* Tagline */}
        <motion.p
          variants={heroSubtitle}
          initial="hidden"
          animate="visible"
          className="font-body text-sm sm:text-base md:text-lg text-[var(--text-cream)]/60 mb-6 italic"
        >
          &ldquo;Explore the Wisdom of Natya Shastra Through AI&rdquo;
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
            className="w-full"
          >
            {chips}
          </motion.div>
        )}
      </div>

    </section>
  );
}

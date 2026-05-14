"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Image from "next/image";

interface RasaFeedbackProps {
  queryId: string;
  onSubmit: (queryId: string, feedback: number) => Promise<void>;
}

/**
 * Like / Dislike feedback using cute Bharatanatyam dancer illustrations.
 * Happy dancer = liked, Sad dancer = needs improvement.
 */
export function RasaFeedback({ queryId, onSubmit }: RasaFeedbackProps) {
  const [selected, setSelected] = useState<"like" | "dislike" | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSelect = async (type: "like" | "dislike") => {
    if (selected || isSubmitting) return;
    setIsSubmitting(true);
    setSelected(type);
    try {
      await onSubmit(queryId, type === "like" ? 1 : -1);
    } catch {
      setSelected(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex items-center gap-3">


      {/* Buttons */}
      <div className="flex items-center justify-start gap-4">
        {/* Dislike button */}
        <motion.button
          type="button"
          onClick={() => handleSelect("dislike")}
          disabled={selected !== null}
          whileHover={!selected ? { scale: 1.05 } : {}}
          whileTap={!selected ? { scale: 0.95 } : {}}
          className={`
            relative group flex items-center gap-2
            transition-all duration-300 cursor-pointer
            focus:outline-none rounded-lg p-1
            ${
              selected === "dislike"
                ? "opacity-100"
                : selected === "like"
                  ? "opacity-20 grayscale cursor-not-allowed"
                  : "opacity-60 hover:opacity-100"
            }
          `}
          aria-label="Not helpful"
        >
          <div
            className={`
              relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden
              bg-[#4A0505]
              border border-[var(--gold-royal)]/10
              ${selected === "dislike" ? "border-[var(--bronze-temple)] shadow-[0_0_12px_rgba(139,105,20,0.2)]" : ""}
            `}
          >
            <Image
              src="/rasa-no-v2.png"
              alt="Not helpful"
              fill
              className="object-contain p-0.5 mix-blend-screen"
              sizes="40px"
            />
          </div>
        </motion.button>

        {/* Like button */}
        <motion.button
          type="button"
          onClick={() => handleSelect("like")}
          disabled={selected !== null}
          whileHover={!selected ? { scale: 1.05 } : {}}
          whileTap={!selected ? { scale: 0.95 } : {}}
          className={`
            relative group flex items-center gap-2
            transition-all duration-300 cursor-pointer
            focus:outline-none rounded-lg p-1
            ${
              selected === "like"
                ? "opacity-100"
                : selected === "dislike"
                  ? "opacity-20 grayscale cursor-not-allowed"
                  : "opacity-60 hover:opacity-100"
            }
          `}
          aria-label="Helpful"
        >
          <div
            className={`
              relative w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden
              bg-[#4A0505]
              border border-[var(--gold-royal)]/10
              ${selected === "like" ? "border-[var(--gold-bright)] shadow-[0_0_12px_rgba(201,168,76,0.2)]" : ""}
            `}
          >
            <Image
              src="/rasa-yes-v2.png"
              alt="Helpful"
              fill
              className="object-contain p-0.5 mix-blend-screen"
              sizes="40px"
            />
          </div>

        </motion.button>

      </div>
    </div>
  );
}

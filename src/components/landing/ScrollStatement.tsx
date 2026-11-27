"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "framer-motion";
import { cn } from "@/lib/utils";

/* ─────────────────────────────────────────────
   A statement that reads itself: each word
   brightens as the paragraph scrolls through
   the middle of the screen. The full text is in
   the DOM from the start, so crawlers and
   screen readers get it whole.
   ───────────────────────────────────────────── */

function Word({ word, progress, range }: { word: string; progress: MotionValue<number>; range: [number, number] }) {
  const opacity = useTransform(progress, range, [0.16, 1]);
  return (
    <motion.span style={{ opacity }} className="inline-block whitespace-pre">
      {word}
    </motion.span>
  );
}

export function ScrollStatement({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.45"] });
  const words = text.split(" ");

  return (
    <p ref={ref} className={cn("font-display text-white", className)}>
      {reduced
        ? text
        : words.map((w, i) => (
            <Word
              key={i}
              word={i < words.length - 1 ? `${w} ` : w}
              progress={scrollYProgress}
              range={[i / words.length, (i + 1) / words.length]}
            />
          ))}
    </p>
  );
}

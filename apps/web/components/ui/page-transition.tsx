"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

const prefersReducedMotion =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// cubic bezier equivalent of "easeOut"
const EASE_OUT = [0, 0, 0.58, 1] as const;

const pageVariants = {
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -4 },
};

export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <motion.div
      variants={pageVariants}
      initial={prefersReducedMotion ? false : "initial"}
      animate="animate"
      exit="exit"
      transition={{ duration: prefersReducedMotion ? 0 : 0.2, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

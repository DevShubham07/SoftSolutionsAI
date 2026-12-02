"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

/** The floating snippet settles into its panel once, when the panel scrolls into view. */
export function FloatIn({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -15% 0px" }}
      transition={{ duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] }}
      className="w-full max-w-[340px]"
    >
      {children}
    </motion.div>
  );
}

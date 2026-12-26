"use client";
import { motion } from "motion/react";

// Fades and lifts its children into view when they scroll on screen (once).
// `i` staggers items in a list.
export default function Reveal({ children, i = 0, y = 18, className = "", as = "div" }) {
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay: Math.min(i, 10) * 0.06, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}

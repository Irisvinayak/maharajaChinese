"use client";
import { motion } from "motion/react";

// The login / register card: fades and lifts in.
export default function AuthCard({ children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 220, damping: 24, delay: 0.1 }}
      className="w-full max-w-sm rounded-2xl border border-brand-gold/30 bg-brand-panel/85 p-5 shadow-card backdrop-blur-md"
    >
      {children}
    </motion.div>
  );
}

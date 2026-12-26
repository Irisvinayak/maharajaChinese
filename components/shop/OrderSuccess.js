"use client";
import { motion } from "motion/react";

// Full-screen "Order placed!" celebration shown for a moment before the tracking page opens.
export default function OrderSuccess({ billNo, takeaway }) {
  const confetti = Array.from({ length: 18 }, (_, i) => i);
  return (
    <motion.div
      role="status"
      aria-live="assertive"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-brand-black/95 px-6 text-center backdrop-blur"
    >
      {/* confetti burst */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
        {confetti.map((i) => {
          const angle = (i / confetti.length) * Math.PI * 2;
          return (
            <motion.span
              key={i}
              className={`absolute h-2.5 w-2.5 rounded-sm ${["bg-brand-gold", "bg-brand-red", "bg-brand-orange", "bg-green-500"][i % 4]}`}
              initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
              animate={{ x: Math.cos(angle) * 170, y: Math.sin(angle) * 170 + 60, opacity: 0, rotate: 360 }}
              transition={{ duration: 1.3, delay: 0.35, ease: "easeOut" }}
            />
          );
        })}
      </div>

      {/* drawn tick */}
      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 16 }} className="flex h-28 w-28 items-center justify-center rounded-full bg-green-600 shadow-[0_0_60px_rgba(22,163,74,0.6)]">
        <svg viewBox="0 0 52 52" className="h-16 w-16" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <motion.path d="M14 27 L22 35 L39 17" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3, duration: 0.45 }} />
        </svg>
      </motion.div>
      <motion.h2 initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="text-3xl font-extrabold gold-text">
        Order placed!
      </motion.h2>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="text-gray-300">
        Bill #{billNo} · {takeaway ? "We'll tell you when it's ready for pickup 🥡" : "Our kitchen is on it 🔥"}
      </motion.p>
    </motion.div>
  );
}

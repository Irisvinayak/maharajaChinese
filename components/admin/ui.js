"use client";
import { motion } from "motion/react";

// Shared, responsive building blocks for admin pages.

export const field = "w-full rounded-xl border border-white/10 bg-neutral-900 px-3 py-2 text-sm text-white outline-none transition focus:border-brand-gold/70 focus:ring-2 focus:ring-brand-gold/20";

export function PageHeader({ title, subtitle, children }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold gold-text">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

// Animated on/off switch (bigger tap target than a checkbox on phones)
export function Toggle({ checked, onChange, label, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200 disabled:opacity-50 ${checked ? "bg-green-600" : "bg-neutral-700"}`}
    >
      <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className={`h-5 w-5 rounded-full bg-white shadow ${checked ? "ml-auto" : ""}`} />
    </button>
  );
}

export function VegDot({ type }) {
  const veg = type === "veg";
  return (
    <span title={veg ? "Veg" : "Non-Veg"} className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border-2 ${veg ? "border-green-500" : "border-red-600"}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${veg ? "bg-green-500" : "bg-red-600"}`} />
    </span>
  );
}

// Card used for list items on phones
export function MobileCard({ children, className = "" }) {
  return <div className={`rounded-2xl border border-white/5 bg-brand-panel p-3 ${className}`}>{children}</div>;
}

export function Empty({ children }) {
  return <p className="rounded-2xl border border-dashed border-white/10 p-8 text-center text-gray-500">{children}</p>;
}

export function ListSkeleton({ rows = 5 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton h-16" />
      ))}
    </div>
  );
}

// Fade-up for list items, staggered by index
export const itemMotion = (i) => ({
  initial: { opacity: 0, y: 8 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.25, delay: Math.min(i, 12) * 0.03 },
});

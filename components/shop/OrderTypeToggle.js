"use client";
import { motion } from "motion/react";
import { useCart } from "@/context/CartContext";

const OPTIONS = [
  ["delivery", "🛵", "Home delivery"],
  ["takeaway", "🥡", "Takeaway"],
];

// Home delivery / Takeaway switch with a sliding highlight. The choice is kept in the cart.
export default function OrderTypeToggle({ layoutId = "order-type" }) {
  const { orderType, setOrderType } = useCart();
  return (
    <div role="radiogroup" aria-label="How do you want your order?" className="grid grid-cols-2 gap-1 rounded-2xl border border-white/10 bg-brand-ink p-1">
      {OPTIONS.map(([value, icon, label]) => {
        const active = orderType === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => setOrderType(value)}
            className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition-colors ${active ? "text-brand-black" : "text-gray-300 hover:text-white"}`}
          >
            {active && <motion.span layoutId={layoutId} transition={{ type: "spring", stiffness: 420, damping: 34 }} className="absolute inset-0 rounded-xl bg-gold-gradient" />}
            <span className="relative text-lg">{icon}</span>
            <span className="relative">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

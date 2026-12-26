"use client";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCart } from "@/context/CartContext";

export function CartIcon({ className = "h-6 w-6" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2" />
      <circle cx="10" cy="20" r="1.3" />
      <circle cx="17" cy="20" r="1.3" />
    </svg>
  );
}

// Badge pops every time the count changes (key = count re-mounts it)
export function CartBadge({ className = "" }) {
  const { count, ready } = useCart();
  return (
    <AnimatePresence>
      {ready && count > 0 && (
        <motion.span
          key={count}
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: [1.5, 1], opacity: 1 }}
          exit={{ scale: 0, opacity: 0 }}
          transition={{ duration: 0.35 }}
          className={`absolute -right-2 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-red px-1 text-[11px] font-bold text-white ring-2 ring-brand-black ${className}`}
        >
          {count}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

export default function CartLink() {
  return (
    <Link href="/cart" aria-label="Cart" id="cart-target" className="relative hidden rounded-xl p-2 text-gray-200 transition hover:bg-white/5 hover:text-brand-gold md:block">
      <CartIcon />
      <CartBadge />
    </Link>
  );
}

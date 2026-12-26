"use client";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { SHOP } from "@/lib/config";

const HEADLINE = ["Hot.", "Fresh.", "Wok-tossed."];

// Home page top: floating logo with steam, word-by-word headline, shining "Order Now".
export default function HomeHero({ promise }) {
  return (
    <section className="relative flex flex-col items-center gap-5 pb-6 pt-4 text-center">
      {/* Logo with rising steam */}
      <motion.div
        initial={{ scale: 0.6, opacity: 0, rotate: -12 }}
        animate={{ scale: 1, opacity: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 160, damping: 14 }}
        className="relative"
      >
        <div aria-hidden="true" className="pointer-events-none absolute -top-6 left-1/2 flex -translate-x-1/2 gap-3">
          {[0, 0.8, 1.6].map((d) => (
            <span key={d} className="block h-10 w-3 rounded-full bg-white/25 blur-[6px] animate-steam" style={{ animationDelay: `${d}s` }} />
          ))}
        </div>
        <div className="animate-float">
          <Image src={SHOP.logo} alt={SHOP.name} width={170} height={170} priority className="drop-shadow-[0_0_35px_rgba(212,160,23,0.45)]" />
        </div>
      </motion.div>

      {/* Headline word by word */}
      <h1 className="text-4xl font-extrabold leading-tight sm:text-5xl">
        {HEADLINE.map((w, i) => (
          <motion.span
            key={w}
            className={`mr-2 inline-block ${i === 2 ? "gold-text" : "text-white"}`}
            initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.25 + i * 0.18, duration: 0.5 }}
          >
            {w}
          </motion.span>
        ))}
      </h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.85 }} className="-mt-2 text-sm uppercase tracking-[0.25em] text-gray-400">
        {SHOP.name} · Karanjade
      </motion.p>

      {/* Delivery promise strip */}
      <motion.p
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1 }}
        className="animate-pulse-soft rounded-full border border-brand-gold/40 bg-brand-gold/10 px-4 py-1.5 text-sm text-brand-gold"
      >
        🛵 {promise}
      </motion.p>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="flex flex-wrap justify-center gap-3">
        <Link href="/menu" className="btn-primary btn-shine px-8 py-3 text-base">Order Now →</Link>
        <a href={`tel:${SHOP.phones[0]}`} className="btn-ghost px-6 py-3">📞 Call</a>
        <a href={`https://wa.me/${SHOP.whatsapp}`} target="_blank" rel="noreferrer" className="btn border border-green-600/60 px-6 py-3 text-green-400 hover:-translate-y-0.5 hover:bg-green-900/20">💬 WhatsApp</a>
      </motion.div>
    </section>
  );
}

"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { motion } from "motion/react";
import { SHOP } from "@/lib/config";
import CartLink from "./CartLink";

const NAV = [
  ["/", "Home"],
  ["/menu", "Menu"],
  ["/orders", "My Orders"],
];

export const isActive = (pathname, href) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

export default function Header() {
  const pathname = usePathname();
  const { data: session, status } = useSession();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <motion.header
      initial={{ y: -64, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled ? "border-b border-brand-gold/25 bg-brand-black/80 shadow-card backdrop-blur-xl" : "border-b border-transparent bg-brand-black/30 backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <Link href="/" className="group flex items-center gap-2.5">
          <motion.span whileHover={{ rotate: -8, scale: 1.06 }} whileTap={{ scale: 0.94 }} className="block">
            <Image src={SHOP.logo} alt={SHOP.name} width={44} height={44} priority className="drop-shadow-[0_0_12px_rgba(212,160,23,0.35)]" />
          </motion.span>
          <span className="leading-tight">
            <span className="block text-lg font-extrabold gold-text">Maharaja</span>
            <span className="block text-[11px] uppercase tracking-[0.2em] text-gray-400">Chinese Food Court</span>
          </span>
        </Link>

        {/* Desktop links with a sliding gold underline */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map(([href, label]) => {
            const active = isActive(pathname, href);
            return (
              <Link key={href} href={href} className={`relative rounded-lg px-3 py-2 text-sm font-medium transition-colors ${active ? "text-brand-gold" : "text-gray-300 hover:text-white"}`}>
                {label}
                {active && <motion.span layoutId="nav-underline" className="absolute inset-x-2 -bottom-0.5 h-0.5 rounded-full bg-gold-gradient" />}
              </Link>
            );
          })}
          {session?.user?.role === "admin" && (
            <Link href="/admin" className="rounded-lg px-3 py-2 text-sm font-medium text-brand-orange hover:text-white">Admin</Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <CartLink />
          {status === "loading" ? (
            <span className="skeleton h-9 w-20" />
          ) : session ? (
            <div className="hidden items-center gap-2 md:flex">
              <Link href="/profile" title="Profile" className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-gradient font-bold text-brand-black transition hover:scale-105">
                {(session.user.name || "U").charAt(0).toUpperCase()}
              </Link>
              <button onClick={() => signOut({ callbackUrl: "/" })} className="rounded-lg px-2 py-1 text-sm text-gray-400 transition hover:text-white">
                Logout
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn-gold btn-shine px-4 py-1.5 text-sm">Login</Link>
          )}
          {session?.user?.role === "admin" && (
            <Link href="/admin" className="rounded-lg border border-brand-orange/50 px-2.5 py-1 text-xs font-semibold text-brand-orange md:hidden">Admin</Link>
          )}
        </div>
      </div>
    </motion.header>
  );
}

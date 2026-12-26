"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { motion } from "motion/react";
import { CartIcon, CartBadge } from "./CartLink";
import { isActive } from "./Header";

const Icon = {
  home: (c) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={c}><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /></svg>
  ),
  menu: (c) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={c}><path d="M4 11h16a8 8 0 0 1-16 0Z" /><path d="M8 4l3 7M16 4l-3 7" /></svg>
  ),
  orders: (c) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={c}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>
  ),
  user: (c) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={c}><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>
  ),
};

// Bottom tab bar on phones (hidden on bigger screens)
export default function MobileNav() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const items = [
    { href: "/", label: "Home", icon: Icon.home },
    { href: "/menu", label: "Menu", icon: Icon.menu },
    { href: "/cart", label: "Cart", icon: (c) => <CartIcon className={c} />, badge: true },
    { href: "/orders", label: "Orders", icon: Icon.orders },
    { href: session ? "/profile" : "/login", label: session ? "Account" : "Login", icon: Icon.user },
  ];

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-gold/20 bg-brand-black/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5">
        {items.map((it) => {
          const active = isActive(pathname, it.href);
          return (
            <li key={it.label}>
              <Link href={it.href} id={it.badge ? "cart-target-mobile" : undefined} className="relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium">
                {active && (
                  <motion.span layoutId="mobile-nav-pill" transition={{ type: "spring", stiffness: 380, damping: 30 }} className="absolute inset-x-3 top-1 bottom-1 rounded-2xl bg-brand-gold/15" />
                )}
                <motion.span whileTap={{ scale: 0.8 }} className={`relative ${active ? "text-brand-gold" : "text-gray-400"}`}>
                  {it.icon("h-6 w-6")}
                  {it.badge && <CartBadge />}
                </motion.span>
                <span className={`relative ${active ? "text-brand-gold" : "text-gray-500"}`}>{it.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

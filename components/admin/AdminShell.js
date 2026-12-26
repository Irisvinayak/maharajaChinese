"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { AnimatePresence, motion } from "motion/react";
import { SHOP } from "@/lib/config";
import AnimatedBackground from "@/components/ui/AnimatedBackground";
import ShopToggle from "@/components/admin/ShopToggle";
import useNewCustomers from "@/components/admin/useNewCustomers";

const ic = (d) => (c) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={c}>{d}</svg>
);
const LINKS = [
  ["/admin", "Dashboard", ic(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>)],
  ["/admin/orders", "Live Orders", ic(<><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8" /><path d="M10 21a2 2 0 0 0 4 0" /></>)],
  ["/admin/dine", "Dine-in Billing", ic(<><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h3" /></>)],
  ["/admin/orders/today", "Daily Report", ic(<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>)],
  ["/admin/inventory", "Inventory", ic(<><path d="M4 11h16a8 8 0 0 1-16 0Z" /><path d="M8 4l3 7M16 4l-3 7" /></>)],
  ["/admin/stock", "Kitchen Stock", ic(<><path d="M5 8h14l-1.5 12h-11z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>)],
  ["/admin/coupons", "Coupons", ic(<><path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" /><path d="M14 5v14" strokeDasharray="2 2" /></>)],
  ["/admin/customers", "Customers", ic(<><circle cx="9" cy="8" r="3.5" /><path d="M2 20a7 7 0 0 1 14 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 13.5a6 6 0 0 1 4 6.5" /></>)],
  ["/admin/settings", "Settings", ic(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>)],
];

// "/admin/orders" must not light up on "/admin/orders/today": pick the longest matching link
function activeHref(pathname) {
  return LINKS.map(([h]) => h)
    .filter((h) => pathname === h || pathname.startsWith(h + "/"))
    .sort((a, b) => b.length - a.length)[0];
}

function NavList({ pathname, onNavigate, layoutKey, badges = {} }) {
  const current = activeHref(pathname);
  return (
    <ul className="space-y-1">
      {LINKS.map(([href, label, icon]) => {
        const active = href === current;
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${active ? "text-brand-black" : "text-gray-300 hover:bg-white/5 hover:text-white"}`}
            >
              {active && <motion.span layoutId={layoutKey} transition={{ type: "spring", stiffness: 400, damping: 32 }} className="absolute inset-0 rounded-xl bg-gold-gradient" />}
              <span className="relative">{icon("h-5 w-5")}</span>
              <span className="relative">{label}</span>
              {badges[href] > 0 && (
                <span className="relative ml-auto rounded-full bg-brand-red px-2 py-0.5 text-[11px] font-bold text-white" title="New sign-ups">
                  {badges[href]} new
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Brand() {
  return (
    <Link href="/admin" className="flex items-center gap-2.5">
      <Image src={SHOP.logo} alt="" width={38} height={38} />
      <span className="leading-tight">
        <span className="block font-extrabold gold-text">Maharaja</span>
        <span className="block text-[10px] uppercase tracking-[0.2em] text-gray-500">Admin panel</span>
      </span>
    </Link>
  );
}

function Footer() {
  return (
    <div className="space-y-1 border-t border-white/5 pt-3 text-sm">
      <Link href="/" className="block rounded-lg px-3 py-2 text-gray-400 hover:bg-white/5 hover:text-white">← View shop</Link>
      <button onClick={() => signOut({ callbackUrl: "/" })} className="block w-full rounded-lg px-3 py-2 text-left text-gray-400 hover:bg-white/5 hover:text-red-400">Logout</button>
    </div>
  );
}

export default function AdminShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const newCustomers = useNewCustomers(() => router.push("/admin/customers"));
  const badges = { "/admin/customers": newCustomers };
  const closeRef = useRef(null);
  const title = LINKS.find(([h]) => h === activeHref(pathname))?.[1] || "Admin";

  useEffect(() => setOpen(false), [pathname]); // close the drawer after navigating
  // Drawer: Escape closes it, and focus moves into it while it is open
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => closeRef.current?.focus(), 50);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(t);
    };
  }, [open]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <div className="relative min-h-screen lg:flex">
      <AnimatedBackground variant="admin" />
      {/* Desktop sidebar */}
      <aside className="sticky top-0 z-10 hidden h-screen w-64 shrink-0 flex-col gap-6 border-r border-white/5 bg-brand-ink/90 p-4 backdrop-blur-md lg:flex">
        <Brand />
        <ShopToggle />
        <nav className="flex-1 overflow-y-auto"><NavList pathname={pathname} layoutKey="admin-nav-desktop" badges={badges} /></nav>
        <Footer />
      </aside>

      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-white/5 bg-brand-black/85 px-4 py-2.5 backdrop-blur-xl lg:hidden">
        <button aria-label="Open menu" onClick={() => setOpen(true)} className="relative rounded-lg p-2 text-gray-200 hover:bg-white/5">
          {newCustomers > 0 && <span className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-brand-red" />}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="h-6 w-6"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
        </button>
        <span className="font-semibold">{title}</span>
        <span className="ml-auto"><ShopToggle compact /></span>
        <Link href="/admin/orders" className=" rounded-lg border border-brand-orange/50 px-3 py-1 text-xs font-semibold text-brand-orange">Live</Link>
      </header>

      {/* Slide-in drawer */}
      <AnimatePresence>
        {open && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Admin menu"
              className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col gap-6 border-r border-brand-gold/20 bg-brand-ink p-4 shadow-2xl lg:hidden"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", stiffness: 340, damping: 34 }}
            >
              <div className="flex items-center justify-between">
                <Brand />
                <button ref={closeRef} aria-label="Close menu" onClick={() => setOpen(false)} className="rounded-lg p-2 text-gray-400 hover:bg-white/5">✕</button>
              </div>
              <nav className="flex-1 overflow-y-auto"><NavList pathname={pathname} onNavigate={() => setOpen(false)} layoutKey="admin-nav-mobile" badges={badges} /></nav>
              <Footer />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <main className="relative z-10 min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
          {children}
        </motion.div>
      </main>
    </div>
  );
}

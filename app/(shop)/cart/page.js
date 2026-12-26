"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "motion/react";
import { useCart } from "@/context/CartContext";
import usePricedCart from "@/lib/usePricedCart";
import Totals from "@/components/shop/Totals";
import OrderTypeToggle from "@/components/shop/OrderTypeToggle";

export default function CartPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { setQty, remove, couponCode, setCouponCode, ready, orderType } = useCart();
  const { priced, loading, error, retry, couponNotice, items } = usePricedCart();
  const [code, setCode] = useState("");

  if (!ready) return <div className="mx-auto max-w-2xl space-y-3"><div className="skeleton h-8 w-40" /><div className="skeleton h-24" /><div className="skeleton h-24" /></div>;
  if (items.length === 0) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="py-16 text-center">
        <motion.p animate={{ rotate: [0, -10, 10, -6, 0] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 2 }} className="mb-3 inline-block text-6xl">🥡</motion.p>
        <p className="mb-5 text-gray-300">Your cart is empty.</p>
        <Link href="/menu" className="btn-primary btn-shine px-6 py-3">Browse menu</Link>
      </motion.div>
    );
  }

  const lineByKey = new Map((priced?.lines || []).map((l) => [l.key, l]));
  const issueKeys = new Set((priced?.issues || []).map((i) => i.key));
  const remaining = priced ? Math.max(0, priced.freeDeliveryMin - priced.subtotal) : 0;
  // The "free delivery" hint only makes sense for delivery when a fee is actually charged
  const showDeliveryHint = priced && orderType === "delivery" && priced.deliveryFeeSetting > 0;
  const progress = priced ? Math.min(100, (priced.subtotal / priced.freeDeliveryMin) * 100) : 0;
  const canCheckout = priced && !loading && priced.issues.length === 0 && priced.shopOpen;

  function applyCoupon(e) {
    e.preventDefault();
    if (!session) return toast.error("Login to apply a coupon");
    setCouponCode(code.trim().toUpperCase());
    setCode("");
  }

  return (
    <div className="mx-auto max-w-2xl pb-24 md:pb-0">
      <h1 className="mb-4 text-2xl font-bold gold-text">Your cart</h1>
      <div className="mb-4">
        <OrderTypeToggle layoutId="cart-order-type" />
      </div>

      <ul className="space-y-3">
        <AnimatePresence initial={false}>
          {items.map((i) => {
            const line = lineByKey.get(i.key);
            const bad = issueKeys.has(i.key);
            return (
              <motion.li
                key={i.key}
                layout
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 60, height: 0, marginTop: 0, paddingTop: 0, paddingBottom: 0 }}
                transition={{ type: "spring", stiffness: 320, damping: 30 }}
                className={`overflow-hidden rounded-2xl border p-3 ${bad ? "border-red-700 bg-red-950/30" : "border-white/5 bg-brand-panel/90"}`}
              >
                <div className="flex justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <span className={`mt-1 flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border-2 ${i.type === "veg" ? "border-green-500" : "border-red-600"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${i.type === "veg" ? "bg-green-500" : "bg-red-600"}`} />
                    </span>
                    <div>
                      <p className="font-semibold">{i.name} <span className="text-sm text-gray-400">({i.variant})</span></p>
                      {bad && <p className="text-sm text-red-400">{priced.issues.find((x) => x.key === i.key)?.message}</p>}
                    </div>
                  </div>
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.p key={line?.lineTotal ?? "…"} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 8, opacity: 0 }} className="font-semibold">
                      {line ? `₹${line.lineTotal}` : "…"}
                    </motion.p>
                  </AnimatePresence>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <div className="flex items-center rounded-xl border border-white/10 bg-black/30">
                    <button aria-label={`Decrease ${i.name}`} onClick={() => setQty(i.key, i.qty - 1)} className="h-10 w-10 text-lg active:scale-90">−</button>
                    <AnimatePresence mode="popLayout" initial={false}>
                      <motion.span key={i.qty} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-7 text-center font-semibold" aria-live="polite">{i.qty}</motion.span>
                    </AnimatePresence>
                    <button aria-label={`Increase ${i.name}`} onClick={() => setQty(i.key, i.qty + 1)} className="h-10 w-10 text-lg active:scale-90">+</button>
                  </div>
                  <button onClick={() => remove(i.key)} className="px-2 py-2 text-sm text-red-400 transition hover:text-red-300">🗑 Remove</button>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-red-800 bg-red-900/30 p-3 text-center text-sm text-red-300">
          {error}. <button onClick={retry} className="font-semibold underline">Try again</button>
        </div>
      )}

      {priced && (
        <>
          {showDeliveryHint && (
            <div className="mt-4 rounded-2xl border border-white/5 bg-brand-panel/90 p-3">
              <p className={`mb-2 text-center text-sm ${remaining > 0 ? "text-brand-orange" : "text-green-400"}`}>
                {remaining > 0 ? `Add ₹${remaining} more for free delivery` : "🎉 You get free delivery!"}
              </p>
              <div className="h-2 overflow-hidden rounded-full bg-white/10">
                <motion.div initial={false} animate={{ width: `${progress}%` }} transition={{ type: "spring", stiffness: 120, damping: 20 }} className={`h-full rounded-full ${remaining > 0 ? "bg-gold-gradient" : "bg-green-500"}`} />
              </div>
            </div>
          )}

          <div className="mt-4 rounded-2xl border border-white/5 bg-brand-panel/90 p-3">
            <AnimatePresence mode="wait" initial={false}>
              {couponCode && priced.coupon ? (
                <motion.div key="applied" initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: "spring", stiffness: 400, damping: 18 }} className="flex items-center justify-between text-sm">
                  <span className="text-green-400">🎉 Coupon <b>{priced.coupon.code}</b> applied · you save ₹{priced.discount}</span>
                  <button onClick={() => setCouponCode("")} className="text-red-400">Remove</button>
                </motion.div>
              ) : (
                <motion.form key={`form-${couponNotice}`} onSubmit={applyCoupon} className={`flex gap-2 ${couponNotice ? "animate-shake" : ""}`}>
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Coupon code" aria-label="Coupon code" className="min-w-0 flex-1 rounded-xl border border-white/10 bg-neutral-900 px-3 py-2 uppercase outline-none focus:border-brand-gold" />
                  <button className="btn-gold px-4 py-2 text-sm">Apply</button>
                </motion.form>
              )}
            </AnimatePresence>
            {(priced.couponError || couponNotice) && <p role="alert" className="mt-2 text-sm text-red-400">{priced.couponError || couponNotice}</p>}
          </div>

          <div className="mt-4 rounded-2xl border border-white/5 bg-brand-panel/90 p-3">
            <Totals p={priced} />
          </div>

          {!priced.shopOpen && <p className="mt-3 text-center text-red-400">The shop is closed right now.</p>}
          {priced.issues.length > 0 && <p className="mt-3 text-center text-sm text-red-400">Remove unavailable items to continue.</p>}

          {/* Desktop button */}
          <button
            type="button"
            disabled={!canCheckout}
            onClick={() => router.push("/checkout")}
            className="btn-primary btn-shine mt-4 hidden w-full py-3 md:flex"
          >
            Proceed to checkout · ₹{priced.total}
          </button>

          {/* Phones: total + checkout stay visible above the bottom tab bar */}
          <motion.div initial={{ y: 80 }} animate={{ y: 0 }} className="fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-30 border-t border-brand-gold/20 bg-brand-black/95 px-4 py-3 backdrop-blur-xl md:hidden">
            <div className="mx-auto flex max-w-2xl items-center gap-3">
              <div className="leading-tight">
                <p className="text-xs text-gray-400">Total</p>
                <p className="text-lg font-bold text-brand-gold">₹{priced.total}</p>
              </div>
              <button type="button" disabled={!canCheckout} onClick={() => router.push("/checkout")} className="btn-primary flex-1 py-3">
                Checkout →
              </button>
            </div>
          </motion.div>
        </>
      )}
    </div>
  );
}

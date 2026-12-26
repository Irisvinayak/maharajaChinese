"use client";
import { useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "motion/react";
import { flyToCart } from "@/lib/flyToCart";

export const isSoldOut = (item) => !item.isAvailable || item.stockCount === 0;

export default function DishCard({ item, onAdd }) {
  const [variantIdx, setVariantIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const addRef = useRef(null);
  const soldOut = isSoldOut(item);
  const variant = item.variants[variantIdx] || item.variants[0];
  const veg = item.type === "veg";

  function add() {
    onAdd?.({ item, variant: variant.label, qty });
    flyToCart(addRef.current, item.image);
    setQty(1);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  }

  return (
    <motion.div
      whileHover={soldOut ? undefined : { y: -6 }}
      transition={{ type: "spring", stiffness: 300, damping: 22 }}
      className={`group flex h-full flex-col overflow-hidden rounded-2xl border border-white/5 bg-brand-panel/90 shadow-card backdrop-blur-sm transition-shadow hover:shadow-gold ${soldOut ? "opacity-70" : ""}`}
    >
      <div className="relative h-40 w-full overflow-hidden bg-neutral-800">
        {item.image ? (
          <Image src={item.image} alt={item.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover transition duration-500 group-hover:scale-110" />
        ) : (
          <div className="flex h-full items-center justify-center text-5xl">🍜</div>
        )}
        <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <span
          title={veg ? "Veg" : "Non-Veg"}
          className={`absolute left-2 top-2 flex h-5 w-5 items-center justify-center rounded-sm border-2 bg-white/90 ${veg ? "border-green-600" : "border-red-600"}`}
        >
          <span className={`h-2 w-2 rounded-full ${veg ? "bg-green-600" : "bg-red-600"}`} />
        </span>
        <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px] text-gray-200">{item.category}</span>
        {soldOut && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/65">
            <span className="-rotate-6 rounded-lg border-2 border-red-500 px-3 py-1 text-lg font-extrabold uppercase tracking-wider text-red-400">Sold out</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="font-semibold leading-tight">{item.name}</h3>

        {item.variants.length > 1 ? (
          <div className="relative grid grid-cols-2 gap-1 rounded-xl bg-black/40 p-1">
            {item.variants.map((v, i) => (
              <button
                key={v.label}
                type="button"
                disabled={soldOut}
                onClick={() => setVariantIdx(i)}
                aria-pressed={i === variantIdx}
                className={`relative rounded-lg px-2 py-1.5 text-sm transition-colors ${i === variantIdx ? "font-semibold text-brand-black" : "text-gray-300"}`}
              >
                {i === variantIdx && <motion.span layoutId={`size-${item._id}`} transition={{ type: "spring", stiffness: 500, damping: 35 }} className="absolute inset-0 rounded-lg bg-gold-gradient" />}
                <span className="relative">{v.label} ₹{v.price}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-gray-400">{variant.label}</p>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={variant.price * qty} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 10, opacity: 0 }} className="text-xl font-bold text-brand-gold">
              ₹{variant.price * qty}
            </motion.span>
          </AnimatePresence>
          {soldOut ? (
            <span className="text-sm text-gray-400">Unavailable</span>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-xl border border-white/10 bg-black/30">
                <button type="button" aria-label={`Fewer ${item.name}`} onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-9 w-9 text-lg active:scale-90">−</button>
                <span className="w-6 text-center" aria-live="polite">{qty}</span>
                <button type="button" aria-label={`More ${item.name}`} onClick={() => setQty((q) => Math.min(20, q + 1))} className="h-9 w-9 text-lg active:scale-90">+</button>
              </div>
              <motion.button
                ref={addRef}
                type="button"
                onClick={add}
                whileTap={{ scale: 0.9 }}
                aria-label={`Add ${item.name} to cart`}
                className={`relative min-w-[72px] overflow-hidden rounded-xl px-4 py-2 font-semibold text-white transition-colors ${added ? "bg-green-600" : "bg-red-gradient hover:brightness-110"}`}
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={added ? "added" : "add"} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.18 }} className="block">
                    {added ? "✓ Added" : "Add"}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

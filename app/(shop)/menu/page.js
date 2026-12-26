"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "motion/react";
import DishCard from "@/components/shop/DishCard";
import { api } from "@/lib/fetcher";
import { useCart } from "@/context/CartContext";
import { CATEGORIES } from "@/lib/validators";

const TYPES = [
  ["", "All"],
  ["veg", "Veg"],
  ["nonveg", "Non-Veg"],
];

function MenuView() {
  const params = useSearchParams();
  const cart = useCart();
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  // Filters can come from the address, e.g. /menu?category=Starters or /menu?type=veg (links on the home page)
  const typeFromUrl = () => (["veg", "nonveg"].includes(params.get("type")) ? params.get("type") : "");
  const categoryFromUrl = () => (CATEGORIES.includes(params.get("category")) ? params.get("category") : "");
  const [type, setType] = useState(typeFromUrl);
  const [category, setCategory] = useState(categoryFromUrl);
  useEffect(() => {
    setType(typeFromUrl());
    setCategory(categoryFromUrl());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("default");

  useEffect(() => {
    api("/api/menu").then((m) => {
      if (m.success) setItems(m.data);
      else setError(m.error || "Could not load the menu");
    });
  }, []);

  const shown = useMemo(() => {
    if (!items) return [];
    const s = search.trim().toLowerCase();
    const minPrice = (i) => Math.min(...i.variants.map((v) => v.price));
    const list = items.filter(
      (i) => (!type || i.type === type) && (!category || i.category === category) && (!s || i.name.toLowerCase().includes(s))
    );
    if (sort === "price-asc") list.sort((a, b) => minPrice(a) - minPrice(b));
    else if (sort === "price-desc") list.sort((a, b) => minPrice(b) - minPrice(a));
    else if (sort === "name") list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [items, type, category, search, sort]);

  function onAdd({ item, variant, qty }) {
    cart.add({ menuItemId: item._id, name: item.name, type: item.type, variant, qty });
    toast.success(`Added ${qty} × ${item.name}`);
  }

  return (
    <div>
      <motion.h1 initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="mb-3 text-3xl font-extrabold gold-text">Our Menu</motion.h1>

      {/* Filters stay at the top while scrolling (below the header) */}
      <div className="sticky top-[65px] z-20 -mx-4 mb-5 space-y-3 border-b border-white/5 bg-brand-black/80 px-4 py-3 backdrop-blur-xl">
        {/* Veg / Non-Veg / All with a sliding highlight */}
        <div role="radiogroup" aria-label="Veg or non-veg" className="grid max-w-sm grid-cols-3 gap-1 rounded-2xl bg-brand-ink p-1">
          {TYPES.map(([v, label]) => {
            const active = type === v;
            return (
              <button key={v} role="radio" aria-checked={active} onClick={() => setType(v)} className={`relative flex items-center justify-center gap-1.5 rounded-xl py-2 text-sm font-semibold transition-colors ${active ? "text-brand-black" : "text-gray-300"}`}>
                {active && <motion.span layoutId="menu-type" transition={{ type: "spring", stiffness: 450, damping: 34 }} className={`absolute inset-0 rounded-xl ${v === "veg" ? "bg-green-500" : v === "nonveg" ? "bg-red-500" : "bg-gold-gradient"}`} />}
                {v && <span className={`relative h-2.5 w-2.5 rounded-full ${active ? "bg-brand-black" : v === "veg" ? "bg-green-500" : "bg-red-500"}`} />}
                <span className="relative">{label}</span>
              </button>
            );
          })}
        </div>

        {/* Category tabs with a gliding underline */}
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {[["", "All items"], ...CATEGORIES.map((c) => [c, c])].map(([c, label]) => {
            const active = category === c;
            return (
              <button key={label} onClick={() => setCategory(c)} className={`relative whitespace-nowrap px-3 pb-2 pt-1 text-sm font-medium transition-colors ${active ? "text-brand-gold" : "text-gray-400 hover:text-white"}`}>
                {label}
                {active && <motion.span layoutId="menu-category" transition={{ type: "spring", stiffness: 450, damping: 34 }} className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-gold-gradient" />}
              </button>
            );
          })}
        </div>

        <div className="flex gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search dishes"
            aria-label="Search dishes"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-neutral-900 px-3 py-2 outline-none transition focus:border-brand-gold focus:ring-2 focus:ring-brand-gold/20"
          />
          <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort dishes" className="rounded-xl border border-white/10 bg-neutral-900 px-2">
            <option value="default">Sort</option>
            <option value="price-asc">Price ↑</option>
            <option value="price-desc">Price ↓</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
      </div>

      {error ? (
        <p className="text-red-500">{error}</p>
      ) : !items ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-72" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="py-16 text-center">
          <p className="mb-2 text-5xl">🥢</p>
          <p className="text-gray-400">No dishes match your search.</p>
          <button onClick={() => { setSearch(""); setCategory(""); setType(""); }} className="mt-3 text-sm text-brand-gold underline">Clear filters</button>
        </motion.div>
      ) : (
        <>
          <p className="mb-3 text-xs text-gray-500">{shown.length} dish{shown.length === 1 ? "" : "es"}</p>
          <motion.div layout className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {shown.map((item, i) => (
                <motion.div
                  key={item._id}
                  layout
                  initial={{ opacity: 0, y: 24, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.3, delay: Math.min(i, 8) * 0.04 }}
                >
                  <DishCard item={item} onAdd={onAdd} />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        </>
      )}
    </div>
  );
}

export default function MenuPage() {
  return (
    <Suspense>
      <MenuView />
    </Suspense>
  );
}

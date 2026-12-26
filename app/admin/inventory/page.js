"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import toast from "react-hot-toast";
import { motion } from "motion/react";
import { api } from "@/lib/fetcher";
import { CATEGORIES } from "@/lib/validators";
import { PageHeader, Toggle, VegDot, MobileCard, Empty, ListSkeleton, field, itemMotion } from "@/components/admin/ui";
import { confirmPopup } from "@/lib/popup";

function StockInput({ item, onSave }) {
  return (
    <input
      type="number"
      min="0"
      inputMode="numeric"
      defaultValue={item.stockCount ?? ""}
      placeholder="∞"
      key={`${item._id}-${item.stockCount}`}
      aria-label={`Stock for ${item.name}`}
      onBlur={(e) => {
        const v = e.target.value === "" ? null : Number(e.target.value);
        if (v !== (item.stockCount ?? null)) onSave({ stockCount: v });
      }}
      className={`${field} w-20 text-center`}
    />
  );
}

const prices = (i) => i.variants.map((v) => `${v.label} ₹${v.price}`).join(" · ");
const soldOut = (i) => !i.isAvailable || i.stockCount === 0;

export default function InventoryPage() {
  const [items, setItems] = useState(null);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [category, setCategory] = useState("");

  const load = useCallback(async () => {
    const r = await api("/api/menu");
    if (r.success) setItems(r.data);
    else toast.error(r.error);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const shown = useMemo(() => {
    if (!items) return [];
    const s = search.trim().toLowerCase();
    return items.filter((i) => (!type || i.type === type) && (!category || i.category === category) && (!s || i.name.toLowerCase().includes(s)));
  }, [items, search, type, category]);

  function patchLocal(id, patch) {
    setItems((list) => list.map((i) => (i._id === id ? { ...i, ...patch } : i)));
  }

  // Turning a dish ON while its stock is 0 would still show "Sold out" to customers: offer to clear the stock limit
  async function setAvailable(item, on) {
    if (on && item.stockCount === 0) {
      const unlimited = await confirmPopup({
        title: `${item.name} has 0 portions left`,
        text: "Customers will still see Sold out. Remove the stock limit so it can be ordered again? (You can type a number in Stock instead.)",
        confirmText: "Yes, make it orderable",
        cancelText: "Only switch on",
      });
      if (unlimited) return update(item._id, { isAvailable: true, stockCount: null });
      toast("Still sold out until you set Stock above 0", { icon: "⚠️" });
    }
    return update(item._id, { isAvailable: on });
  }

  async function update(id, body) {
    const r = await api(`/api/menu/${id}/availability`, { method: "PATCH", body });
    if (r.success) patchLocal(id, r.data);
    else toast.error(r.error);
  }

  async function remove(item) {
    if (!(await confirmPopup({ title: `Delete "${item.name}"?`, confirmText: "Delete", cancelText: "Keep", danger: true }))) return;
    const r = await api(`/api/menu/${item._id}`, { method: "DELETE" });
    if (r.success) {
      setItems((l) => l.filter((i) => i._id !== item._id));
      toast.success("Deleted");
    } else toast.error(r.error);
  }

  const outCount = (items || []).filter(soldOut).length;

  return (
    <div>
      <PageHeader title="Inventory" subtitle={items ? `${items.length} dishes · ${outCount} unavailable` : " "}>
        <a href="/api/export/inventory" className="btn-ghost px-4 py-2 text-sm">⬇ CSV</a>
        <Link href="/admin/menu/new" className="btn-primary px-4 py-2 text-sm">+ Add dish</Link>
      </PageHeader>

      {/* Filters: one column on phones, one row on larger screens */}
      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-[1fr_auto_auto]">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Search dish" className={`${field} col-span-2 md:col-span-1`} />
        <select value={type} onChange={(e) => setType(e.target.value)} className={field}>
          <option value="">All types</option>
          <option value="veg">Veg</option>
          <option value="nonveg">Non-Veg</option>
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>

      {!items ? (
        <ListSkeleton rows={8} />
      ) : shown.length === 0 ? (
        <Empty>No dishes found.</Empty>
      ) : (
        <>
          {/* Phones: cards */}
          <div className="space-y-2 md:hidden">
            {shown.map((i, idx) => (
              <motion.div key={i._id} {...itemMotion(idx)}>
                <MobileCard className={soldOut(i) ? "opacity-70" : ""}>
                  <div className="flex gap-3">
                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-neutral-800">
                      {i.image && <Image src={i.image} alt="" fill sizes="56px" className="object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <VegDot type={i.type} />
                        <p className="truncate font-semibold">{i.name}</p>
                      </div>
                      <p className="text-xs text-gray-500">{i.category}</p>
                      <p className="text-sm text-brand-gold">{prices(i)}</p>
                    </div>
                    <Toggle checked={i.isAvailable} onChange={(v) => setAvailable(i, v)} label={`${i.name} available`} />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3 text-sm">
                    <label className="flex items-center gap-2 text-gray-400">
                      Stock <StockInput item={i} onSave={(b) => update(i._id, b)} />
                    </label>
                    <div className="flex gap-4">
                      <Link href={`/admin/menu/${i._id}`} className="font-medium text-brand-gold">Edit</Link>
                      <button onClick={() => remove(i)} className="font-medium text-red-500">Delete</button>
                    </div>
                  </div>
                </MobileCard>
              </motion.div>
            ))}
          </div>

          {/* Tablets and desktop: table */}
          <div className="hidden overflow-hidden rounded-2xl border border-white/5 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-brand-ink text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="p-3">Dish</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Prices</th>
                  <th className="p-3 text-center">Stock</th>
                  <th className="p-3 text-center">Available</th>
                  <th className="p-3" />
                </tr>
              </thead>
              <tbody>
                {shown.map((i) => (
                  <tr key={i._id} className={`border-t border-white/5 transition-colors hover:bg-white/[0.03] ${soldOut(i) ? "opacity-70" : ""}`}>
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-neutral-800">
                          {i.image && <Image src={i.image} alt="" fill sizes="40px" className="object-cover" />}
                        </div>
                        <VegDot type={i.type} />
                        <span className="font-medium">{i.name}</span>
                      </div>
                    </td>
                    <td className="p-3 text-gray-400">{i.category}</td>
                    <td className="p-3 text-brand-gold">{prices(i)}</td>
                    <td className="p-3 text-center"><StockInput item={i} onSave={(b) => update(i._id, b)} /></td>
                    <td className="p-3 text-center"><Toggle checked={i.isAvailable} onChange={(v) => setAvailable(i, v)} label={`${i.name} available`} /></td>
                    <td className="space-x-4 whitespace-nowrap p-3 text-right">
                      <Link href={`/admin/menu/${i._id}`} className="font-medium text-brand-gold hover:underline">Edit</Link>
                      <button onClick={() => remove(i)} className="font-medium text-red-500 hover:underline">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

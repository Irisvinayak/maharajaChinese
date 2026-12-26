"use client";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { motion } from "motion/react";
import { api } from "@/lib/fetcher";
import { STOCK_CATEGORIES, STOCK_UNITS, STARTER_ITEMS, stockStatus } from "@/lib/stock";
import { PageHeader, Toggle, MobileCard, Empty, ListSkeleton, field, itemMotion } from "@/components/admin/ui";
import Modal from "@/components/admin/Modal";
import { confirmPopup } from "@/lib/popup";

const MOVES = {
  purchase: { label: "Purchase", icon: "🛒", verb: "Bought", hint: "Stock goes up. The price is remembered." },
  usage: { label: "Use", icon: "🍳", verb: "Used", hint: "Stock goes down." },
  wastage: { label: "Wastage", icon: "🗑️", verb: "Wasted", hint: "Spoiled or thrown away. Stock goes down." },
  adjustment: { label: "Adjust", icon: "⚖️", verb: "Counted", hint: "Enter the real quantity you counted." },
};
const fmtQty = (n) => (Number.isInteger(n) ? n : Number(n).toFixed(3).replace(/\.?0+$/, ""));
const money = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const when = (d) => new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const blankItem = { name: "", category: STOCK_CATEGORIES[0], unit: "kg", quantity: "", lowStockLevel: "", costPerUnit: "", supplierName: "", supplierPhone: "", notes: "" };

function StatusBadge({ item }) {
  const s = stockStatus(item);
  if (s === "ok") return null;
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${s === "out" ? "bg-red-600 text-white" : "bg-brand-orange text-brand-black"}`}>{s === "out" ? "OUT" : "LOW"}</span>;
}

// Stock bar: full at 3x the alert level; red when low/out, orange when close
function StockBar({ item }) {
  const s = stockStatus(item);
  const full = Math.max(item.lowStockLevel * 3, item.quantity, 1);
  const pct = Math.min(100, (item.quantity / full) * 100);
  const color = s === "ok" ? (item.lowStockLevel > 0 && item.quantity <= item.lowStockLevel * 1.5 ? "bg-brand-orange" : "bg-green-500") : "bg-red-500";
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} className={`h-full rounded-full ${color}`} />
    </div>
  );
}

function Label({ text, children, className = "" }) {
  return (
    <label className={`block text-xs text-gray-500 ${className}`}>
      <span className="mb-1 block">{text}</span>
      {children}
    </label>
  );
}

export default function StockPage() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [lowOnly, setLowOnly] = useState(false);
  const [archived, setArchived] = useState(false);
  const [form, setForm] = useState(null); // item being added/edited
  const [move, setMove] = useState(null); // { item, type }
  const [moveForm, setMoveForm] = useState({ qty: "", unitCost: "", note: "" });
  const [history, setHistory] = useState(null); // { item, list }
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (search.trim()) qs.set("search", search.trim());
    if (category) qs.set("category", category);
    if (lowOnly) qs.set("low", "1");
    if (archived) qs.set("archived", "1");
    const r = await api(`/api/stock?${qs}`);
    if (r.success) setData(r.data);
    else toast.error(r.error);
  }, [search, category, lowOnly, archived]);
  useEffect(() => {
    const t = setTimeout(load, 250); // small pause while typing in search
    return () => clearTimeout(t);
  }, [load]);

  // ---- add / edit
  async function saveItem(e) {
    e.preventDefault();
    setBusy(true);
    const num = (v) => (v === "" || v == null ? undefined : Number(v));
    const body = { name: form.name, category: form.category, unit: form.unit, lowStockLevel: num(form.lowStockLevel) ?? 0, costPerUnit: num(form.costPerUnit) ?? 0, supplierName: form.supplierName, supplierPhone: form.supplierPhone, notes: form.notes };
    if (!form._id) body.quantity = num(form.quantity) ?? 0;
    const r = await api(form._id ? `/api/stock/${form._id}` : "/api/stock", { method: form._id ? "PUT" : "POST", body });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success(form._id ? "Saved" : `${form.name} added`);
    setForm(null);
    load();
  }

  async function removeItem(item) {
    if (!(await confirmPopup({ title: `Delete "${item.name}"?`, text: "Items with history are archived instead, so your records stay correct.", confirmText: "Delete", cancelText: "Keep", danger: true }))) return;
    const r = await api(`/api/stock/${item._id}`, { method: "DELETE" });
    if (!r.success) return toast.error(r.error);
    toast.success(r.data.archived ? `${item.name} archived` : `${item.name} deleted`);
    load();
  }

  async function restoreItem(item) {
    const r = await api(`/api/stock/${item._id}`, { method: "PUT", body: { isActive: true } });
    if (!r.success) return toast.error(r.error);
    toast.success(`${item.name} restored`);
    load();
  }

  // ---- purchase / use / wastage / adjust
  function openMove(item, type) {
    setMoveForm({ qty: type === "adjustment" ? String(item.quantity) : "", unitCost: type === "purchase" && item.costPerUnit ? String(item.costPerUnit) : "", note: "" });
    setMove({ item, type });
  }
  async function saveMove(e) {
    e.preventDefault();
    setBusy(true);
    const body = { type: move.type, qty: Number(moveForm.qty), note: moveForm.note };
    if (move.type === "purchase" && moveForm.unitCost !== "") body.unitCost = Number(moveForm.unitCost);
    const r = await api(`/api/stock/${move.item._id}/movements`, { method: "POST", body });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success(`${MOVES[move.type].verb} · ${move.item.name} now ${fmtQty(r.data.item.quantity)} ${r.data.item.unit}`);
    setMove(null);
    load();
  }

  async function openHistory(item) {
    setHistory({ item, list: null });
    const r = await api(`/api/stock/${item._id}`);
    if (r.success) setHistory({ item: r.data.item, list: r.data.history });
    else toast.error(r.error);
  }

  async function addStarter() {
    setBusy(true);
    const r = await api("/api/stock/starter", { method: "POST" });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success(`${r.data.added} common items added. Fill in your quantities.`);
    load();
  }

  const items = data?.items || [];
  const s = data?.summary;
  const tiles = s
    ? [
        ["🧺", "Items", s.totalItems],
        ["⚠️", "Low / out", s.lowCount, s.lowCount > 0],
        ["💰", "Stock value", money(s.stockValue)],
        ["🛒", "Bought this month", money(s.purchasesThisMonth)],
      ]
    : [];
  const filtersOn = search || category || lowOnly || archived;
  const movePreview = move && moveForm.qty !== "" ? (() => {
    const q = Number(moveForm.qty) || 0;
    const now = move.item.quantity;
    const next = move.type === "purchase" ? now + q : move.type === "adjustment" ? q : now - q;
    return Math.round(next * 1000) / 1000;
  })() : null;

  return (
    <div className="max-w-6xl">
      <PageHeader title="Kitchen Stock" subtitle="Raw materials: what you have, what you bought, what you used">
        <a href="/api/export/stock" className="btn-ghost px-4 py-2 text-sm">⬇ Stock CSV</a>
        <button onClick={() => setForm({ ...blankItem })} className="btn-primary px-4 py-2 text-sm">+ Add item</button>
      </PageHeader>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(tiles.length ? tiles : Array.from({ length: 4 }, () => null)).map((t, i) =>
          t ? (
            <motion.div key={t[1]} {...itemMotion(i)} className={`rounded-2xl border p-3 ${t[3] ? "border-brand-orange/60 bg-brand-orange/10" : "border-white/5 bg-brand-panel"}`}>
              <p className="text-xs text-gray-400">{t[0]} {t[1]}</p>
              <p className="text-2xl font-extrabold text-brand-gold">{t[2]}</p>
            </motion.div>
          ) : (
            <div key={i} className="skeleton h-20" />
          )
        )}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:grid-cols-[1fr_12rem_auto_auto]">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Search item" aria-label="Search stock items" className={`${field} col-span-2 md:col-span-1`} />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category" className={`${field} col-span-2 md:col-span-1`}>
          <option value="">All categories</option>
          {STOCK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="flex items-center gap-2 text-sm"><Toggle checked={lowOnly} onChange={setLowOnly} label="Low stock only" /> Low only</span>
        <span className="flex items-center gap-2 text-sm"><Toggle checked={archived} onChange={setArchived} label="Show archived" /> Archived</span>
      </div>

      {!data ? (
        <ListSkeleton rows={8} />
      ) : items.length === 0 ? (
        filtersOn ? (
          <Empty>No items match these filters.</Empty>
        ) : (
          <div className="card p-8 text-center">
            <p className="mb-2 text-4xl">🧺</p>
            <p className="mb-1 font-semibold">No stock items yet</p>
            <p className="mb-4 text-sm text-gray-400">Start with a list of {STARTER_ITEMS.length} common Chinese-kitchen items (quantity 0), or add your own.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <button onClick={addStarter} disabled={busy} className="btn-gold px-5 py-2">✨ Add common items</button>
              <button onClick={() => setForm({ ...blankItem })} className="btn-ghost px-5 py-2">+ Add my own</button>
            </div>
          </div>
        )
      ) : (
        <>
          {/* Phones: cards */}
          <div className="space-y-2 md:hidden">
            {items.map((it, idx) => (
              <motion.div key={it._id} {...itemMotion(idx)}>
                <MobileCard className={stockStatus(it) !== "ok" ? "border-red-800/60" : ""}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold">{it.name}</p>
                        <StatusBadge item={it} />
                      </div>
                      <p className="text-xs text-gray-500">{it.category}{it.supplierName ? ` · ${it.supplierName}` : ""}</p>
                    </div>
                    <p className="whitespace-nowrap text-right text-lg font-bold">{fmtQty(it.quantity)} <span className="text-xs font-normal text-gray-400">{it.unit}</span></p>
                  </div>
                  <div className="mt-2"><StockBar item={it} /></div>
                  <p className="mt-1 text-[11px] text-gray-500">{it.lowStockLevel > 0 ? `Alert below ${fmtQty(it.lowStockLevel)} ${it.unit}` : "No alert set"}{it.costPerUnit ? ` · ${money(it.costPerUnit)}/${it.unit}` : ""}</p>
                  {archived ? (
                    <div className="mt-3 border-t border-white/5 pt-3 text-sm"><button onClick={() => restoreItem(it)} className="font-medium text-brand-gold">↩ Restore</button></div>
                  ) : (
                    <>
                      <div className="mt-3 grid grid-cols-4 gap-1.5 text-xs">
                        {Object.entries(MOVES).map(([t, m]) => (
                          <button key={t} onClick={() => openMove(it, t)} className={`rounded-xl py-2 font-semibold ${t === "purchase" ? "bg-green-700/30 text-green-300" : t === "usage" ? "bg-brand-gold/15 text-brand-gold" : "bg-white/5 text-gray-300"}`}>
                            {m.icon} {m.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-2 flex gap-4 text-sm">
                        <button onClick={() => openHistory(it)} className="text-gray-300">🕘 History</button>
                        <button onClick={() => setForm({ ...blankItem, ...it, lowStockLevel: String(it.lowStockLevel ?? ""), costPerUnit: String(it.costPerUnit ?? "") })} className="text-brand-gold">Edit</button>
                        <button onClick={() => removeItem(it)} className="text-red-400">Delete</button>
                      </div>
                    </>
                  )}
                </MobileCard>
              </motion.div>
            ))}
          </div>

          {/* Tablets and desktop: table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-white/5 md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-brand-ink text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="p-3">Item</th>
                  <th className="p-3">In stock</th>
                  <th className="p-3">Alert below</th>
                  <th className="p-3">Cost / unit</th>
                  <th className="p-3">Value</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it) => (
                  <tr key={it._id} className={`border-t border-white/5 transition-colors hover:bg-white/[0.03] ${stockStatus(it) !== "ok" ? "bg-red-950/20" : ""}`}>
                    <td className="p-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{it.name}</span>
                        <StatusBadge item={it} />
                      </div>
                      <p className="text-xs text-gray-500">{it.category}{it.supplierName ? ` · ${it.supplierName}${it.supplierPhone ? ` (${it.supplierPhone})` : ""}` : ""}</p>
                    </td>
                    <td className="w-44 p-3">
                      <p className="font-semibold">{fmtQty(it.quantity)} <span className="text-xs font-normal text-gray-400">{it.unit}</span></p>
                      <StockBar item={it} />
                    </td>
                    <td className="p-3 text-gray-400">{it.lowStockLevel > 0 ? `${fmtQty(it.lowStockLevel)} ${it.unit}` : "-"}</td>
                    <td className="p-3 text-gray-400">{it.costPerUnit ? money(it.costPerUnit) : "-"}</td>
                    <td className="p-3">{money(it.quantity * (it.costPerUnit || 0))}</td>
                    <td className="p-3">
                      {archived ? (
                        <div className="text-right"><button onClick={() => restoreItem(it)} className="font-medium text-brand-gold hover:underline">↩ Restore</button></div>
                      ) : (
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {Object.entries(MOVES).map(([t, m]) => (
                            <button key={t} onClick={() => openMove(it, t)} title={m.label} className={`rounded-lg px-2 py-1 text-xs font-semibold ${t === "purchase" ? "bg-green-700/30 text-green-300 hover:bg-green-700/50" : t === "usage" ? "bg-brand-gold/15 text-brand-gold hover:bg-brand-gold/25" : "bg-white/5 text-gray-300 hover:bg-white/10"}`}>
                              {m.icon} {m.label}
                            </button>
                          ))}
                          <button onClick={() => openHistory(it)} title="History" className="rounded-lg bg-white/5 px-2 py-1 text-xs hover:bg-white/10">🕘</button>
                          <button onClick={() => setForm({ ...blankItem, ...it, lowStockLevel: String(it.lowStockLevel ?? ""), costPerUnit: String(it.costPerUnit ?? "") })} title="Edit" className="rounded-lg bg-white/5 px-2 py-1 text-xs text-brand-gold hover:bg-white/10">✏️</button>
                          <button onClick={() => removeItem(it)} title="Delete" className="rounded-lg bg-white/5 px-2 py-1 text-xs text-red-400 hover:bg-red-900/30">🗑</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="mt-6 text-xs text-gray-500">
        Purchase / usage history as CSV: <a href="/api/export/stock?history=1" className="text-brand-gold underline">today</a> ·{" "}
        <a href={`/api/export/stock?history=1&from=${new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)}&to=${new Date().toISOString().slice(0, 10)}`} className="text-brand-gold underline">last 30 days</a>
      </p>

      {/* Add / edit item */}
      <Modal open={Boolean(form)} onClose={() => !busy && setForm(null)} title={form?._id ? `Edit ${form.name}` : "Add stock item"} wide>
        {form && (
          <form onSubmit={saveItem} className="grid grid-cols-2 gap-3">
            <Label text="Item name" className="col-span-2"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required placeholder="e.g. Chicken (boneless)" className={field} /></Label>
            <Label text="Category">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={field}>{STOCK_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>
            </Label>
            <Label text="Unit">
              <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className={field}>{STOCK_UNITS.map((u) => <option key={u}>{u}</option>)}</select>
            </Label>
            {!form._id && (
              <Label text={`Opening stock (${form.unit})`}><input type="number" min="0" step="any" inputMode="decimal" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} placeholder="0" className={field} /></Label>
            )}
            <Label text={`Alert when below (${form.unit})`}><input type="number" min="0" step="any" inputMode="decimal" value={form.lowStockLevel} onChange={(e) => setForm({ ...form, lowStockLevel: e.target.value })} placeholder="0 = no alert" className={field} /></Label>
            <Label text={`Cost per ${form.unit} (₹)`}><input type="number" min="0" step="any" inputMode="decimal" value={form.costPerUnit} onChange={(e) => setForm({ ...form, costPerUnit: e.target.value })} placeholder="0" className={field} /></Label>
            <Label text="Supplier (optional)"><input value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} className={field} /></Label>
            <Label text="Supplier phone (optional)"><input value={form.supplierPhone} inputMode="numeric" onChange={(e) => setForm({ ...form, supplierPhone: e.target.value.replace(/\D/g, "").slice(0, 10) })} className={field} /></Label>
            <Label text="Notes (optional)" className="col-span-2"><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={field} /></Label>
            {form._id && <p className="col-span-2 text-xs text-gray-500">To change the quantity use Purchase, Use, Wastage or Adjust, so the history stays correct.</p>}
            <div className="col-span-2 flex gap-2">
              <button disabled={busy} className="btn-primary flex-1 py-2.5">{busy ? "Saving..." : form._id ? "Save changes" : "Add item"}</button>
              <button type="button" onClick={() => setForm(null)} className="btn-ghost px-5 py-2.5">Cancel</button>
            </div>
          </form>
        )}
      </Modal>

      {/* Purchase / use / wastage / adjust */}
      <Modal open={Boolean(move)} onClose={() => !busy && setMove(null)} title={move ? `${MOVES[move.type].icon} ${MOVES[move.type].label} · ${move.item.name}` : ""}>
        {move && (
          <form onSubmit={saveMove} className="space-y-3">
            <div className="grid grid-cols-4 gap-1 rounded-2xl bg-black/30 p-1">
              {Object.entries(MOVES).map(([t, m]) => (
                <button type="button" key={t} onClick={() => openMove(move.item, t)} className={`relative rounded-xl py-2 text-xs font-semibold ${move.type === t ? "text-brand-black" : "text-gray-400"}`}>
                  {move.type === t && <motion.span layoutId="move-type" className="absolute inset-0 rounded-xl bg-gold-gradient" />}
                  <span className="relative">{m.icon} {m.label}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-gray-500">{MOVES[move.type].hint} Now in stock: <b className="text-white">{fmtQty(move.item.quantity)} {move.item.unit}</b></p>
            <Label text={move.type === "adjustment" ? `Counted quantity (${move.item.unit})` : `Quantity (${move.item.unit})`}>
              <input type="number" min="0" step="any" inputMode="decimal" autoFocus required value={moveForm.qty} onChange={(e) => setMoveForm({ ...moveForm, qty: e.target.value })} className={`${field} text-lg`} />
            </Label>
            {move.type === "purchase" && (
              <Label text={`Price per ${move.item.unit} (₹)`}>
                <input type="number" min="0" step="any" inputMode="decimal" value={moveForm.unitCost} onChange={(e) => setMoveForm({ ...moveForm, unitCost: e.target.value })} className={field} />
              </Label>
            )}
            <Label text="Note (optional)"><input value={moveForm.note} onChange={(e) => setMoveForm({ ...moveForm, note: e.target.value })} placeholder={move.type === "purchase" ? "e.g. bill no., supplier" : "e.g. reason"} className={field} /></Label>
            {movePreview != null && (
              <p className={`rounded-xl px-3 py-2 text-sm ${movePreview < 0 ? "bg-red-900/40 text-red-300" : "bg-black/30 text-gray-300"}`}>
                {movePreview < 0 ? `Not enough stock (only ${fmtQty(move.item.quantity)} ${move.item.unit})` : `After this: ${fmtQty(movePreview)} ${move.item.unit}`}
                {move.type === "purchase" && moveForm.unitCost !== "" && moveForm.qty !== "" ? ` · Total ${money(Number(moveForm.qty) * Number(moveForm.unitCost))}` : ""}
              </p>
            )}
            <button disabled={busy || (movePreview != null && movePreview < 0)} className="btn-primary w-full py-2.5">{busy ? "Saving..." : `Save ${MOVES[move.type].label.toLowerCase()}`}</button>
          </form>
        )}
      </Modal>

      {/* History */}
      <Modal open={Boolean(history)} onClose={() => setHistory(null)} title={history ? `History · ${history.item.name}` : ""} wide>
        {history && (!history.list ? (
          <ListSkeleton rows={4} />
        ) : history.list.length === 0 ? (
          <Empty>No purchases or usage recorded yet.</Empty>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {history.list.map((m) => (
              <li key={m._id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-xl bg-black/30 px-3 py-2">
                <span>{MOVES[m.type]?.icon}</span>
                <span className="font-medium">{MOVES[m.type]?.label}</span>
                <span className={m.delta >= 0 ? "text-green-400" : "text-red-400"}>{m.delta >= 0 ? "+" : ""}{fmtQty(m.delta)} {m.unit}</span>
                <span className="text-gray-400">→ {fmtQty(m.quantityAfter)} {m.unit}</span>
                {m.totalCost > 0 && <span className="text-brand-gold">{money(m.totalCost)}</span>}
                <span className="ml-auto text-xs text-gray-500">{when(m.createdAt)}{m.byName ? ` · ${m.byName}` : ""}</span>
                {m.note && <span className="w-full text-xs text-gray-400">📝 {m.note}</span>}
              </li>
            ))}
          </ul>
        ))}
      </Modal>
    </div>
  );
}

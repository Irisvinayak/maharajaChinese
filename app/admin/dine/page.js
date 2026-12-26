"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { AnimatePresence, motion } from "motion/react";
import { api } from "@/lib/fetcher";
import { CATEGORIES } from "@/lib/validators";
import { PageHeader, VegDot, Empty, ListSkeleton, field } from "@/components/admin/ui";
import Modal from "@/components/admin/Modal";
import { confirmPopup, promptPopup } from "@/lib/popup";
import { shareBillOnWhatsApp } from "@/lib/shareBill";

const PAYMENTS = [
  ["cash", "💵 Cash"],
  ["upi", "📱 UPI"],
];
const money = (n) => `₹${Math.round((n || 0) * 100) / 100}`;
const newCount = (b) => (b?.items || []).reduce((s, i) => s + Math.max(0, i.qty - (i.kotQty || 0)), 0);
const soldOut = (d) => !d.isAvailable || d.stockCount === 0;
const tableName = (n) => `Table ${n}`;
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export default function DineBillingPage() {
  const router = useRouter();
  const [menu, setMenu] = useState(null);
  const [bills, setBills] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [category, setCategory] = useState("");
  const [tab, setTab] = useState("menu"); // phones: "menu" | "bill"
  const [payment, setPayment] = useState("cash");
  const [newBill, setNewBill] = useState(null); // form for a new bill
  const [details, setDetails] = useState(null); // form to edit name / customer
  const [closed, setClosed] = useState(null); // today's closed bills
  const [tableCount, setTableCount] = useState(10);

  const bill = bills?.find((b) => b._id === activeId) || null;

  // Table 1..N, then any other running bills (e.g. "Parcel", "Ravi")
  const tables = useMemo(() => Array.from({ length: tableCount }, (_, i) => tableName(i + 1)), [tableCount]);
  const floor = useMemo(() => {
    const list = bills || [];
    const fixed = tables.map((name) => ({ name, b: list.find((b) => sameName(b.name, name)) || null }));
    const extra = list.filter((b) => !tables.some((t) => sameName(t, b.name))).map((b) => ({ name: b.name, b }));
    return [...fixed, ...extra];
  }, [bills, tables]);

  const loadBills = useCallback(async (selectId) => {
    const r = await api("/api/dine");
    if (!r.success) return toast.error(r.error);
    setBills(r.data);
    setActiveId((cur) => selectId || (r.data.some((b) => b._id === cur) ? cur : null));
  }, []);

  useEffect(() => {
    api("/api/menu").then((r) => (r.success ? setMenu(r.data) : toast.error(r.error)));
    api("/api/settings?full=1").then((r) => r.success && r.data.tableCount && setTableCount(r.data.tableCount));
    loadBills();
    const t = setInterval(() => loadBills(), 20000); // see bills other staff opened or changed
    return () => clearInterval(t);
  }, [loadBills]);

  const putBill = (b) => setBills((list) => list.map((x) => (x._id === b._id ? b : x)));

  const dishes = useMemo(() => {
    if (!menu) return [];
    const s = search.trim().toLowerCase();
    return menu.filter((d) => (!type || d.type === type) && (!category || d.category === category) && (!s || d.name.toLowerCase().includes(s)));
  }, [menu, search, type, category]);

  const qtyOf = (dishId, variant) => bill?.items.find((i) => String(i.menuItem) === String(dishId) && i.variant === variant)?.qty || 0;

  async function setQty(dishId, variant, qty) {
    if (!bill) return toast.error("Tap a table first");
    setBusy(true);
    const r = await api(`/api/dine/${bill._id}/items`, { method: "POST", body: { menuItemId: String(dishId), variant, qty } });
    setBusy(false);
    if (!r.success) {
      toast.error(r.error);
      if (/changed this bill/.test(r.error || "")) loadBills();
      return;
    }
    putBill(r.data);
  }

  async function removeItem(i) {
    if (i.kotQty > 0 && !(await confirmPopup({ title: `Remove ${i.name}?`, text: `${i.kotQty} already sent to the kitchen.`, confirmText: "Remove", cancelText: "Keep", danger: true }))) return;
    setQty(i.menuItem, i.variant, 0);
  }

  // Tap a table: open its running bill, or start a new one for a free table
  async function openTable(name) {
    const existing = bills?.find((b) => sameName(b.name, name));
    if (existing) {
      setActiveId(existing._id);
      setTab(existing.items.length ? "bill" : "menu");
      return;
    }
    if (busy) return;
    setBusy(true);
    const r = await api("/api/dine", { method: "POST", body: { name } });
    setBusy(false);
    if (!r.success) {
      toast.error(r.error);
      return loadBills(); // someone else may have just opened it
    }
    toast.success(`${name} started · Bill #${r.data.billNo}`);
    setTab("menu");
    loadBills(r.data._id);
  }

  async function createBill(e) {
    e.preventDefault();
    setBusy(true);
    const r = await api("/api/dine", { method: "POST", body: newBill });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    setNewBill(null);
    setTab("menu");
    toast.success(`Bill #${r.data.billNo} opened for ${r.data.name}`);
    loadBills(r.data._id);
  }

  async function saveDetails(e) {
    e?.preventDefault();
    setBusy(true);
    const body = { ...details };
    const r = await api(`/api/dine/${bill._id}`, { method: "PATCH", body });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    putBill(r.data);
    setDetails(null);
  }

  async function setDiscount(discountType, discountValue) {
    const r = await api(`/api/dine/${bill._id}`, { method: "PATCH", body: { discountType, discountValue: Number(discountValue) || 0 } });
    if (!r.success) return toast.error(r.error);
    putBill(r.data);
  }

  async function sendKot() {
    setBusy(true);
    const r = await api(`/api/dine/${bill._id}/kot`, { method: "POST" });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    await loadBills(bill._id);
    window.open(`/admin/dine/${bill._id}/kot?k=${r.data.kotIndex}&print=1`, "_blank");
  }

  async function checkout() {
    const ok = await confirmPopup({
      title: `Checkout ${bill.name}?`,
      html: `Bill #${bill.billNo}<br/><b style="font-size:1.6em;color:#d4a017">${money(bill.total)}</b><br/>paid by <b>${payment.toUpperCase()}</b>`,
      confirmText: "Checkout & Print",
      cancelText: "Back",
    });
    if (!ok) return;
    setBusy(true);
    const r = await api(`/api/dine/${bill._id}/checkout`, { method: "POST", body: { paymentMethod: payment } });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success(`Bill #${r.data.billNo} paid${r.data.whatsappQueued ? " · bill picture going to WhatsApp" : ""}`);
    router.push(`/admin/dine/${r.data._id}/bill?print=1`);
  }

  async function cancelBill() {
    const reason = await promptPopup({
      title: `Cancel ${bill.name} · #${bill.billNo}?`,
      text: "The bill is kept in records as cancelled, and dish stock is given back.",
      placeholder: "Reason (e.g. customer left)",
      confirmText: "Cancel this bill",
      minLength: 3,
      danger: true,
    });
    if (!reason) return;
    setBusy(true);
    const r = await api(`/api/dine/${bill._id}/cancel`, { method: "POST", body: { reason } });
    setBusy(false);
    if (!r.success) return toast.error(r.error);
    toast.success(`${bill.name} is free again (bill #${r.data.billNo} cancelled)`);
    setActiveId(null);
    loadBills();
  }

  // Send from staff's own WhatsApp (works now). If WhatsApp Business is connected later, checkout also sends it automatically.
  function sendBillWa(b) {
    shareBillOnWhatsApp({ imageUrl: `/api/dine/${b._id}/receipt`, billNo: b.billNo, total: b.total, phone: b.phone, name: b.customerName });
  }

  async function showClosed() {
    setClosed([]);
    const r = await api("/api/dine?closed=1");
    if (r.success) setClosed(r.data);
    else toast.error(r.error);
  }

  const itemCount = (bill?.items || []).reduce((s, i) => s + i.qty, 0);

  // ---------- dish picker
  const picker = (
    <div className="min-w-0">
      <div className="mb-3 space-y-2">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="🔍 Search dish" aria-label="Search dish" className={field} />
        <div className="flex flex-wrap gap-1.5">
          {[["", "All"], ["veg", "Veg"], ["nonveg", "Non-Veg"]].map(([v, l]) => (
            <button key={l} onClick={() => setType(v)} className={`rounded-full px-3 py-1 text-xs font-semibold ${type === v ? "bg-gold-gradient text-brand-black" : "bg-white/5 text-gray-300"}`}>{l}</button>
          ))}
          <span className="mx-1 w-px bg-white/10" />
          {[["", "All items"], ...CATEGORIES.map((c) => [c, c])].map(([v, l]) => (
            <button key={l} onClick={() => setCategory(v)} className={`rounded-full px-3 py-1 text-xs font-semibold ${category === v ? "bg-brand-gold/20 text-brand-gold" : "bg-white/5 text-gray-300"}`}>{l}</button>
          ))}
        </div>
      </div>
      {!menu ? (
        <ListSkeleton rows={8} />
      ) : dishes.length === 0 ? (
        <Empty>No dishes match.</Empty>
      ) : (
        <ul className="space-y-1.5">
          {dishes.map((d) => (
            <li key={d._id} className={`flex flex-wrap items-center gap-2 rounded-xl border border-white/5 bg-brand-panel/80 px-3 py-2 ${soldOut(d) ? "opacity-50" : ""}`}>
              <VegDot type={d.type} />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{d.name}</span>
              {soldOut(d) ? (
                <span className="text-xs text-red-400">Sold out</span>
              ) : (
                <div className="flex gap-1.5">
                  {d.variants.map((v) => {
                    const q = qtyOf(d._id, v.label);
                    return (
                      <motion.button
                        key={v.label}
                        whileTap={{ scale: 0.9 }}
                        disabled={busy && !bill}
                        onClick={() => setQty(d._id, v.label, q + 1)}
                        className={`relative rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${q ? "bg-green-700/40 text-green-200" : "bg-brand-gold/15 text-brand-gold hover:bg-brand-gold/25"}`}
                      >
                        + {d.variants.length > 1 ? `${v.label} ` : ""}₹{v.price}
                        {q > 0 && <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-green-500 px-1 text-[10px] text-black">{q}</span>}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  // ---------- the bill
  const billPanel = !bill ? (
    <div className="card p-8 text-center">
      <p className="mb-2 text-4xl">🧾</p>
      <p className="mb-1 text-gray-300">No table selected.</p>
      <p className="text-sm text-gray-500">Tap a table above to start or continue its order.</p>
    </div>
  ) : (
    <div className="card flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-bold"><span className="text-brand-gold">🍽 {bill.name}</span></p>
          <p className="text-xs text-gray-500">
            Bill #{bill.billNo}
            {bill.customerName ? ` · ${bill.customerName}` : ""}
            {bill.phone ? ` · ${bill.phone}` : ""}
          </p>
        </div>
        <button onClick={() => setDetails({ name: bill.name, customerName: bill.customerName, phone: bill.phone, note: bill.note })} className="rounded-lg bg-white/5 px-2 py-1 text-xs text-brand-gold">✏️ Details</button>
      </div>

      {bill.items.length === 0 ? (
        <p className="my-6 text-center text-sm text-gray-500">Tap dishes on the left to add them.</p>
      ) : (
        <ul className="my-3 divide-y divide-white/5">
          <AnimatePresence initial={false}>
            {bill.items.map((i) => (
              <motion.li key={`${i.menuItem}-${i.variant}`} layout initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="flex items-center gap-2 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate">{i.name} <span className="text-gray-500">({i.variant})</span></p>
                  <p className="text-xs text-gray-500">{money(i.unitPrice)} each{i.kotQty > 0 ? ` · ${i.kotQty} sent to kitchen` : ""}</p>
                </div>
                <div className="flex items-center rounded-lg border border-white/10">
                  <button aria-label={`One less ${i.name}`} disabled={busy} onClick={() => setQty(i.menuItem, i.variant, i.qty - 1)} className="h-8 w-8">−</button>
                  <span className="w-6 text-center font-semibold">{i.qty}</span>
                  <button aria-label={`One more ${i.name}`} disabled={busy} onClick={() => setQty(i.menuItem, i.variant, i.qty + 1)} className="h-8 w-8">+</button>
                </div>
                <span className="w-16 text-right font-semibold">{money(i.lineTotal)}</span>
                <button aria-label={`Remove ${i.name}`} disabled={busy} onClick={() => removeItem(i)} className="px-1 text-red-400">✕</button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <div className="space-y-1 border-t border-white/10 pt-3 text-sm">
        <div className="flex justify-between"><span>Subtotal ({itemCount} items)</span><span>{money(bill.subtotal)}</span></div>
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            Discount
            <select aria-label="Discount type" value={bill.discountType} onChange={(e) => setDiscount(e.target.value, e.target.value === "none" ? 0 : bill.discountValue)} className="rounded-md border border-white/10 bg-neutral-900 px-1 py-0.5 text-xs">
              <option value="none">None</option>
              <option value="percent">%</option>
              <option value="flat">₹</option>
            </select>
            {bill.discountType !== "none" && (
              <input
                key={`${bill._id}-${bill.discountType}-${bill.discountValue}`}
                type="number"
                min="0"
                inputMode="decimal"
                defaultValue={bill.discountValue || ""}
                aria-label="Discount amount"
                onBlur={(e) => Number(e.target.value) !== bill.discountValue && setDiscount(bill.discountType, e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                className="w-16 rounded-md border border-white/10 bg-neutral-900 px-1 py-0.5 text-xs"
              />
            )}
          </span>
          <span className="text-green-400">−{money(bill.discount)}</span>
        </div>
        <motion.div key={bill.total} initial={{ scale: 1.05 }} animate={{ scale: 1 }} className="flex justify-between pt-1 text-2xl font-extrabold text-brand-gold">
          <span>Total</span>
          <span>{money(bill.total)}</span>
        </motion.div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-black/30 p-1">
        {PAYMENTS.map(([v, l]) => (
          <button key={v} onClick={() => setPayment(v)} className={`relative rounded-lg py-2 text-sm font-semibold ${payment === v ? "text-brand-black" : "text-gray-300"}`}>
            {payment === v && <motion.span layoutId="dine-pay" className="absolute inset-0 rounded-lg bg-gold-gradient" />}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>

      <button onClick={checkout} disabled={busy || !bill.items.length} className="btn-primary btn-shine mt-3 w-full py-3 text-base">✔ Checkout & Print bill</button>
      <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
        <button onClick={sendKot} disabled={busy || !newCount(bill)} className="btn border border-white/10 py-2 text-gray-200 hover:bg-white/5 disabled:opacity-40">
          🧑‍🍳 Kitchen{newCount(bill) ? ` (${newCount(bill)})` : ""}
        </button>
        <a href={`/admin/dine/${bill._id}/bill`} target="_blank" rel="noreferrer" className="btn border border-white/10 py-2 text-gray-200 hover:bg-white/5">👁 Preview</a>
        <button onClick={cancelBill} disabled={busy} className="btn border border-red-800/60 py-2 text-red-400 hover:bg-red-900/20">Cancel bill</button>
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl">
      <PageHeader title="Dine-in Billing" subtitle="Add dishes to a table's bill, then checkout and print">
        <button onClick={showClosed} className="btn-ghost px-4 py-2 text-sm">Today's bills</button>
        <button onClick={() => setNewBill({ name: "", customerName: "", phone: "" })} className="btn-primary px-4 py-2 text-sm">+ Other order</button>
      </PageHeader>

      {/* Table floor: every table with its status. Free tables start a bill on tap. */}
      {bills === null ? (
        <div className="skeleton mb-4 h-24" />
      ) : (
        <div className="mb-4">
          <div className="mb-2 flex flex-wrap gap-3 text-xs text-gray-400">
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-white/15 bg-brand-panel" />Free</span>
            <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-brand-gold/30" />Occupied</span>
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-brand-orange" />Not sent to kitchen</span>
            <span className="ml-auto">{bills.length} running · {Math.max(0, tableCount - bills.filter((b) => tables.some((t) => sameName(t, b.name))).length)} free</span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8">
            {floor.map(({ name, b }) => {
              const active = b && b._id === activeId;
              return (
                <motion.button
                  key={name}
                  whileTap={{ scale: 0.94 }}
                  disabled={busy && !b}
                  onClick={() => openTable(name)}
                  className={`relative rounded-xl border px-2 py-2.5 text-center text-sm transition ${
                    active ? "border-brand-gold bg-gold-gradient text-brand-black shadow-lg" : b ? "border-brand-gold/40 bg-brand-gold/15 text-white hover:bg-brand-gold/25" : "border-white/10 bg-brand-panel/80 text-gray-400 hover:border-white/25 hover:text-white"
                  }`}
                >
                  <span className="block truncate font-bold">{name}</span>
                  <span className={`block text-xs ${active ? "text-brand-black/75" : b ? "text-brand-gold" : "text-gray-600"}`}>
                    {b ? `${money(b.total)} · ${b.items.reduce((n, i) => n + i.qty, 0)} items` : "Free"}
                  </span>
                  {b && newCount(b) > 0 && <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-brand-orange ring-2 ring-brand-black" title="Dishes not sent to the kitchen yet" />}
                </motion.button>
              );
            })}
          </div>
        </div>
      )}

      {/* Phones: switch between dishes and the bill */}
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-brand-ink p-1 lg:hidden">
        {[["menu", "🍜 Dishes"], ["bill", `🧾 Bill${bill ? ` · ${money(bill.total)}` : ""}`]].map(([v, l]) => (
          <button key={v} onClick={() => setTab(v)} className={`relative rounded-xl py-2 text-sm font-semibold ${tab === v ? "text-brand-black" : "text-gray-300"}`}>
            {tab === v && <motion.span layoutId="dine-mobile-tab" className="absolute inset-0 rounded-xl bg-gold-gradient" />}
            <span className="relative">{l}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className={tab === "menu" ? "block" : "hidden lg:block"}>{picker}</div>
        <div className={`${tab === "bill" ? "block" : "hidden lg:block"} lg:sticky lg:top-6 lg:self-start`}>{billPanel}</div>
      </div>

      {/* New bill */}
      <Modal open={Boolean(newBill)} onClose={() => !busy && setNewBill(null)} title="Order without a table number">
        {newBill && (
          <form onSubmit={createBill} className="space-y-3">
            <label className="block text-xs text-gray-500"><span className="mb-1 block">Name (e.g. Parcel, Counter, Ravi)</span>
              <input autoFocus required value={newBill.name} onChange={(e) => setNewBill({ ...newBill, name: e.target.value })} className={field} />
            </label>
            <label className="block text-xs text-gray-500"><span className="mb-1 block">Phone (optional)</span>
                <input inputMode="numeric" value={newBill.phone} onChange={(e) => setNewBill({ ...newBill, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} className={field} />
              </label>
            <label className="block text-xs text-gray-500"><span className="mb-1 block">Customer name (optional)</span>
              <input value={newBill.customerName} onChange={(e) => setNewBill({ ...newBill, customerName: e.target.value })} className={field} />
            </label>
            <button disabled={busy} className="btn-primary w-full py-2.5">Open bill</button>
          </form>
        )}
      </Modal>

      {/* Edit details */}
      <Modal open={Boolean(details)} onClose={() => !busy && setDetails(null)} title="Bill details">
        {details && (
          <form onSubmit={saveDetails} className="space-y-3">
            <label className="block text-xs text-gray-500"><span className="mb-1 block">Table or name</span>
              <input required value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} className={field} />
            </label>
            <label className="block text-xs text-gray-500"><span className="mb-1 block">Phone</span>
                <input inputMode="numeric" value={details.phone} onChange={(e) => setDetails({ ...details, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} className={field} />
              </label>
            <label className="block text-xs text-gray-500"><span className="mb-1 block">Customer name</span>
              <input value={details.customerName} onChange={(e) => setDetails({ ...details, customerName: e.target.value })} className={field} />
            </label>
            <label className="block text-xs text-gray-500"><span className="mb-1 block">Note for the kitchen</span>
              <input value={details.note} onChange={(e) => setDetails({ ...details, note: e.target.value })} placeholder="e.g. less spicy" className={field} />
            </label>
            <button disabled={busy} className="btn-primary w-full py-2.5">Save</button>
          </form>
        )}
      </Modal>

      {/* Today's closed bills */}
      <Modal open={closed !== null} onClose={() => setClosed(null)} title="Today's closed bills" wide>
        {closed && (closed.length === 0 ? (
          <Empty>No closed dine-in bills today.</Empty>
        ) : (
          <ul className="space-y-1.5 text-sm">
            {closed.map((b) => (
              <li key={b._id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-black/30 px-3 py-2">
                <span className="font-semibold">#{b.billNo}</span>
                <span>{b.name}</span>
                <span className={b.status === "paid" ? "text-green-400" : "text-red-400"}>{b.status === "paid" ? `Paid · ${b.paymentMethod?.toUpperCase()}` : `Cancelled: ${b.cancelReason}`}</span>
                <span className="font-semibold">{money(b.total)}</span>
                <span className="ml-auto flex gap-3">
                  <Link href={`/admin/dine/${b._id}/bill`} className="text-brand-gold">🧾 Bill</Link>
                  <a href={`/api/dine/${b._id}/receipt?download=1`} className="text-brand-gold">📷 JPG</a>
                  {b.status === "paid" && <button onClick={() => sendBillWa(b)} className="text-green-400">📲 WhatsApp</button>}
                </span>
              </li>
            ))}
          </ul>
        ))}
      </Modal>
    </div>
  );
}

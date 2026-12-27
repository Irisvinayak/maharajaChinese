"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/fetcher";
import { DELIVERY_CONFIG } from "@/lib/deliveryConfig";
import { AnimatePresence, motion } from "motion/react";
import { PageHeader, Toggle, field } from "@/components/admin/ui";

const NOTIFY_LABELS = {
  order_placed: "New order (customer and shop owner)",
  status_preparing: "Order is being prepared",
  status_out_for_delivery: "Order is out for delivery",
  status_delivered: "Order delivered",
  status_ready_for_pickup: "Takeaway ready for pickup",
  order_cancelled: "Order cancelled",
  bill_receipt: "Bill picture (80 mm) after delivery, pickup or dine-in checkout",
};

export default function SettingsPage() {
  const [s, setS] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pin, setPin] = useState("");
  const [area, setArea] = useState("");
  const [log, setLog] = useState(null);

  useEffect(() => {
    api("/api/notifications").then((r) => r.success && setLog(r.data));
    api("/api/settings?full=1").then((r) => (r.success ? setS(r.data) : toast.error(r.error)));
  }, []);
  if (!s) {
    return (
      <div className="max-w-5xl space-y-4">
        <div className="skeleton h-8 w-40" />
        <div className="grid gap-4 lg:grid-cols-2"><div className="skeleton h-56" /><div className="skeleton h-56" /></div>
      </div>
    );
  }

  const set = (k, v) => setS((x) => ({ ...x, [k]: v }));
  const setAreas = (fn) => setS((x) => ({ ...x, deliveryAreas: fn(x.deliveryAreas) }));

  function addArea() {
    if (!/^\d{6}$/.test(pin)) return toast.error("Pincode must be 6 digits");
    if (s.deliveryAreas.some((a) => a.pincode === pin)) return toast.error("Already in the list");
    setAreas((l) => [...l, { pincode: pin, area: area.trim(), isActive: true }]);
    setPin("");
    setArea("");
  }

  async function save() {
    setSaving(true);
    const { freeDeliveryMin, deliveryFee, shopOpen, tableCount, alertsEnabled, deliveryAreas, notifications } = s;
    const r = await api("/api/settings", { method: "PUT", body: { freeDeliveryMin, deliveryFee, shopOpen, tableCount, alertsEnabled, deliveryAreas, notifications } });
    setSaving(false);
    if (r.success) {
      setS(r.data);
      toast.success("Settings saved");
    } else toast.error(r.error);
  }

  return (
    <div className="max-w-5xl pb-24 lg:pb-0">
      <PageHeader title="Settings" subtitle="Shop, delivery charges and notifications" />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card space-y-4 p-4">
          <h2 className="font-semibold">Shop</h2>
          <SwitchRow title="Shop is open" hint="When off, customers cannot place orders" checked={s.shopOpen} onChange={(v) => set("shopOpen", v)} accent={s.shopOpen ? "text-green-400" : "text-red-400"} />
          <SwitchRow title="Order alert sound" hint="Sound on the live orders page" checked={s.alertsEnabled} onChange={(v) => set("alertsEnabled", v)} />
          <div className="space-y-3 border-t border-white/5 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">🚚 Delivery charges</h3>
              <button
                type="button"
                onClick={() => setS((x) => ({ ...x, ...DELIVERY_CONFIG }))}
                className="text-xs text-gray-400 underline hover:text-brand-gold"
              >
                Reset to default (₹{DELIVERY_CONFIG.deliveryFee} below ₹{DELIVERY_CONFIG.freeDeliveryMin})
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-gray-500">
                <span className="mb-1 block">Free delivery from ₹ (minimum order)</span>
                <input type="number" min="0" inputMode="numeric" value={s.freeDeliveryMin} onChange={(e) => set("freeDeliveryMin", e.target.value)} className={field} />
              </label>
              <label className="text-xs text-gray-500">
                <span className="mb-1 block">Delivery charge ₹ (below minimum)</span>
                <input type="number" min="0" inputMode="numeric" value={s.deliveryFee} onChange={(e) => set("deliveryFee", e.target.value)} className={field} />
              </label>
            </div>
            <p className="rounded-lg bg-white/5 px-3 py-2 text-xs text-gray-300">
              {Number(s.deliveryFee) > 0
                ? `Customers see: ₹${Number(s.deliveryFee) || 0} delivery charge on orders below ₹${Number(s.freeDeliveryMin) || 0}. FREE delivery from ₹${Number(s.freeDeliveryMin) || 0}.`
                : "Customers see: FREE delivery on every order."}{" "}
              Takeaway never pays a delivery charge. Click Save to apply.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-white/5 pt-4">
            <label className="col-span-2 text-xs text-gray-500">
              <span className="mb-1 block">Dine-in tables (shown on Dine-in Billing)</span>
              <input type="number" min="1" max="100" inputMode="numeric" value={s.tableCount ?? 10} onChange={(e) => set("tableCount", e.target.value)} className={field} />
            </label>
          </div>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Delivery areas</h2>
          <div className="mb-3 grid grid-cols-[7rem_1fr_auto] gap-2">
            <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="Pincode" inputMode="numeric" className={field} />
            <input value={area} onChange={(e) => setArea(e.target.value)} placeholder="Area name" className={field} />
            <button type="button" onClick={addArea} className="btn-gold px-4 py-2 text-sm">Add</button>
          </div>
          {s.deliveryAreas.length === 0 && <p className="rounded-xl bg-red-900/30 p-3 text-sm text-red-400">No delivery areas: nobody can place an order.</p>}
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {s.deliveryAreas.map((a) => (
                <motion.li key={a.pincode} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                  <div className={`flex items-center gap-3 rounded-xl bg-black/30 px-3 py-2 text-sm ${a.isActive ? "" : "opacity-60"}`}>
                    <Toggle checked={a.isActive} onChange={(v) => setAreas((l) => l.map((x) => (x.pincode === a.pincode ? { ...x, isActive: v } : x)))} label={`Deliver to ${a.pincode}`} />
                    <span className="font-mono font-semibold">{a.pincode}</span>
                    <span className="min-w-0 flex-1 truncate text-gray-400">{a.area}</span>
                    <button onClick={() => setAreas((l) => l.filter((x) => x.pincode !== a.pincode))} aria-label={`Remove ${a.pincode}`} className="rounded-lg px-2 py-1 text-red-400 hover:bg-red-900/30">✕</button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>

        <section className="card p-4 lg:col-span-2">
          <h2 className="mb-1 font-semibold">WhatsApp messages</h2>
          <div className="mb-3 flex flex-wrap gap-2 text-xs">
            <span className={`rounded-full px-2.5 py-1 ${log?.configured ? "bg-green-900/40 text-green-400" : "bg-white/5 text-gray-400"}`}>WhatsApp: {log?.configured ? "connected" : "not configured"}</span>
          </div>
          <div className="grid gap-x-6 sm:grid-cols-2">
            {Object.entries(NOTIFY_LABELS).map(([k, label]) => (
              <SwitchRow key={k} title={label} checked={s.notifications?.[k] !== false} onChange={(v) => setS((x) => ({ ...x, notifications: { ...x.notifications, [k]: v } }))} />
            ))}
          </div>
          {log?.items?.length > 0 && (
            <div className="mt-4 border-t border-white/5 pt-3">
              <p className="mb-2 text-xs text-gray-500">Recent messages</p>
              <div className="max-h-64 space-y-1 overflow-auto text-xs">
                {log.items.map((n) => (
                  <div key={n._id} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 rounded-lg bg-black/30 px-3 py-1.5">
                    <span className="text-gray-500">{new Date(n.createdAt).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
                    <span className="font-semibold">#{n.billNo}</span>
                    <span>{n.event}</span>
                    <span className="text-gray-500">{n.audience}</span>
                    <span className={`rounded-full px-2 ${n.status === "failed" ? "bg-red-900/40 text-red-400" : "bg-green-900/40 text-green-400"}`}>{n.status}</span>
                    {n.error && <span className="w-full text-red-400">{n.error}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Save: fixed bar on phones, normal button on desktop */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-white/5 bg-brand-black/90 p-3 backdrop-blur-xl lg:static lg:mt-6 lg:border-0 lg:bg-transparent lg:p-0">
        <button onClick={save} disabled={saving} className="btn-primary w-full py-3 lg:w-auto lg:px-8">{saving ? "Saving..." : "Save settings"}</button>
      </div>
    </div>
  );
}

function SwitchRow({ title, hint, checked, onChange, accent = "" }) {
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <div>
        <p className={`text-sm font-medium ${accent}`}>{title}</p>
        {hint && <p className="text-xs text-gray-500">{hint}</p>}
      </div>
      <Toggle checked={checked} onChange={onChange} label={title} />
    </div>
  );
}

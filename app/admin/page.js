"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { animate, motion } from "motion/react";
import { api } from "@/lib/fetcher";
import { PageHeader } from "@/components/admin/ui";

// Number that counts up from 0
function CountUp({ value, prefix = "" }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const c = animate(0, Number(value) || 0, { duration: 0.9, ease: "easeOut", onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [value]);
  return <>{prefix}{n.toLocaleString("en-IN")}</>;
}

const TILES = [
  { key: "orderCount", label: "Today's orders", href: "/admin/orders/today", icon: "🧾" },
  { key: "sales", label: "Today's sales", href: "/admin/orders/today", icon: "💰", prefix: "₹" },
  { key: "pending", label: "Pending orders", href: "/admin/orders", icon: "⏳", warn: true },
  { key: "outOfStock", label: "Out of stock", href: "/admin/inventory", icon: "🚫", warn: true },
];

export default function DashboardPage() {
  const [d, setD] = useState(null);
  const [lowStock, setLowStock] = useState(null);

  useEffect(() => {
    api("/api/reports/daily").then((r) => (r.success ? setD(r.data) : toast.error(r.error)));
    api("/api/stock?low=1").then((r) => r.success && setLowStock(r.data.items));
  }, []);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="max-w-5xl">
      <PageHeader title={`${greet} 👋`} subtitle="Here is how today is going" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TILES.map((t, i) => {
          const value = d?.[t.key] ?? 0;
          const alert = t.warn && value > 0;
          return (
            <motion.div key={t.key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
              <Link
                href={t.href}
                className={`group block h-full rounded-2xl border p-4 transition hover:-translate-y-1 hover:shadow-gold ${alert ? "border-brand-orange/60 bg-brand-orange/10" : "border-white/5 bg-brand-panel"}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-2xl transition group-hover:scale-110">{t.icon}</span>
                  {alert && <span className="h-2.5 w-2.5 animate-glow-ring rounded-full bg-brand-orange" />}
                </div>
                <p className="mt-3 text-xs text-gray-400 sm:text-sm">{t.label}</p>
                <p className="text-2xl font-extrabold text-brand-gold sm:text-3xl">{d ? <CountUp value={value} prefix={t.prefix} /> : <span className="skeleton inline-block h-8 w-16 align-middle" />}</p>
              </Link>
            </motion.div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Link href="/admin/orders" className="btn-primary btn-shine py-3">🔔 Open live orders</Link>
        <a href="/api/export/inventory" className="btn-ghost py-3">⬇ Inventory CSV</a>
        <a href={d ? `/api/export/orders?from=${d.date}&to=${d.date}` : "#"} className="btn-ghost py-3">⬇ Today's orders CSV</a>
      </div>

      {lowStock?.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="mt-6 rounded-2xl border border-brand-orange/50 bg-brand-orange/10 p-4">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold text-brand-orange">⚠️ Kitchen stock running low ({lowStock.length})</h2>
            <Link href="/admin/stock" className="text-sm text-brand-gold hover:underline">Open stock →</Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {lowStock.slice(0, 12).map((i) => (
              <span key={i._id} className={`rounded-full px-3 py-1 text-xs ${i.quantity <= 0 ? "bg-red-600 text-white" : "bg-black/40 text-gray-200"}`}>
                {i.name}: {Number.isInteger(i.quantity) ? i.quantity : i.quantity.toFixed(2)} {i.unit}
              </span>
            ))}
          </div>
        </motion.div>
      )}

      {d?.topDishes?.length > 0 && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="card mt-6 p-4">
          <h2 className="mb-3 font-semibold">Top dishes today</h2>
          <div className="space-y-2">
            {d.topDishes.map((x, i) => {
              const max = d.topDishes[0].qty || 1;
              return (
                <div key={x.name}>
                  <div className="mb-1 flex justify-between text-sm"><span className="truncate pr-2">{x.name}</span><span className="text-gray-400">{x.qty} sold</span></div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/5">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${(x.qty / max) * 100}%` }} transition={{ duration: 0.7, delay: 0.35 + i * 0.08 }} className="h-full rounded-full bg-gold-gradient" />
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      )}
    </div>
  );
}

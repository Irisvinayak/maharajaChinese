"use client";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { api } from "@/lib/fetcher";
import { istDateString } from "@/lib/dates";
import { STATUS_LABEL } from "@/components/shop/status";

const PRESETS = [
  ["today", "Today"],
  ["yesterday", "Yesterday"],
  ["week", "Last 7 days"],
  ["month", "Last 30 days"],
  ["custom", "Custom"],
];
// IST date n days before today
const daysAgo = (n) => istDateString(new Date(Date.now() - n * 86400000));
const pretty = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const money = (n) => `₹${Math.round((n || 0) * 100) / 100}`;

function presetRange(p) {
  const today = istDateString();
  if (p === "yesterday") return [daysAgo(1), daysAgo(1)];
  if (p === "week") return [daysAgo(6), today];
  if (p === "month") return [daysAgo(29), today];
  return [today, today];
}

export default function DailyReportPage() {
  const today = istDateString();
  const [preset, setPreset] = useState("today");
  const [range, setRange] = useState([today, today]); // the period being shown
  const [custom, setCustom] = useState({ from: daysAgo(6), to: today }); // custom inputs
  const [rep, setRep] = useState(null);
  const [from, to] = range;

  useEffect(() => {
    setRep(null);
    api(`/api/reports/daily?from=${from}&to=${to}`).then((r) => (r.success ? setRep(r.data) : toast.error(r.error)));
  }, [from, to]);

  function choose(p) {
    setPreset(p);
    if (p !== "custom") setRange(presetRange(p));
  }
  function applyCustom(e) {
    e.preventDefault();
    if (!custom.from || !custom.to) return toast.error("Choose both From and To dates");
    if (custom.from > custom.to) return toast.error("From date must be before To date");
    setRange([custom.from, custom.to]);
  }

  const single = from === to;
  const title = single ? (from === today ? "Today" : pretty(from)) : `${pretty(from)} – ${pretty(to)}`;
  const box = "rounded-lg border border-neutral-800 bg-neutral-900 p-3";
  const dateInput = "rounded border border-neutral-700 bg-neutral-800 px-2 py-1 [color-scheme:dark]";
  return (
    <div className="max-w-3xl">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-bold text-brand-gold">Daily report</h1>
        <a href={`/api/export/orders?from=${from}&to=${to}`} className="rounded border border-brand-gold px-3 py-1 text-brand-gold">Download CSV</a>
      </div>

      {/* Period filter */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {PRESETS.map(([k, label]) => (
          <button key={k} onClick={() => choose(k)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${preset === k ? "bg-gold-gradient text-brand-black" : "bg-white/5 text-gray-300 hover:bg-white/10"}`}>
            {label}
          </button>
        ))}
      </div>
      {preset === "custom" && (
        <form onSubmit={applyCustom} className="mb-3 flex flex-wrap items-end gap-2 rounded-lg border border-neutral-800 bg-neutral-900 p-3 text-sm">
          <label className="text-xs text-gray-400">From<br />
            <input type="date" required value={custom.from} max={custom.to || today} onChange={(e) => setCustom({ ...custom, from: e.target.value })} className={dateInput} />
          </label>
          <label className="text-xs text-gray-400">To<br />
            <input type="date" required value={custom.to} min={custom.from} max={today} onChange={(e) => setCustom({ ...custom, to: e.target.value })} className={dateInput} />
          </label>
          <button className="rounded bg-brand-red px-4 py-1.5 font-bold text-white">Show</button>
        </form>
      )}
      <p className="mb-4 text-sm text-gray-400">Showing: <b className="text-white">{title}</b></p>

      {!rep ? (
        <p className="text-gray-400">Loading...</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className={box}><p className="text-sm text-gray-400">Orders</p><p className="text-2xl font-bold">{rep.orderCount}</p></div>
            <div className={box}><p className="text-sm text-gray-400">Sales (excl. cancelled)</p><p className="text-2xl font-bold text-brand-gold">{money(rep.sales)}</p></div>
          </div>

          {!single && (
            <div className={box}>
              <h2 className="mb-2 font-semibold">Day by day</h2>
              {rep.byDay.length === 0 ? <p className="text-sm text-gray-500">No orders in this period</p> : (
                <div className="max-h-80 overflow-y-auto">
                  {rep.byDay.map((d) => {
                    const max = Math.max(...rep.byDay.map((x) => x.sales), 1);
                    return (
                      <div key={d.date} className="flex items-center gap-2 py-1 text-sm">
                        <span className="w-28 shrink-0 text-gray-300">{pretty(d.date)}</span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/5"><span className="block h-full rounded-full bg-gold-gradient" style={{ width: `${(d.sales / max) * 100}%` }} /></span>
                        <span className="w-16 shrink-0 text-right text-xs text-gray-500">{d.orders} orders</span>
                        <span className="w-20 shrink-0 text-right font-semibold">{money(d.sales)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className={box}>
            <h2 className="mb-2 font-semibold">Delivery, takeaway and dine-in</h2>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[["delivery", "🛵 Delivery"], ["takeaway", "🥡 Takeaway"], ["dine_in", "🍽️ Dine-in"]].map(([k, label]) => (
                <div key={k} className="rounded-xl bg-black/30 p-2">
                  <p className="text-xs text-gray-400">{label}</p>
                  <p className="text-lg font-bold">₹{rep.byType?.[k]?.sales ?? 0}</p>
                  <p className="text-xs text-gray-500">{rep.byType?.[k]?.count ?? 0} orders</p>
                </div>
              ))}
            </div>
          </div>

          <div className={box}>
            <h2 className="mb-2 font-semibold">By status</h2>
            {Object.keys(rep.byStatus).length === 0 ? <p className="text-sm text-gray-500">No orders</p> : Object.entries(rep.byStatus).map(([s, n]) => (
              <div key={s} className="flex justify-between text-sm"><span>{STATUS_LABEL[s]}</span><span>{n}</span></div>
            ))}
          </div>

          <div className={box}>
            <h2 className="mb-2 font-semibold">Sales by category</h2>
            {rep.salesByCategory.length === 0 ? <p className="text-sm text-gray-500">No sales</p> : rep.salesByCategory.map((c) => (
              <div key={c.category} className="flex justify-between text-sm"><span>{c.category}</span><span>₹{c.sales}</span></div>
            ))}
          </div>

          <div className={box}>
            <h2 className="mb-2 font-semibold">Top 5 dishes</h2>
            {rep.topDishes.length === 0 ? <p className="text-sm text-gray-500">No sales</p> : rep.topDishes.map((d) => (
              <div key={d.name} className="flex justify-between text-sm"><span>{d.name}</span><span>{d.qty} sold · ₹{d.sales}</span></div>
            ))}
          </div>

          <div className={box}>
            <h2 className="mb-2 font-semibold">Coupons used</h2>
            {rep.coupons.length === 0 ? <p className="text-sm text-gray-500">None</p> : rep.coupons.map((c) => (
              <div key={c.code} className="flex justify-between text-sm"><span>{c.code}</span><span>{c.uses} use(s) · −₹{c.discount}</span></div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

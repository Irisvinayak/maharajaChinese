"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { api } from "@/lib/fetcher";
import Totals from "@/components/shop/Totals";
import { stepsFor, STATUS_LABEL, PAYMENT_LABEL, fmtDate, pickupLabel } from "@/components/shop/status";
import { SHOP } from "@/lib/config";

export default function TrackOrderPage({ params }) {
  const { id } = use(params);
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let stop = false;
    let loaded = false;
    let t = null;
    const FINAL = ["delivered", "picked-up", "cancelled"];
    const load = async () => {
      const r = await api(`/api/orders/${id}`);
      if (stop) return;
      if (r.success) {
        loaded = true;
        setErr("");
        setOrder(r.data);
        // Nothing more will change: stop refreshing
        if (FINAL.includes(r.data.status) && r.data.paymentStatus !== "pending") clearInterval(t);
      } else if (!loaded) {
        // Only the first load shows an error page; a failed refresh keeps the order on screen
        setErr(r.error);
      }
    };
    load();
    t = setInterval(load, 15000); // refresh status
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [id]);

  if (err && !order) {
    return (
      <div className="py-10 text-center">
        <p className="mb-3 text-red-500">{err}</p>
        <button onClick={() => location.reload()} className="rounded border border-brand-gold px-4 py-2 text-brand-gold">Try again</button>
      </div>
    );
  }
  if (!order) return <p className="text-gray-400">Loading...</p>;

  const cancelled = order.status === "cancelled";
  const takeaway = order.orderType === "takeaway";
  const steps = stepsFor(order);
  const current = steps.findIndex(([s]) => s === order.status);
  const finished = order.status === "delivered" || order.status === "picked-up";

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-brand-gold">Order #{order.billNo}</h1>
        <span className="text-sm text-gray-400">{fmtDate(order.createdAt)}</span>
      </div>

      {order.paymentStatus === "refunded" && <p className="rounded bg-neutral-800 p-3 text-center text-sm text-gray-300">Your payment has been refunded. It can take 5-7 working days to reach your account.</p>}

      {cancelled ? (
        <p className="rounded bg-red-900/40 p-3 text-center font-semibold text-red-400">This order was cancelled</p>
      ) : (
        <div className="relative px-2 pt-1">
          {/* track + animated progress line behind the step dots */}
          <div className="absolute left-[12.5%] right-[12.5%] top-[17px] h-1 rounded-full bg-neutral-800" />
          <motion.div
            className="absolute left-[12.5%] top-[17px] h-1 rounded-full bg-gold-gradient"
            initial={{ width: 0 }}
            animate={{ width: `${(Math.max(current, 0) / (steps.length - 1)) * 75}%` }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
          <ol className="relative grid grid-cols-4 gap-1 text-center text-xs">
            {steps.map(([s, label], i) => {
              const done = i < current || finished;
              const now = i === current && !finished;
              return (
                <li key={s} className="flex flex-col items-center">
                  <motion.div
                    initial={{ scale: 0.6, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.1 + i * 0.12 }}
                    className={`relative mb-1 flex h-9 w-9 items-center justify-center rounded-full font-bold ${i <= current ? "bg-gold-gradient text-brand-black" : "bg-neutral-800 text-gray-500"} ${now ? "animate-glow-ring" : ""}`}
                  >
                    {done ? "✓" : i + 1}
                  </motion.div>
                  <span className={i <= current ? "font-medium text-white" : "text-gray-500"}>{label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {takeaway && order.status === "ready" && (
        <div className="animate-pulse-soft rounded-2xl border border-green-600/60 bg-green-900/20 p-4 text-center">
          <p className="text-lg font-bold text-green-400">🥡 Your order is ready for pickup!</p>
          <p className="mt-1 text-sm text-gray-300">{SHOP.address}</p>
          <a href={SHOP.mapsUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-brand-gold underline">📍 Open in Google Maps</a>
        </div>
      )}

      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-3">
        {order.items.map((i, idx) => (
          <div key={idx} className="flex justify-between border-b border-neutral-800 py-2 text-sm last:border-0">
            <div>
              <p>{i.qty} × {i.name} <span className="text-gray-400">({i.variant})</span></p>
              {i.addons?.length > 0 && <p className="text-gray-400">+ {i.addons.map((a) => a.name).join(", ")}</p>}
            </div>
            <span>₹{i.lineTotal}</span>
          </div>
        ))}
        <div className="mt-3"><Totals p={order} /></div>
      </section>

      <section className="rounded-lg border border-neutral-800 bg-neutral-900 p-3 text-sm text-gray-300">
        <p><b>Status:</b> {STATUS_LABEL[order.status]}</p>
        <p><b>Payment:</b> {PAYMENT_LABEL[order.paymentMethod]} ({order.paymentStatus})</p>
        {takeaway ? (
          <>
            <p><b>Takeaway from:</b> {SHOP.address}</p>
            <p><b>Pickup time:</b> {pickupLabel(order)}</p>
          </>
        ) : (
          <p><b>Deliver to:</b> {order.addressSnapshot?.line}{order.addressSnapshot?.landmark ? `, ${order.addressSnapshot.landmark}` : ""} - {order.addressSnapshot?.pincode}</p>
        )}
        <p><b>Phone:</b> {order.phone}</p>
        {order.note && <p><b>Note:</b> {order.note}</p>}
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href={`/orders/${order._id}/bill`} className="rounded border border-brand-gold px-4 py-2 text-brand-gold">View bill</Link>
        {order.status !== "cancelled" && !(order.paymentMethod === "online" && order.paymentStatus !== "paid") && <a href={`/api/orders/${order._id}/receipt?download=1`} className="rounded border border-brand-gold px-4 py-2 text-brand-gold">📷 Bill (JPG)</a>}
        <a href={`tel:${SHOP.phones[0]}`} className="rounded border border-neutral-600 px-4 py-2">Call shop</a>
        <Link href="/orders" className="rounded border border-neutral-600 px-4 py-2">All orders</Link>
      </div>
    </div>
  );
}

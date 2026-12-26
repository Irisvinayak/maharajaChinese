"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { api } from "@/lib/fetcher";
import { useCart } from "@/context/CartContext";
import { STATUS_LABEL, fmtDate } from "@/components/shop/status";

export default function OrdersPage() {
  const router = useRouter();
  const cart = useCart();
  const [tab, setTab] = useState("today");
  const [orders, setOrders] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false; // a slower response for the other tab must not win
    setOrders(null);
    setLoadError("");
    api(tab === "today" ? "/api/orders/today" : "/api/orders").then((r) => {
      if (cancelled) return;
      if (r.success) setOrders(r.data);
      else setLoadError(r.error || "Could not load your orders");
    });
    return () => {
      cancelled = true;
    };
  }, [tab, attempt]);

  async function reorder(o) {
    const r = await api(`/api/orders/${o._id}/reorder`, { method: "POST" });
    if (!r.success) return toast.error(r.error);
    r.data.items.forEach((i) => cart.add({ ...i, menuItemId: i.menuItemId }));
    r.data.skipped.forEach((m) => toast.error(m, { duration: 6000 }));
    if (r.data.items.length) {
      toast.success("Items added at today's prices");
      router.push("/cart");
    }
  }

  const pill = (a) => `rounded-full border px-4 py-1 text-sm ${a ? "border-brand-gold bg-brand-gold font-semibold text-brand-black" : "border-neutral-700"}`;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-3 text-2xl font-bold text-brand-gold">My orders</h1>
      <div className="mb-4 flex gap-2">
        <button onClick={() => setTab("today")} className={pill(tab === "today")}>Today</button>
        <button onClick={() => setTab("all")} className={pill(tab === "all")}>History</button>
      </div>

      {loadError ? (
        <div className="py-8 text-center">
          <p className="mb-3 text-red-500">{loadError}</p>
          <button onClick={() => setAttempt((n) => n + 1)} className="rounded border border-brand-gold px-4 py-2 text-brand-gold">Try again</button>
        </div>
      ) : !orders ? (
        <p className="text-gray-400">Loading...</p>
      ) : orders.length === 0 ? (
        <div className="py-8 text-center">
          <p className="mb-3 text-gray-300">{tab === "today" ? "No orders today." : "No orders yet."}</p>
          <Link href="/menu" className="rounded bg-brand-red px-5 py-2 font-bold">Order now</Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o._id} className="rounded-lg border border-neutral-800 bg-neutral-900 p-3">
              <div className="flex justify-between">
                <Link href={`/orders/${o._id}`} className="font-semibold text-brand-gold">Bill #{o.billNo}</Link>
                <span className={`text-sm ${o.status === "cancelled" ? "text-red-500" : o.status === "delivered" || o.status === "picked-up" ? "text-green-500" : "text-brand-orange"}`}>{o.orderType === "takeaway" ? "🥡 " : ""}{STATUS_LABEL[o.status]}</span>
              </div>
              <p className="text-sm text-gray-400">{fmtDate(o.createdAt)}</p>
              {o.paymentStatus === "refunded" && <p className="mt-1 text-sm text-gray-400">Refunded</p>}
              <p className="mt-1 text-sm text-gray-300">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="font-bold">₹{o.total}</span>
                <div className="flex gap-3 text-sm">
                  <Link href={`/orders/${o._id}`} className="text-brand-gold">Track</Link>
                  <button onClick={() => reorder(o)} className="rounded border border-brand-gold px-3 py-0.5 text-brand-gold">Reorder</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

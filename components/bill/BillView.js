"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import Bill from "@/components/bill/Bill";
import { api } from "@/lib/fetcher";
import { shareBillOnWhatsApp, hasWhatsAppNumber } from "@/lib/shareBill";

// Loads one order (API enforces ownership) and shows it with Print + paper size toggle.
// `apiBase` / `toOrder` let it show other bills (dine-in) in the same layout; ?print=1 opens the print dialog.
export default function BillView({ params, backHref, apiBase = "/api/orders", toOrder = (x) => x }) {
  const { id } = use(params);
  const [order, setOrder] = useState(null);
  const [err, setErr] = useState("");
  const [size, setSize] = useState("80mm");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("bill_size");
      if (saved === "a4" || saved === "80mm") setSize(saved);
    } catch {}
    api(`${apiBase}/${id}`).then((r) => (r.success ? setOrder(toOrder(r.data)) : setErr(r.error)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // Straight after checkout the bill page opens with ?print=1: print once it has drawn
  useEffect(() => {
    if (!order) return;
    if (new URLSearchParams(window.location.search).get("print") === "1") {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [order]);

  function pick(s) {
    setSize(s);
    try {
      localStorage.setItem("bill_size", s);
    } catch {}
  }

  if (err) return <p className="text-red-500">{err}</p>;
  if (!order) return <p className="text-gray-400">Loading...</p>;

  return (
    <div>
      {/* Page size for the print dialog follows the toggle */}
      <style>{size === "a4" ? "@page { size: A4; margin: 10mm; }" : "@page { size: 80mm auto; margin: 2mm; }"}</style>
      <div className="no-print mb-4 flex flex-wrap items-center gap-3">
        <Link href={backHref} className="text-brand-gold">← Back</Link>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <button onClick={() => pick("80mm")} className={`rounded border px-3 py-1 ${size === "80mm" ? "border-brand-gold bg-brand-gold text-brand-black" : "border-neutral-600"}`}>80mm</button>
          <button onClick={() => pick("a4")} className={`rounded border px-3 py-1 ${size === "a4" ? "border-brand-gold bg-brand-gold text-brand-black" : "border-neutral-600"}`}>A4</button>
          <button onClick={() => window.print()} className="rounded bg-brand-red px-4 py-1 font-bold">🖨 Print</button>
          {order.status !== "cancelled" && hasWhatsAppNumber(order.phone) && (
            <button
              onClick={() => shareBillOnWhatsApp({ imageUrl: `${apiBase}/${id}/receipt`, billNo: order.billNo, total: order.total, phone: order.phone, name: order.customerName || order.user?.name })}
              className="rounded bg-green-600 px-4 py-1 font-bold text-white"
            >
              📲 WhatsApp
            </button>
          )}
        </div>
      </div>
      <Bill order={order} size={size} />
    </div>
  );
}

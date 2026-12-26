"use client";
import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/fetcher";

const time = (d) => new Date(d).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });

// Kitchen slip for one round (?k=index, default the latest): dishes only, no prices. Prints itself.
export default function KotPage({ params }) {
  const { id } = use(params);
  const sp = useSearchParams();
  const [bill, setBill] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api(`/api/dine/${id}`).then((r) => (r.success ? setBill(r.data) : setErr(r.error)));
  }, [id]);
  useEffect(() => {
    if (bill?.kots?.length && sp.get("print") === "1") {
      const t = setTimeout(() => window.print(), 400);
      return () => clearTimeout(t);
    }
  }, [bill, sp]);

  if (err) return <p className="text-red-500">{err}</p>;
  if (!bill) return <p className="text-gray-400">Loading...</p>;
  if (!bill.kots?.length) return <p className="text-gray-400">No kitchen slip for this bill yet.</p>;
  const k = Math.min(Math.max(Number(sp.get("k") ?? bill.kots.length - 1) || 0, 0), bill.kots.length - 1);
  const kot = bill.kots[k];

  return (
    <div>
      <style>{"@page { size: 80mm auto; margin: 2mm; }"}</style>
      <div className="no-print mb-4 flex items-center gap-3">
        <Link href="/admin/dine" className="text-brand-gold">← Billing</Link>
        <button onClick={() => window.print()} className="btn-primary ml-auto px-4 py-1.5 text-sm">🖨 Print kitchen slip</button>
      </div>
      <div className="bill mx-auto w-[76mm] bg-white p-3 font-mono text-[13px] leading-snug text-black">
        <p className="text-center text-base font-extrabold">KITCHEN ORDER</p>
        <p className="text-center font-bold">DINE-IN · {bill.name}</p>
        <hr className="my-2 border-dashed border-black" />
        <div className="flex justify-between"><span>Bill #{bill.billNo}</span><span>Slip {k + 1}</span></div>
        <div className="flex justify-between"><span></span><span>{time(kot.at)}</span></div>
        <hr className="my-2 border-dashed border-black" />
        {kot.items.map((i, idx) => (
          <div key={idx} className="flex gap-2 text-[15px] font-bold">
            <span className="w-8">{i.qty}x</span>
            <span>{i.name} <span className="font-normal">({i.variant})</span></span>
          </div>
        ))}
        {bill.note && (
          <>
            <hr className="my-2 border-dashed border-black" />
            <p className="font-bold">NOTE: {bill.note}</p>
          </>
        )}
      </div>
    </div>
  );
}

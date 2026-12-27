"use client";
import { PAYMENT_LABEL, fmtDate, pickupLabel } from "@/components/shop/status";
import { shareBillOnWhatsApp, hasWhatsAppNumber } from "@/lib/shareBill";

const NEXT = {
  delivery: {
    placed: ["preparing", "Start preparing"],
    preparing: ["out-for-delivery", "Out for delivery"],
    "out-for-delivery": ["delivered", "Mark delivered"],
  },
  takeaway: {
    placed: ["preparing", "Start preparing"],
    preparing: ["ready", "Ready for pickup"],
    ready: ["picked-up", "Mark picked up"],
  },
};

const PAY_BADGE = {
  paid: "bg-green-900/40 text-green-400",
  pending: "bg-white/5 text-gray-400",
  refunded: "bg-blue-900/40 text-blue-300",
  failed: "bg-red-900/40 text-red-400",
};

export default function OrderCard({ order, onStatus, onSeen, busy }) {
  const o = order;
  const fresh = o.status === "placed" && !o.seenByAdmin;
  const takeaway = o.orderType === "takeaway";
  const next = NEXT[takeaway ? "takeaway" : "delivery"][o.status];
  const addr = o.addressSnapshot;
  return (
    <div className={`rounded-2xl border p-4 text-sm transition-shadow ${fresh ? "animate-glow-ring border-brand-orange bg-brand-orange/10" : "border-white/5 bg-brand-panel"}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-base font-bold text-brand-gold">#{o.billNo}</p>
            {takeaway && <span className="rounded-full bg-brand-orange px-2 py-0.5 text-[11px] font-bold text-brand-black">🥡 Takeaway</span>}
          </div>
          <p className="text-xs text-gray-500">{fmtDate(o.createdAt)}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold">₹{o.total}</p>
          <span className={`rounded-full px-2 py-0.5 text-[11px] ${PAY_BADGE[o.paymentStatus] || PAY_BADGE.pending}`}>
            {PAYMENT_LABEL[o.paymentMethod]} · {o.paymentStatus}
          </span>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2">
        <span className="min-w-0">
          <span className="block truncate font-semibold">👤 {o.user?.name || "Customer"}</span>
          {o.user?.phone && o.user.phone !== o.phone && <span className="block text-xs text-gray-400">Account no: {o.user.phone}</span>}
        </span>
        {o.phone ? (
          <a href={`tel:${o.phone}`} className="shrink-0 rounded-lg bg-brand-gold/15 px-3 py-1.5 text-base font-bold tracking-wide text-brand-gold">📞 {o.phone}</a>
        ) : (
          <span className="text-xs text-gray-500">No phone</span>
        )}
      </div>

      <ul className="mt-3 space-y-1">
        {o.items.map((i, idx) => (
          <li key={idx} className="flex gap-2">
            <span className="font-semibold text-brand-gold">{i.qty}×</span>
            <span>
              {i.name} <span className="text-gray-500">({i.variant})</span>
              {i.addons?.length > 0 && <span className="block text-xs text-gray-400">+ {i.addons.map((a) => a.name).join(", ")}</span>}
            </span>
          </li>
        ))}
      </ul>

      {o.note && <p className="mt-3 rounded-xl border border-brand-orange/30 bg-brand-orange/10 px-3 py-2 text-brand-orange">📝 {o.note}</p>}
      {takeaway && (
        <p className="mt-3 rounded-xl bg-black/30 px-3 py-2 text-xs text-gray-300">⏰ Pickup: <b className="text-white">{pickupLabel(o)}</b></p>
      )}
      {!takeaway && addr?.line && (
        <p className="mt-3 text-xs text-gray-400">📍 {addr.line}{addr.landmark ? `, ${addr.landmark}` : ""} - {addr.pincode}</p>
      )}

      {/* Big, thumb-friendly buttons; wrap onto two rows on narrow screens */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        {fresh && (
          <button onClick={() => onSeen(o)} className="btn col-span-2 bg-brand-orange py-2 text-sm text-brand-black">✓ Acknowledge</button>
        )}
        {next && (
          <button disabled={busy} onClick={() => onStatus(o, next[0])} className="btn-primary col-span-2 py-2 text-sm">
            {busy ? "Updating..." : `${next[1]} →`}
          </button>
        )}
        {o.phone && <a href={`tel:${o.phone}`} className="btn bg-green-600 py-2 text-sm font-semibold text-white hover:bg-green-500">📞 Call customer</a>}
        <a href={`/admin/orders/${o._id}/bill`} target="_blank" rel="noreferrer" className="btn border border-white/10 py-2 text-sm text-gray-200 hover:bg-white/5">🧾 Bill</a>
        {hasWhatsAppNumber(o.phone) && <button onClick={() => shareBillOnWhatsApp({ imageUrl: `/api/orders/${o._id}/receipt`, billNo: o.billNo, total: o.total, phone: o.phone, name: o.user?.name })} className="btn border border-green-700/60 py-2 text-sm text-green-400 hover:bg-green-900/20">📲 Send bill</button>}
        {next ? (
          <button disabled={busy} onClick={() => onStatus(o, "cancelled")} className="btn border border-red-800/60 py-2 text-sm text-red-400 hover:bg-red-900/20">Cancel</button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

// Draws a bill as a JPG that looks like an 80 mm thermal receipt (576 px wide = 72 mm printable at 203 dpi).
// Uses next/og (built into Next) to draw and sharp to turn it into a JPG. Server only.
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { SHOP } from "@/lib/config";

const W = 576;
const PAY = { cod: "Cash on delivery", upi_on_delivery: "UPI on delivery", pay_at_shop: "Pay at shop", online: "Paid online", cash: "Cash", upi: "UPI", card: "Card" };
const rs = (n) => `Rs. ${(Math.round((Number(n) || 0) * 100) / 100).toFixed(2)}`;
const when = (d) =>
  new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(d || Date.now()));

// One shape for both online orders and dine-in bills
export function receiptFromOrder(o, customerName = "") {
  return {
    billNo: o.billNo,
    date: o.createdAt,
    kind: o.orderType === "takeaway" ? "TAKEAWAY" : "HOME DELIVERY",
    customer: customerName,
    phone: o.phone,
    items: o.items.map((i) => ({ name: i.name, variant: i.variant, qty: i.qty, total: i.lineTotal })),
    subtotal: o.subtotal,
    discount: o.discount,
    discountLabel: o.coupon?.code ? `Coupon ${o.coupon.code}` : "Discount",
    deliveryFee: o.orderType === "takeaway" ? null : o.deliveryFee,
    total: o.total,
    payment: `${PAY[o.paymentMethod] || o.paymentMethod}${o.paymentStatus === "paid" ? " (paid)" : ""}`,
  };
}
export function receiptFromDineBill(b) {
  return {
    billNo: b.billNo,
    date: b.paidAt || b.createdAt,
    kind: `DINE-IN · ${b.name}`,
    customer: b.customerName,
    phone: b.phone,
    items: b.items.map((i) => ({ name: i.name, variant: i.variant, qty: i.qty, total: i.lineTotal })),
    subtotal: b.subtotal,
    discount: b.discount,
    discountLabel: b.discountType === "percent" ? `Discount ${b.discountValue}%` : "Discount",
    deliveryFee: null,
    total: b.total,
    payment: b.status === "paid" ? `${PAY[b.paymentMethod] || b.paymentMethod} (paid)` : "Not paid yet",
  };
}

const row = { display: "flex", justifyContent: "space-between", width: "100%" };
const dash = { display: "flex", width: "100%", borderTop: "2px dashed #000", marginTop: 18, marginBottom: 12 };

export async function renderReceiptJpg(r) {
  const lines = r.items.reduce((n, i) => n + 1 + (i.name.length + i.variant.length > 26 ? 1 : 0), 0);
  const height = 520 + lines * 36 + (r.customer || r.phone ? 40 : 0) + (r.discount > 0 ? 34 : 0) + (r.deliveryFee != null ? 34 : 0);

  const png = new ImageResponse(
    (
      <div style={{ display: "flex", flexDirection: "column", width: W, height, background: "#fff", color: "#000", padding: "28px 30px", fontSize: 24 }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%" }}>
          <div style={{ display: "flex", fontSize: 34, fontWeight: 700 }}>MAHARAJA</div>
          <div style={{ display: "flex", fontSize: 22, fontWeight: 700 }}>CHINESE FOOD COURT</div>
          <div style={{ display: "flex", fontSize: 17, textAlign: "center", marginTop: 6 }}>{SHOP.address}</div>
          <div style={{ display: "flex", fontSize: 17 }}>Ph: {SHOP.phones.join(" / ")}</div>
        </div>
        <div style={dash} />
        <div style={row}><span style={{ fontWeight: 700 }}>Bill #{r.billNo}</span><span style={{ fontSize: 20 }}>{when(r.date)}</span></div>
        <div style={{ display: "flex", fontWeight: 700, marginTop: 4 }}>{r.kind}</div>
        {(r.customer || r.phone) && (
          <div style={{ display: "flex", fontSize: 20, marginTop: 4 }}>{[r.customer, r.phone].filter(Boolean).join(" · ")}</div>
        )}
        <div style={dash} />
        <div style={{ ...row, fontWeight: 700, fontSize: 20 }}><span>ITEM</span><span>AMOUNT</span></div>
        {r.items.map((i, k) => (
          <div key={k} style={{ ...row, marginTop: 8, fontSize: 22 }}>
            <span style={{ display: "flex", width: 400 }}>{`${i.qty} x ${i.name} (${i.variant})`}</span>
            <span>{rs(i.total)}</span>
          </div>
        ))}
        <div style={dash} />
        <div style={row}><span>Subtotal</span><span>{rs(r.subtotal)}</span></div>
        {r.discount > 0 && <div style={{ ...row, marginTop: 6 }}><span>{r.discountLabel}</span><span>- {rs(r.discount)}</span></div>}
        {r.deliveryFee != null && <div style={{ ...row, marginTop: 6 }}><span>Delivery</span><span>{r.deliveryFee > 0 ? rs(r.deliveryFee) : "FREE"}</span></div>}
        <div style={dash} />
        <div style={{ ...row, fontSize: 32, fontWeight: 700 }}><span>TOTAL</span><span>{rs(r.total)}</span></div>
        <div style={{ display: "flex", marginTop: 8, fontSize: 20 }}>Payment: {r.payment}</div>
        <div style={dash} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: "100%", fontSize: 20 }}>
          <span>Thank you! Visit again</span>
        </div>
      </div>
    ),
    { width: W, height }
  );
  const buf = Buffer.from(await png.arrayBuffer());
  return sharp(buf).flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
}

import { SHOP } from "@/lib/config";
import { PAYMENT_LABEL } from "@/components/shop/status";

const fmt = (d) =>
  new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Printable bill. `size` is "80mm" (thermal) or "a4".
export default function Bill({ order, size = "80mm" }) {
  const o = order;
  const customer = o.user?.name || o.customerName || "";
  const dine = o.orderType === "dine_in";
  const row = "flex justify-between";
  return (
    <div id="bill" className={`bill mx-auto bg-white p-3 text-[12px] leading-snug text-black ${size === "a4" ? "bill-a4 max-w-[190mm] text-[14px]" : "bill-80 w-[76mm]"}`}>
      <div className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={SHOP.logo} alt="" className="mx-auto h-16 w-16" />
        <p className="text-base font-extrabold tracking-wide">{SHOP.name.toUpperCase()}</p>
        <p>{SHOP.address}</p>
        <p>{SHOP.phones.join(" / ")}</p>
      </div>

      <hr className="my-2 border-dashed border-black" />
      <div className={row}><span>Bill No: <b>{String(o.billNo).padStart(4, "0")}</b></span><span>{fmt(o.createdAt)}</span></div>
      {o.orderType === "takeaway" && <p className="font-bold">TAKEAWAY (pickup from shop)</p>}
      {dine && <p className="font-bold">DINE-IN · {o.name}</p>}
      {customer && <p>Customer: {customer}</p>}
      {o.phone && <p>Phone: {o.phone}</p>}
      {o.addressSnapshot?.line && (
        <p>Address: {o.addressSnapshot.line}{o.addressSnapshot.landmark ? `, ${o.addressSnapshot.landmark}` : ""} - {o.addressSnapshot.pincode}</p>
      )}
      <hr className="my-2 border-dashed border-black" />

      <table className="w-full">
        <thead>
          <tr className="text-left"><th>Item</th><th className="text-center">Qty</th><th className="text-right">Amount</th></tr>
        </thead>
        <tbody>
          {o.items.map((i, idx) => (
            <tr key={idx} className="align-top">
              <td>
                {i.name} ({i.variant})
                {i.addons?.map((a) => (
                  <div key={a.name} className="pl-2">+ {a.name} (₹{a.price})</div>
                ))}
                <div className="pl-2 text-[11px]">@ ₹{i.unitPrice}</div>
              </td>
              <td className="text-center">{i.qty}</td>
              <td className="text-right">{i.lineTotal}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <hr className="my-2 border-dashed border-black" />
      <div className={row}><span>Subtotal</span><span>{o.subtotal}</span></div>
      {o.discount > 0 && <div className={row}><span>Discount{o.coupon?.code ? ` (${o.coupon.code})` : ""}</span><span>-{o.discount}</span></div>}
      {o.orderType !== "takeaway" && !dine && <div className={row}><span>Delivery</span><span>{o.deliveryFee}</span></div>}
      <div className={`${row} mt-1 border-t border-black pt-1 text-base font-extrabold`}><span>TOTAL</span><span>₹{o.total}</span></div>
      <p className="mt-1">Payment: {PAYMENT_LABEL[o.paymentMethod]} ({o.paymentStatus})</p>
      {o.status === "cancelled" && <p className="font-bold">*** ORDER CANCELLED ***</p>}
      {o.note && <p>Note: {o.note}</p>}
      <p className="mt-3 text-center font-semibold">Thank you, visit again!</p>
    </div>
  );
}

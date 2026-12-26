export default function Totals({ p }) {
  const row = "flex justify-between";
  return (
    <div className="space-y-1 text-sm">
      <div className={row}><span>Subtotal</span><span>₹{p.subtotal}</span></div>
      {p.discount > 0 && (
        <div className={`${row} text-green-500`}><span>Discount{p.coupon ? ` (${p.coupon.code})` : ""}</span><span>−₹{p.discount}</span></div>
      )}
      {p.orderType === "takeaway" ? (
        <div className={row}><span>Takeaway</span><span>No delivery charge</span></div>
      ) : (
        <div className={row}><span>Delivery</span><span>{p.deliveryFee === 0 ? "FREE" : `₹${p.deliveryFee}`}</span></div>
      )}
      <div className={`${row} border-t border-neutral-700 pt-2 text-lg font-bold text-brand-gold`}><span>Total</span><span>₹{p.total}</span></div>
    </div>
  );
}

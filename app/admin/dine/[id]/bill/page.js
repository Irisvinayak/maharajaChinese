"use client";
import BillView from "@/components/bill/BillView";

// A dine-in bill shown in the normal bill layout (80mm / A4, Print)
const toOrder = (b) => ({
  ...b,
  orderType: "dine_in",
  createdAt: b.paidAt || b.createdAt,
  deliveryFee: 0,
  paymentMethod: b.paymentMethod || "",
  paymentStatus: b.status === "paid" ? "paid" : b.status === "open" ? "not paid yet" : "cancelled",
  status: b.status === "cancelled" ? "cancelled" : "",
});

export default function DineBillPage({ params }) {
  return <BillView params={params} backHref="/admin/dine" apiBase="/api/dine" toOrder={toOrder} />;
}

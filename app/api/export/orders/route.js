import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import { fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dayRange } from "@/lib/dates";
import { toCsv, csvResponse } from "@/lib/csv";
import { ADMIN_VISIBLE } from "@/lib/orderOps";
import DineBill from "@/models/DineBill";

// ?from=YYYY-MM-DD&to=YYYY-MM-DD (IST, inclusive). Defaults to today.
export async function GET(req) {
  const { error } = await requireAdmin();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const a = dayRange(sp.get("from"));
  const b = dayRange(sp.get("to") || sp.get("from"));
  if (b.end < a.start) return fail("Invalid date range");
  await connectDB();
  const orders = await Order.find({ ...ADMIN_VISIBLE, createdAt: { $gte: a.start, $lt: b.end } }).populate("user", "name").sort({ createdAt: 1 }).lean();
  const rows = orders.map((o) => [
    o.billNo,
    new Date(o.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    o.orderType === "takeaway" ? "Takeaway" : "Delivery",
    o.user?.name || "",
    o.phone,
    o.items.map((i) => `${i.qty}x ${i.name} (${i.variant})${i.addons?.length ? " + " + i.addons.map((x) => x.name).join("/") : ""}`).join("; "),
    o.subtotal,
    o.discount,
    o.coupon?.code || "",
    o.deliveryFee,
    o.total,
    o.status,
    o.paymentMethod,
    o.paymentStatus,
    o.orderType === "takeaway" ? `Pickup ${o.pickupInMinutes ? `in ${o.pickupInMinutes} min` : "ASAP"}` : `${o.addressSnapshot?.line || ""} ${o.addressSnapshot?.pincode || ""}`,
  ]);
  // Dine-in bills closed in the same dates (paid or cancelled)
  const dine = await DineBill.find({ status: { $in: ["paid", "cancelled"] }, $or: [{ paidAt: { $gte: a.start, $lt: b.end } }, { cancelledAt: { $gte: a.start, $lt: b.end } }] }).lean();
  for (const d of dine) {
    rows.push([
      d.billNo,
      new Date(d.paidAt || d.cancelledAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      "Dine-in",
      d.customerName || "",
      d.phone || "",
      d.items.map((i) => `${i.qty}x ${i.name} (${i.variant})`).join("; "),
      d.subtotal,
      d.discount,
      "",
      0,
      d.total,
      d.status === "paid" ? "paid" : `cancelled: ${d.cancelReason}`,
      d.paymentMethod || "",
      d.status === "paid" ? "paid" : "-",
      d.name,
    ]);
  }
  rows.sort((x, y) => x[0] - y[0]);
  const head = ["Bill No", "Date", "Type", "Customer", "Phone", "Items", "Subtotal", "Discount", "Coupon", "Delivery", "Total", "Status", "Payment", "Payment Status", "Address / Table"];
  return csvResponse(`orders-${a.date}_${b.date}.csv`, toCsv(head, rows));
}

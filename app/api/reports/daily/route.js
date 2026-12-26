import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import MenuItem from "@/models/MenuItem";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dayRange, periodRange, istDateString } from "@/lib/dates";
import { ADMIN_VISIBLE } from "@/lib/orderOps";
import DineBill from "@/models/DineBill";

// Admin report (also feeds the dashboard). Sales exclude cancelled orders.
// ?date=YYYY-MM-DD for one day (default today), or ?from=YYYY-MM-DD&to=YYYY-MM-DD for a period (IST, inclusive).
export async function GET(req) {
  const { error } = await requireAdmin();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  let date, start, end, from, to;
  if (sp.get("from") || sp.get("to")) {
    const p = periodRange(sp.get("from"), sp.get("to"));
    if (p.error) return fail(p.error);
    ({ start, end, from, to } = p);
    date = from === to ? from : null;
  } else {
    ({ date, start, end } = dayRange(sp.get("date")));
    from = to = date;
  }
  await connectDB();

  const orders = await Order.find({ ...ADMIN_VISIBLE, createdAt: { $gte: start, $lt: end } }).lean();
  const live = orders.filter((o) => o.status !== "cancelled");
  // Dine-in bills paid that day count as sales too (cancelled ones do not)
  const dineBills = await DineBill.find({ status: "paid", paidAt: { $gte: start, $lt: end } }).lean();
  const openDine = await DineBill.countDocuments({ status: "open" });

  const byStatus = {};
  for (const o of orders) byStatus[o.status] = (byStatus[o.status] || 0) + 1;

  const ids = [...new Set([...live, ...dineBills].flatMap((o) => o.items.map((i) => String(i.menuItem))))];
  const cats = new Map((await MenuItem.find({ _id: { $in: ids } }).select("category").lean()).map((m) => [String(m._id), m.category]));
  const byCategory = {};
  const dishes = {};
  for (const o of [...live, ...dineBills]) {
    for (const i of o.items) {
      const c = cats.get(String(i.menuItem)) || "Other";
      byCategory[c] = (byCategory[c] || 0) + i.lineTotal;
      const d = (dishes[i.name] ||= { name: i.name, qty: 0, sales: 0 });
      d.qty += i.qty;
      d.sales += i.lineTotal;
    }
  }
  const coupons = {};
  for (const o of live) {
    if (!o.coupon?.code) continue;
    const c = (coupons[o.coupon.code] ||= { code: o.coupon.code, uses: 0, discount: 0 });
    c.uses += 1;
    c.discount += o.discount || 0;
  }

  const byType = {
    delivery: { count: 0, sales: 0 },
    takeaway: { count: 0, sales: 0 },
    dine_in: { count: dineBills.length, sales: dineBills.reduce((s, b) => s + b.total, 0) },
  };
  for (const o of live) {
    const t = o.orderType === "takeaway" ? "takeaway" : "delivery"; // old orders have no type: delivery
    byType[t].count += 1;
    byType[t].sales += o.total;
  }

  const [pending, outOfStock] = await Promise.all([
    Order.countDocuments({ ...ADMIN_VISIBLE, status: { $in: ["placed", "preparing", "ready"] } }),
    MenuItem.countDocuments({ $or: [{ isAvailable: false }, { stockCount: 0 }] }),
  ]);

  // Day by day (for periods longer than one day)
  const byDay = {};
  const addDay = (d, total, isCount = true) => {
    const k = istDateString(d);
    const x = (byDay[k] ||= { date: k, orders: 0, sales: 0 });
    if (isCount) x.orders += 1;
    x.sales += total;
  };
  for (const o of orders) addDay(o.createdAt, o.status === "cancelled" ? 0 : o.total);
  for (const b of dineBills) addDay(b.paidAt, b.total);

  return ok({
    date,
    from,
    to,
    byDay: Object.values(byDay).sort((a, b) => a.date.localeCompare(b.date)),
    orderCount: orders.length + dineBills.length,
    sales: live.reduce((s, o) => s + o.total, 0) + byType.dine_in.sales,
    openDineBills: openDine,
    byStatus,
    salesByCategory: Object.entries(byCategory).map(([category, sales]) => ({ category, sales })).sort((a, b) => b.sales - a.sales),
    topDishes: Object.values(dishes).sort((a, b) => b.qty - a.qty).slice(0, 5),
    coupons: Object.values(coupons),
    pending,
    outOfStock,
    byType,
  });
}

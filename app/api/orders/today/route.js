import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import { ok } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { dayRange } from "@/lib/dates";
import { ADMIN_VISIBLE } from "@/lib/orderOps";

// Today's orders (IST day). Customers: own only. Admin: all. Admin may pass ?date=YYYY-MM-DD.
export async function GET(req) {
  const { session, error } = await requireUser();
  if (error) return error;
  const isAdmin = session.user.role === "admin";
  const { start, end } = dayRange(isAdmin ? new URL(req.url).searchParams.get("date") : null);
  const q = { createdAt: { $gte: start, $lt: end } };
  if (!isAdmin) q.user = session.user.id;
  else Object.assign(q, ADMIN_VISIBLE);
  await connectDB();
  return ok(await Order.find(q).sort({ createdAt: -1 }).populate("user", "name phone").lean());
}

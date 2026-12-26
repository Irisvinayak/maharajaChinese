import { connectDB } from "@/lib/db";
import User from "@/models/User";
import Order from "@/models/Order";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_VISIBLE } from "@/lib/orderOps";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  await connectDB();
  const [users, stats] = await Promise.all([
    User.find({ role: "user" }).select("name phone email birthDate adminSeen createdAt").sort({ createdAt: -1 }).lean(),
    Order.aggregate([
      { $match: { ...ADMIN_VISIBLE, status: { $ne: "cancelled" } } },
      { $group: { _id: "$user", orders: { $sum: 1 }, spent: { $sum: "$total" } } },
    ]),
  ]);
  const byUser = new Map(stats.map((s) => [String(s._id), s]));
  return ok(
    users.map((u) => ({ ...u, orders: byUser.get(String(u._id))?.orders || 0, spent: byUser.get(String(u._id))?.spent || 0 }))
  );
}

import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/pricing";
import { ADMIN_VISIBLE } from "@/lib/orderOps";

// Admin polling endpoint. `since` = ms timestamp. Returns:
//   unseen  : orders placed and not yet acknowledged (drives the looping alert)
//   newSince: orders created after `since`
export async function GET(req) {
  const { error } = await requireAdmin();
  if (error) return error;
  const since = Number(new URL(req.url).searchParams.get("since")) || 0;
  await connectDB();
  const [unseen, newSince, settings] = await Promise.all([
    Order.countDocuments({ ...ADMIN_VISIBLE, seenByAdmin: false, status: "placed" }),
    Order.countDocuments({ ...ADMIN_VISIBLE, createdAt: { $gt: new Date(since) } }),
    getSettings(),
  ]);
  return ok({ unseen, newSince, alertsEnabled: settings.alertsEnabled, now: Date.now() });
}

import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import { ok, fail } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { resolveCart } from "@/lib/pricing";

// Rebuilds cart items from an old order. Prices are NOT copied: the cart re-prices at current rates.
export async function POST(req, { params }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const order = await Order.findOne({ _id: id, user: session.user.id }).lean();
  if (!order) return fail("Not found", 404);

  const skipped = [];
  const items = [];
  for (const i of order.items) {
    const item = { menuItemId: String(i.menuItem), variant: i.variant, qty: i.qty };
    const { lines, issues } = await resolveCart([item]);
    if (issues.length || !lines.length) {
      skipped.push(issues[0]?.message || `${i.name} is unavailable`);
      continue;
    }
    items.push({ ...item, name: lines[0].name, type: lines[0].type, image: lines[0].image });
  }
  return ok({ items, skipped });
}

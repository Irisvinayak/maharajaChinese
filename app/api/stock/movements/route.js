import { connectDB } from "@/lib/db";
import StockMovement from "@/models/StockMovement";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dayRange } from "@/lib/dates";
import { MOVEMENT_TYPES } from "@/lib/stock";

// Admin: history across all items. ?from=YYYY-MM-DD&to=YYYY-MM-DD (IST, default today) ?type=
export async function GET(req) {
  const { error } = await requireAdmin();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const a = dayRange(sp.get("from"));
  const b = dayRange(sp.get("to") || sp.get("from"));
  const q = { createdAt: { $gte: a.start, $lt: b.end } };
  if (MOVEMENT_TYPES.includes(sp.get("type"))) q.type = sp.get("type");
  await connectDB();
  return ok(await StockMovement.find(q).sort({ createdAt: -1 }).limit(500).lean());
}

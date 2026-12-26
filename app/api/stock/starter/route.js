import { connectDB } from "@/lib/db";
import Ingredient from "@/models/Ingredient";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { STARTER_ITEMS } from "@/lib/stock";

// Admin: add the common starter items that are not there yet (quantity 0). Safe to run twice.
export async function POST() {
  const { error } = await requireAdmin();
  if (error) return error;
  await connectDB();
  let added = 0;
  for (const it of STARTER_ITEMS) {
    const r = await Ingredient.updateOne({ nameKey: it.name.toLowerCase() }, { $setOnInsert: { ...it, nameKey: it.name.toLowerCase(), quantity: 0 } }, { upsert: true });
    added += r.upsertedCount || 0;
  }
  return ok({ added, total: STARTER_ITEMS.length });
}

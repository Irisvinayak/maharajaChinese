import { connectDB } from "@/lib/db";
import Ingredient from "@/models/Ingredient";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { ingredientSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { applyMovement, stockSummary } from "@/lib/stockOps";
import { STOCK_CATEGORIES } from "@/lib/stock";

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Admin: list kitchen stock. ?search= ?category= ?low=1 (low or out only) ?archived=1 (archived items instead)
export async function GET(req) {
  const { error } = await requireAdmin();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  const q = { isActive: sp.get("archived") !== "1" };
  if (sp.get("category") && STOCK_CATEGORIES.includes(sp.get("category"))) q.category = sp.get("category");
  if (sp.get("search")) q.name = { $regex: escapeRe(sp.get("search").slice(0, 50)), $options: "i" };
  if (sp.get("low") === "1") q.$expr = { $or: [{ $lte: ["$quantity", 0] }, { $and: [{ $gt: ["$lowStockLevel", 0] }, { $lte: ["$quantity", "$lowStockLevel"] }] }] };
  await connectDB();
  const [items, summary] = await Promise.all([Ingredient.find(q).sort({ category: 1, name: 1 }).lean(), stockSummary()]);
  return ok({ items, summary });
}

// Admin: add an item. Opening stock (if any) is recorded as the first history entry.
export async function POST(req) {
  const { session, error: authError } = await requireAdmin();
  if (authError) return authError;
  const { data, error } = parse(ingredientSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const nameKey = data.name.toLowerCase();
  const existing = await Ingredient.findOne({ nameKey }).lean();
  if (existing) return fail(existing.isActive ? "An item with this name already exists" : "This item is archived. Restore it instead.", 409);
  const { quantity, ...fields } = data;
  let item;
  try {
    item = await Ingredient.create({ ...fields, nameKey, quantity: 0 });
  } catch (e) {
    if (e?.code === 11000) return fail("An item with this name already exists", 409);
    throw e;
  }
  if (quantity > 0) {
    const r = await applyMovement(item._id, { type: "adjustment", qty: quantity, note: "Opening stock" }, session.user);
    if (r.error) return fail(r.error, r.status);
    return ok(r.item, 201);
  }
  return ok(item, 201);
}

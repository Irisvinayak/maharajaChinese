// Server-side kitchen-stock operations.
import Ingredient from "@/models/Ingredient";
import StockMovement from "@/models/StockMovement";
import { roundQty } from "@/lib/stock";

const EPS = 1e-9;

// Applies one stock movement atomically and records it in the history.
// purchase: +qty (and remembers the price) · usage / wastage: -qty (never below 0) · adjustment: set to qty (physical count)
// Returns { item, movement } or { error, status }.
export async function applyMovement(ingredientId, { type, qty, unitCost, note }, user) {
  qty = roundQty(qty);
  const base = { _id: ingredientId, isActive: true };
  let before = null;
  let after = null;

  if (type === "adjustment") {
    before = await Ingredient.findOneAndUpdate(base, { $set: { quantity: qty } }, { new: false });
    if (before) after = { ...before.toObject(), quantity: qty };
  } else {
    const delta = type === "purchase" ? qty : -qty;
    const filter = type === "purchase" ? base : { ...base, quantity: { $gte: qty - EPS } };
    const set = { quantity: { $round: [{ $add: ["$quantity", delta] }, 3] } };
    if (type === "purchase" && unitCost != null) set.costPerUnit = roundQty(unitCost);
    after = await Ingredient.findOneAndUpdate(filter, [{ $set: set }], { new: true, updatePipeline: true });
    if (after) after = after.toObject();
  }

  if (!after) {
    const exists = await Ingredient.findById(ingredientId).select("isActive quantity unit name").lean();
    if (!exists) return { error: "Item not found", status: 404 };
    if (!exists.isActive) return { error: "This item is archived. Restore it first.", status: 400 };
    return { error: `Only ${exists.quantity} ${exists.unit} of ${exists.name} in stock`, status: 400 };
  }

  const delta = type === "adjustment" ? roundQty(qty - before.quantity) : type === "purchase" ? qty : -qty;
  const cost = type === "purchase" ? roundQty(unitCost ?? after.costPerUnit ?? 0) : roundQty(after.costPerUnit || 0);
  try {
    const movement = await StockMovement.create({
      ingredient: after._id,
      ingredientName: after.name,
      unit: after.unit,
      type,
      qty,
      delta,
      quantityAfter: after.quantity,
      unitCost: cost,
      totalCost: type === "purchase" ? Math.round(qty * cost * 100) / 100 : 0,
      note: note || "",
      by: user?.id || null,
      byName: user?.name || "",
    });
    return { item: after, movement };
  } catch (e) {
    // Keep stock and history in step: undo the stock change if the history entry could not be saved
    await Ingredient.updateOne({ _id: ingredientId }, [{ $set: { quantity: { $round: [{ $subtract: ["$quantity", delta] }, 3] } } }], { updatePipeline: true });
    console.error("Stock movement save failed:", e);
    return { error: "Could not save. Please try again.", status: 500 };
  }
}

// Totals for the page header and dashboard
export async function stockSummary() {
  const now = new Date();
  const ist = new Date(now.getTime() + 5.5 * 3600000);
  const monthStart = new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), 1) - 5.5 * 3600000);
  const [items, purchases] = await Promise.all([
    Ingredient.find({ isActive: true }).select("quantity lowStockLevel costPerUnit").lean(),
    StockMovement.aggregate([{ $match: { type: "purchase", createdAt: { $gte: monthStart } } }, { $group: { _id: null, total: { $sum: "$totalCost" } } }]),
  ]);
  return {
    totalItems: items.length,
    lowCount: items.filter((i) => i.quantity <= 0 || (i.lowStockLevel > 0 && i.quantity <= i.lowStockLevel)).length,
    stockValue: Math.round(items.reduce((s, i) => s + i.quantity * (i.costPerUnit || 0), 0)),
    purchasesThisMonth: Math.round(purchases[0]?.total || 0),
  };
}

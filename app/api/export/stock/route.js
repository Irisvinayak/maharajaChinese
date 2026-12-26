import { connectDB } from "@/lib/db";
import Ingredient from "@/models/Ingredient";
import StockMovement from "@/models/StockMovement";
import { requireAdmin } from "@/lib/auth";
import { dayRange } from "@/lib/dates";
import { toCsv, csvResponse } from "@/lib/csv";
import { stockStatus } from "@/lib/stock";

const TYPE_LABEL = { purchase: "Purchase", usage: "Used", wastage: "Wastage", adjustment: "Adjustment" };

// Admin CSV. Default: current stock list. ?history=1&from=&to= : purchase / usage history for the dates (IST).
export async function GET(req) {
  const { error } = await requireAdmin();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  await connectDB();
  if (sp.get("history") === "1") {
    const a = dayRange(sp.get("from"));
    const b = dayRange(sp.get("to") || sp.get("from"));
    const rows = (await StockMovement.find({ createdAt: { $gte: a.start, $lt: b.end } }).sort({ createdAt: 1 }).lean()).map((m) => [
      new Date(m.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
      m.ingredientName,
      TYPE_LABEL[m.type],
      m.delta,
      m.unit,
      m.quantityAfter,
      m.unitCost,
      m.totalCost,
      m.byName,
      m.note,
    ]);
    return csvResponse(`stock-history-${a.date}_${b.date}.csv`, toCsv(["Date", "Item", "Type", "Change", "Unit", "Stock after", "Cost per unit", "Total cost", "By", "Note"], rows));
  }
  const items = await Ingredient.find({ isActive: true }).sort({ category: 1, name: 1 }).lean();
  const rows = items.map((i) => [i.name, i.category, i.quantity, i.unit, i.lowStockLevel, { out: "OUT", low: "LOW", ok: "" }[stockStatus(i)], i.costPerUnit, Math.round(i.quantity * i.costPerUnit), i.supplierName, i.supplierPhone]);
  return csvResponse("kitchen-stock.csv", toCsv(["Item", "Category", "Quantity", "Unit", "Alert below", "Status", "Cost per unit", "Value", "Supplier", "Supplier phone"], rows));
}

import { connectDB } from "@/lib/db";
import MenuItem from "@/models/MenuItem";
import { requireAdmin } from "@/lib/auth";
import { toCsv, csvResponse } from "@/lib/csv";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  await connectDB();
  const items = await MenuItem.find().sort({ categoryOrder: 1, name: 1 }).lean();
  const rows = items.map((i) => [
    i.name,
    i.type,
    i.category,
    i.variants.map((v) => `${v.label}: ${v.price}`).join(" / "),
    i.isAvailable ? "Yes" : "No",
    i.stockCount ?? "Unlimited",
  ]);
  return csvResponse("inventory.csv", toCsv(["Name", "Type", "Category", "Prices", "Available", "Stock"], rows));
}

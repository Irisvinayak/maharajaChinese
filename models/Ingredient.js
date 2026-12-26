import mongoose from "mongoose";
import { STOCK_CATEGORIES, STOCK_UNITS } from "../lib/stock.js";

// A raw material in the kitchen (chicken, rice, oil, parcel boxes...).
// `quantity` only changes through StockMovement entries (purchase / usage / wastage / adjustment).
const IngredientSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    nameKey: { type: String, required: true, unique: true }, // lower-case name, so "Onion" and "onion" are one item
    category: { type: String, enum: STOCK_CATEGORIES, default: "Other" },
    unit: { type: String, enum: STOCK_UNITS, required: true },
    quantity: { type: Number, default: 0, min: 0 },
    lowStockLevel: { type: Number, default: 0, min: 0 }, // 0 = no alert
    costPerUnit: { type: Number, default: 0, min: 0 }, // last purchase price
    supplierName: { type: String, default: "", trim: true },
    supplierPhone: { type: String, default: "", trim: true },
    notes: { type: String, default: "" },
    isActive: { type: Boolean, default: true }, // false = archived (kept for history)
  },
  { timestamps: true }
);
IngredientSchema.index({ isActive: 1, category: 1, name: 1 });

export default mongoose.models.Ingredient || mongoose.model("Ingredient", IngredientSchema);

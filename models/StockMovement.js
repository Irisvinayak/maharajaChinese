import mongoose from "mongoose";
import { MOVEMENT_TYPES } from "../lib/stock.js";

// One change to an ingredient's stock. Never edited afterwards: it is the history.
const StockMovementSchema = new mongoose.Schema(
  {
    ingredient: { type: mongoose.Schema.Types.ObjectId, ref: "Ingredient", required: true, index: true },
    ingredientName: String, // snapshot, so history reads well even after a rename
    unit: String,
    type: { type: String, enum: MOVEMENT_TYPES, required: true },
    qty: { type: Number, required: true, min: 0 }, // amount entered (for adjustment: the counted quantity)
    delta: { type: Number, required: true }, // signed change applied to stock
    quantityAfter: { type: Number, required: true },
    unitCost: { type: Number, default: 0 },
    totalCost: { type: Number, default: 0 }, // purchases: qty x unitCost
    note: { type: String, default: "" },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    byName: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
StockMovementSchema.index({ createdAt: -1 });
StockMovementSchema.index({ type: 1, createdAt: -1 });

export default mongoose.models.StockMovement || mongoose.model("StockMovement", StockMovementSchema);

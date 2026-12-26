import mongoose from "mongoose";

const MenuItemSchema = new mongoose.Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ["veg", "nonveg"], required: true },
    category: { type: String, required: true },
    categoryOrder: { type: Number, default: 0 },
    variants: [{ _id: false, label: { type: String, required: true }, price: { type: Number, required: true, min: 0 } }],
    image: { type: String, default: "" },
    isAvailable: { type: Boolean, default: true },
    stockCount: { type: Number, default: null, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
MenuItemSchema.index({ type: 1, category: 1 });

export default mongoose.models.MenuItem || mongoose.model("MenuItem", MenuItemSchema);

import mongoose from "mongoose";

// A bill for guests eating at the shop. Staff add dishes one by one while it is "open",
// then check it out (paid) and print it. Separate from online orders (models/Order.js).
const DineBillSchema = new mongoose.Schema(
  {
    billNo: { type: Number, required: true, index: true }, // same daily series as online orders (restarts at 1 each day)
    name: { type: String, required: true, trim: true }, // table or customer label, e.g. "Table 3"
    customerName: { type: String, default: "", trim: true },
    phone: { type: String, default: "", trim: true },
    note: { type: String, default: "" },
    items: [
      {
        _id: false,
        menuItem: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem", required: true },
        name: String,
        // a field called "type" must be written like this, or Mongoose reads it as the field's type
        type: { type: String },
        variant: String,
        unitPrice: Number,
        qty: { type: Number, min: 1 },
        lineTotal: Number,
        kotQty: { type: Number, default: 0 }, // how many were already sent to the kitchen
      },
    ],
    kots: [{ _id: false, at: Date, by: String, items: [{ _id: false, name: String, variant: String, qty: Number }] }],
    subtotal: { type: Number, default: 0 },
    discountType: { type: String, enum: ["none", "percent", "flat"], default: "none" },
    discountValue: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    status: { type: String, enum: ["open", "paid", "cancelled"], default: "open", index: true },
    paymentMethod: { type: String, enum: ["cash", "upi", "card"], default: undefined },
    paidAt: { type: Date, default: null, index: true },
    cancelReason: { type: String, default: "" },
    cancelledAt: { type: Date, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
    closedByName: { type: String, default: "" },
  },
  // optimisticConcurrency: two staff changing the same bill at once get a "refresh" error instead of losing an update
  { timestamps: true, optimisticConcurrency: true }
);

export default mongoose.models.DineBill || mongoose.model("DineBill", DineBillSchema);

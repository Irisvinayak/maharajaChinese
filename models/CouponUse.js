import mongoose from "mongoose";

// One document per coupon use by a customer. The unique index on (coupon, user, slot) makes the
// per-customer limit safe even when several orders arrive at the same moment: a customer allowed
// N uses can only ever fill slots 1..N. Deleted again when the order is cancelled or expires.
const CouponUseSchema = new mongoose.Schema(
  {
    coupon: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    slot: { type: Number, required: true },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, index: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);
CouponUseSchema.index({ coupon: 1, user: 1, slot: 1 }, { unique: true });

export default mongoose.models.CouponUse || mongoose.model("CouponUse", CouponUseSchema);

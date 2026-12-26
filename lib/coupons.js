import Coupon from "@/models/Coupon";
import CouponUse from "@/models/CouponUse";
import Order from "@/models/Order";
import { calcDiscount } from "@/lib/pricing";

// How many times one customer may use this coupon (null = no per-customer limit).
// A "first order only" coupon can naturally be used once.
export const perUserCap = (c) => c.perUserLimit ?? (c.firstOrderOnly ? 1 : null);

// Returns { coupon, discount } or { error }. Used for preview AND again at order creation.
export async function checkCoupon({ code, subtotal, userId }) {
  const c = await Coupon.findOne({ code: String(code).trim().toUpperCase() }).lean();
  if (!c || !c.isActive) return { error: "Invalid coupon code" };
  const now = new Date();
  if (c.startsAt && now < c.startsAt) return { error: "This coupon is not active yet" };
  if (c.expiresAt && now > c.expiresAt) return { error: "This coupon has expired" };
  if (subtotal < c.minOrder) return { error: `Add items worth ₹${c.minOrder} to use this coupon` };
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return { error: "This coupon is fully used" };

  if (c.firstOrderOnly && (await Order.countDocuments({ user: userId, status: { $ne: "cancelled" }, $nor: [{ paymentMethod: "online", paymentStatus: { $ne: "paid" } }] })) > 0) {
    return { error: "This coupon is only for your first order" };
  }
  const cap = perUserCap(c);
  if (cap != null && (await CouponUse.countDocuments({ coupon: c._id, user: userId })) >= cap) {
    return { error: "You have already used this coupon" };
  }
  return { coupon: c, discount: calcDiscount(c, subtotal) };
}

// Atomically records this customer's use of the coupon for one order. Returns { ok } or { error }.
export async function claimCouponUse({ coupon, userId, orderId }) {
  const cap = perUserCap(coupon);
  if (cap == null) {
    // No per-customer limit: still record the use (slot = order-specific) so it can be released on cancel
    await CouponUse.create({ coupon: coupon._id, user: userId, slot: Date.now() * 1000 + Math.floor(Math.random() * 1000), order: orderId });
    return { ok: true };
  }
  for (let slot = 1; slot <= cap; slot++) {
    try {
      await CouponUse.create({ coupon: coupon._id, user: userId, slot, order: orderId });
      return { ok: true };
    } catch (e) {
      if (e?.code !== 11000) throw e; // slot taken: try the next one
    }
  }
  return { error: "You have already used this coupon" };
}

// Gives the customer's use back (order cancelled, expired or failed to save).
export async function releaseCouponUse(orderId) {
  await CouponUse.deleteMany({ order: orderId });
}

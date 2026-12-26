// Shared order operations used by several routes.
import MenuItem from "@/models/MenuItem";
import Coupon from "@/models/Coupon";
import { releaseCouponUse } from "@/lib/coupons";

// Online payment was removed. Old online orders that were never paid stay hidden from the admin
// (board, alerts, reports, customers); paid/refunded ones remain visible as history.
export const ADMIN_VISIBLE = {
  $or: [{ paymentMethod: { $ne: "online" } }, { paymentStatus: { $in: ["paid", "refunded"] } }, { refundPending: true }],
};

// Give back stock and the coupon use of an order (used on cancel).
export async function releaseOrder(order) {
  for (const i of order.items) {
    // Only dishes that track stock (stockCount is a number) get stock back
    await MenuItem.updateOne({ _id: i.menuItem, stockCount: { $ne: null } }, { $inc: { stockCount: i.qty } });
  }
  if (order.coupon?.code) {
    // Match by id when we have it, so renaming a coupon code does not break its count
    const which = order.coupon.id ? { _id: order.coupon.id } : { code: order.coupon.code };
    await Coupon.updateOne({ ...which, usedCount: { $gt: 0 } }, { $inc: { usedCount: -1 } });
  }
  await releaseCouponUse(order._id);
}

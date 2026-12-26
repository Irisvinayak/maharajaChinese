import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import Address from "@/models/Address";
import MenuItem from "@/models/MenuItem";
import Coupon from "@/models/Coupon";
import User from "@/models/User";
import { ok, fail } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { orderCreateSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { resolveCart, calcTotals, getSettings } from "@/lib/pricing";
import mongoose from "mongoose";
const ORDER_STATUSES = ["placed", "preparing", "out-for-delivery", "delivered", "ready", "picked-up", "cancelled"];
import { checkCoupon, claimCouponUse, releaseCouponUse } from "@/lib/coupons";
import { checkPincode } from "@/lib/delivery";
import { getNextBillNo } from "@/lib/billNo";
import { notifyLater } from "@/lib/notify";
import { SHOP } from "@/lib/config";
import { ADMIN_VISIBLE } from "@/lib/orderOps";

// Own orders; admin sees all. ?status=, ?limit=
export async function GET(req) {
  const { session, error } = await requireUser();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  // Admin sees everything except old unpaid online orders (online payment was removed)
  const q = session.user.role === "admin" ? { ...ADMIN_VISIBLE } : { user: session.user.id };
  const status = sp.get("status");
  if (status) {
    if (!ORDER_STATUSES.includes(status)) return fail("Unknown status");
    q.status = status;
  }
  const limit = Math.min(Number(sp.get("limit")) || 50, 200);
  await connectDB();
  let query = Order.find(q).sort({ createdAt: -1 }).limit(limit);
  if (session.user.role === "admin") query = query.populate("user", "name phone");
  const orders = await query.lean();
  return ok(orders);
}

export async function POST(req) {
  const { session, error: authError } = await requireUser();
  if (authError) return authError;
  const { data, error } = parse(orderCreateSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const userId = session.user.id;
  // Contact phone: the number typed at checkout, or the one on the customer's account
  const phone = data.phone || (await User.findById(userId).select("phone").lean())?.phone || "";
  if (!/^[6-9]\d{9}$/.test(phone)) return fail("Please add a 10-digit mobile number for this order");

  const settings = await getSettings();
  if (!settings.shopOpen) return fail("The shop is closed right now. Please try again later.", 403);

  const takeaway = data.orderType === "takeaway";
  // Delivery: address must belong to the user and be in a delivery area (hard block). Takeaway needs no address.
  let address = null;
  if (!takeaway) {
    if (!/^[a-f\d]{24}$/i.test(data.addressId)) return fail("Address not found");
    address = await Address.findOne({ _id: data.addressId, user: userId }).lean();
    if (!address) return fail("Address not found");
    if (!(await checkPincode(address.pincode, settings)).deliverable) return fail(SHOP.notDeliverableMsg);
  }

  // Recompute everything from the DB: client prices are never used
  const { lines, issues } = await resolveCart(data.items);
  if (issues.length) return fail(issues[0].message);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

  let couponDoc = null;
  let discount = 0;
  if (data.couponCode) {
    const r = await checkCoupon({ code: data.couponCode, subtotal, userId });
    if (r.error) return fail(r.error);
    couponDoc = r.coupon;
    discount = r.discount;
  }
  const totals = calcTotals({ subtotal, discount, settings, orderType: data.orderType });
  const orderId = new mongoose.Types.ObjectId();

  // Reserve stock atomically (only items that track stock)
  const reserved = [];
  const rollback = async () => {
    for (const r of reserved) await MenuItem.updateOne({ _id: r.id }, { $inc: { stockCount: r.qty } });
  };
  const qtyByItem = new Map();
  for (const l of lines) qtyByItem.set(String(l.menuItem), (qtyByItem.get(String(l.menuItem)) || 0) + l.qty);
  for (const [id, qty] of qtyByItem) {
    const item = await MenuItem.findById(id).select("stockCount name").lean();
    if (item?.stockCount == null) continue;
    const res = await MenuItem.updateOne({ _id: id, stockCount: { $gte: qty } }, { $inc: { stockCount: -qty } });
    if (!res.modifiedCount) {
      await rollback();
      return fail(`${item.name} just went out of stock`);
    }
    reserved.push({ id, qty });
  }

  // Reserve coupon use atomically
  if (couponDoc) {
    const res = await Coupon.updateOne(
      { _id: couponDoc._id, $or: [{ usageLimit: null }, { $expr: { $lt: ["$usedCount", "$usageLimit"] } }] },
      { $inc: { usedCount: 1 } }
    );
    if (!res.modifiedCount) {
      await rollback();
      return fail("This coupon is fully used");
    }
    // Per-customer limit, safe against several orders sent at the same moment
    const use = await claimCouponUse({ coupon: couponDoc, userId, orderId });
    if (use.error) {
      await rollback();
      await Coupon.updateOne({ _id: couponDoc._id }, { $inc: { usedCount: -1 } });
      return fail(use.error);
    }
  }

  try {
    const order = await Order.create({
      _id: orderId,
      billNo: await getNextBillNo(),
      orderType: data.orderType,
      pickupInMinutes: takeaway ? data.pickupInMinutes : null,
      pickupAt: takeaway ? new Date(Date.now() + data.pickupInMinutes * 60000) : null,
      user: userId,
      phone,
      note: data.note,
      items: lines.map(({ key, image, ...l }) => l),
      addressSnapshot: address
        ? { label: address.label, line: address.line, landmark: address.landmark, pincode: address.pincode, lat: address.lat, lng: address.lng }
        : undefined,
      ...totals,
      coupon: couponDoc ? { id: couponDoc._id, code: couponDoc.code, type: couponDoc.type, value: couponDoc.value } : undefined,
      paymentMethod: data.paymentMethod,
      paymentStatus: "pending",
      status: "placed",
    });
    notifyLater("order_placed", order);
    return ok({ id: order._id.toString(), billNo: order.billNo, total: order.total }, 201);
  } catch (e) {
    console.error("Order create failed:", e);
    await rollback();
    if (couponDoc) {
      await Coupon.updateOne({ _id: couponDoc._id }, { $inc: { usedCount: -1 } });
      await releaseCouponUse(orderId);
    }
    return fail("Could not place the order. Please try again.", 500);
  }
}

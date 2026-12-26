import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import { ok, fail } from "@/lib/api";
import { requireUser, requireAdmin } from "@/lib/auth";
import { orderPatchSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { notifyLater, sendOrderBillLater } from "@/lib/notify";
import { releaseOrder } from "@/lib/orderOps";

// Allowed status changes. Takeaway: ready for pickup -> picked up (instead of out for delivery -> delivered).
const NEXT = {
  delivery: {
    placed: ["preparing", "cancelled"],
    preparing: ["out-for-delivery", "cancelled"],
    "out-for-delivery": ["delivered", "cancelled"],
  },
  takeaway: {
    placed: ["preparing", "cancelled"],
    preparing: ["ready", "cancelled"],
    ready: ["picked-up", "cancelled"],
  },
};
const allowedNext = (order) => NEXT[order.orderType === "takeaway" ? "takeaway" : "delivery"][order.status] || [];

// Customers can read only their own order; admin can read any.
export async function GET(req, { params }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const order = await Order.findById(id).populate("user", "name phone").lean();
  if (!order) return fail("Not found", 404);
  const ownerId = String(order.user?._id || order.user);
  if (session.user.role !== "admin" && ownerId !== session.user.id) return fail("Not found", 404);
  return ok(order);
}

// Admin only: change status (validated transitions) or acknowledge (seen).
export async function PATCH(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(orderPatchSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();

  const order = await Order.findById(id);
  if (!order) return fail("Not found", 404);

  if (!data.status) {
    order.seenByAdmin = data.seen;
    await order.save();
    return ok(order);
  }

  if (!allowedNext(order).includes(data.status)) {
    return fail(`Cannot change an order from "${order.status}" to "${data.status}"`);
  }
  const set = { status: data.status, seenByAdmin: true };
  // Handed over: cash / UPI collected at the door or at the shop (old online orders keep their payment status)
  if ((data.status === "delivered" || data.status === "picked-up") && order.paymentMethod !== "online") set.paymentStatus = "paid";
  // Old unpaid online order being cancelled: mark its payment failed
  if (data.status === "cancelled" && order.paymentMethod === "online" && order.paymentStatus === "pending") set.paymentStatus = "failed";

  // Claim the transition atomically so a double click cannot cancel (and restock) twice
  const updated = await Order.findOneAndUpdate({ _id: id, status: order.status }, set, { new: true });
  if (!updated) return fail("This order was just updated. Please refresh.", 409);

  if (data.status === "cancelled") await releaseOrder(updated);
  const event = { preparing: "status_preparing", "out-for-delivery": "status_out_for_delivery", delivered: "status_delivered", ready: "status_ready_for_pickup", cancelled: "order_cancelled" }[data.status];
  if (event) notifyLater(event, updated);
  if (data.status === "delivered" || data.status === "picked-up") sendOrderBillLater(updated);
  return ok(updated);
}

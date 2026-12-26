import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Order from "@/models/Order";
import { fail } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { renderReceiptJpg, receiptFromOrder } from "@/lib/receiptImage";

// The bill as an 80 mm JPG. Customer: own orders only. Admin: any. ?download=1 saves it as a file.
export async function GET(req, { params }) {
  const { session, error } = await requireUser();
  if (error) return error;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const order = await Order.findById(id).populate("user", "name").lean();
  if (!order) return fail("Not found", 404);
  if (session.user.role !== "admin" && String(order.user?._id || order.user) !== session.user.id) return fail("Not found", 404);
  let jpg;
  try {
    jpg = await renderReceiptJpg(receiptFromOrder(order, order.user?.name));
  } catch (e) {
    console.error("receipt picture failed:", e.message);
    return fail("Could not make the bill picture. Please try again.", 500);
  }
  const download = new URL(req.url).searchParams.get("download") === "1";
  return new Response(jpg, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="maharaja-bill-${order.billNo}.jpg"`,
    },
  });
}

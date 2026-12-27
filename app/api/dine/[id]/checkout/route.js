import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import DineBill from "@/models/DineBill";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dineCheckoutSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";

// Admin: close the bill as paid (cash / UPI). Staff can then send the bill as a WhatsApp draft. After this it cannot be edited.
export async function POST(req, { params }) {
  const { session, error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(dineCheckoutSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const bill = await DineBill.findOneAndUpdate(
    { _id: id, status: "open", "items.0": { $exists: true } }, // only an open bill with at least one dish
    { status: "paid", paymentMethod: data.paymentMethod, paidAt: new Date(), closedByName: session.user.name || "" },
    { new: true }
  );
  if (!bill) {
    const cur = await DineBill.findById(id).lean();
    if (!cur) return fail("Bill not found", 404);
    if (cur.status !== "open") return fail("This bill is already closed");
    return fail("Add at least one dish before checkout");
  }
  return ok(bill.toObject());
}

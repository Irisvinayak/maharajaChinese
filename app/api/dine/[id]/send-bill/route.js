import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import DineBill from "@/models/DineBill";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dineSendBillSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { renderReceiptJpg, receiptFromDineBill } from "@/lib/receiptImage";
import { sendBillImage } from "@/lib/notify";

// Admin: send (or resend) a paid dine-in bill as a JPG on WhatsApp.
// A phone given here is saved on the bill (e.g. the customer gave it at the counter after checkout).
export async function POST(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(dineSendBillSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  let bill = await DineBill.findById(id).lean();
  if (!bill) return fail("Bill not found", 404);
  if (bill.status !== "paid") return fail("Only paid bills can be sent");
  if (data.phone && data.phone !== bill.phone) {
    bill = await DineBill.findByIdAndUpdate(id, { $set: { phone: data.phone } }, { new: true }).lean();
  }
  if (!bill.phone) return fail("Add the customer's phone number first");
  const jpg = await renderReceiptJpg(receiptFromDineBill(bill));
  const r = await sendBillImage({ phone: bill.phone, jpg, name: bill.customerName, billNo: bill.billNo, total: bill.total, refId: bill._id });
  if (!r.ok) return fail(r.error, 502);
  return ok({ sentTo: bill.phone });
}

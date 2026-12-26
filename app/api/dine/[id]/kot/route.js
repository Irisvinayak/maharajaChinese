import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import DineBill from "@/models/DineBill";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";

// Admin: make a kitchen slip of the dishes not yet sent to the kitchen, and mark them as sent.
export async function POST(req, { params }) {
  const { session, error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const bill = await DineBill.findById(id);
  if (!bill) return fail("Bill not found", 404);
  if (bill.status !== "open") return fail("This bill is already closed");
  const items = bill.items.filter((i) => i.qty > (i.kotQty || 0)).map((i) => ({ name: i.name, variant: i.variant, qty: i.qty - (i.kotQty || 0) }));
  if (!items.length) return fail("Nothing new to send to the kitchen");
  for (const i of bill.items) i.kotQty = i.qty;
  bill.kots.push({ at: new Date(), by: session.user.name || "", items });
  try {
    await bill.save();
  } catch (e) {
    if (e?.name === "VersionError") return fail("Someone else changed this bill. Please try again.", 409);
    throw e;
  }
  return ok({ kotIndex: bill.kots.length - 1, items });
}

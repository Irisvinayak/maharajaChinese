import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import DineBill from "@/models/DineBill";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dineCancelSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { releaseBillStock } from "@/lib/dine";

// Admin: cancel an open or paid bill, with a reason. Dish stock is given back.
export async function POST(req, { params }) {
  const { session, error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(dineCancelSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  // claim it atomically so a double click cannot give stock back twice
  const bill = await DineBill.findOneAndUpdate(
    { _id: id, status: { $in: ["open", "paid"] } },
    { status: "cancelled", cancelReason: data.reason, cancelledAt: new Date(), closedByName: session.user.name || "" },
    { new: true }
  );
  if (!bill) return fail("Bill not found or already cancelled", 404);
  await releaseBillStock(bill);
  return ok(bill);
}

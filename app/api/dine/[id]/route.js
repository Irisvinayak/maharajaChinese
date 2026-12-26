import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import DineBill from "@/models/DineBill";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dineBillUpdateSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { recalc } from "@/lib/dine";

export async function GET(req, { params }) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const bill = await DineBill.findById(id).lean();
  return bill ? ok(bill) : fail("Bill not found", 404);
}

// Admin: change the name / customer / note / discount of an open bill
export async function PATCH(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(dineBillUpdateSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const bill = await DineBill.findById(id);
  if (!bill) return fail("Bill not found", 404);
  if (bill.status !== "open") return fail("This bill is already closed");
  const type = data.discountType ?? bill.discountType;
  const value = data.discountValue ?? bill.discountValue;
  if (type === "percent" && value > 100) return fail("Percent cannot be more than 100");
  Object.assign(bill, data);
  if (bill.discountType === "none") bill.discountValue = 0;
  recalc(bill);
  try {
    await bill.save();
  } catch (e) {
    if (e?.name === "VersionError") return fail("Someone else changed this bill. Please try again.", 409);
    throw e;
  }
  return ok(bill);
}

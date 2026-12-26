import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Coupon from "@/models/Coupon";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { couponUpdateSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";

export async function PUT(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(couponUpdateSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const existing = await Coupon.findById(id).lean();
  if (!existing) return fail("Not found", 404);
  const type = data.type ?? existing.type;
  const value = data.value ?? existing.value;
  if (type === "percent" && value > 100) return fail("Percent cannot exceed 100");
  try {
    const c = await Coupon.findByIdAndUpdate(id, data, { new: true, runValidators: true });
    return c ? ok(c) : fail("Not found", 404);
  } catch {
    return fail("This code already exists", 409);
  }
}

export async function DELETE(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const c = await Coupon.findByIdAndDelete(id);
  return c ? ok({ id }) : fail("Not found", 404);
}

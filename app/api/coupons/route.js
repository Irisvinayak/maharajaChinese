import { connectDB } from "@/lib/db";
import Coupon from "@/models/Coupon";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { couponSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  await connectDB();
  return ok(await Coupon.find().sort({ createdAt: -1 }).lean());
}

export async function POST(req) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { data, error } = parse(couponSchema, await readJson(req));
  if (error) return fail(error);
  if (data.type === "percent" && data.value > 100) return fail("Percent cannot exceed 100");
  await connectDB();
  if (await Coupon.exists({ code: data.code })) return fail("This code already exists", 409);
  return ok(await Coupon.create(data), 201);
}

import { connectDB } from "@/lib/db";
import Address from "@/models/Address";
import { ok, fail } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { addressSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { checkPincode } from "@/lib/delivery";

export async function GET() {
  const { session, error } = await requireUser();
  if (error) return error;
  await connectDB();
  const list = await Address.find({ user: session.user.id }).sort({ isDefault: -1, createdAt: -1 }).lean();
  const out = await Promise.all(list.map(async (a) => ({ ...a, ...(await checkPincode(a.pincode)) })));
  return ok(out);
}

export async function POST(req) {
  const { session, error: authError } = await requireUser();
  if (authError) return authError;
  const { data, error } = parse(addressSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();

  const count = await Address.countDocuments({ user: session.user.id });
  if (count >= 10) return fail("You can save up to 10 addresses");
  const makeDefault = data.isDefault || count === 0;
  if (makeDefault) await Address.updateMany({ user: session.user.id }, { isDefault: false });
  const addr = await Address.create({ ...data, user: session.user.id, isDefault: makeDefault });
  // Warning only at save time; the hard block is at checkout and order creation
  return ok({ ...addr.toObject(), ...(await checkPincode(addr.pincode)) }, 201);
}

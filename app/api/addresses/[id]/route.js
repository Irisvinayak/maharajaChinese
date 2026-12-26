import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Address from "@/models/Address";
import { ok, fail } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { addressUpdateSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { checkPincode } from "@/lib/delivery";

export async function PUT(req, { params }) {
  const { session, error: authError } = await requireUser();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(addressUpdateSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();

  const current = await Address.findOne({ _id: id, user: session.user.id }).lean();
  if (!current) return fail("Not found", 404);
  // The default address stays default until the customer makes another one default
  if (current.isDefault) data.isDefault = true;
  if (data.isDefault && !current.isDefault) await Address.updateMany({ user: session.user.id, _id: { $ne: id } }, { isDefault: false });
  const addr = await Address.findOneAndUpdate({ _id: id, user: session.user.id }, data, { new: true });
  if (!addr) return fail("Not found", 404);
  return ok({ ...addr.toObject(), ...(await checkPincode(addr.pincode)) });
}

export async function DELETE(req, { params }) {
  const { session, error: authError } = await requireUser();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const addr = await Address.findOneAndDelete({ _id: id, user: session.user.id });
  if (!addr) return fail("Not found", 404);
  if (addr.isDefault) {
    const next = await Address.findOne({ user: session.user.id }).sort({ createdAt: -1 });
    if (next) await Address.updateOne({ _id: next._id }, { isDefault: true });
  }
  return ok({ id });
}

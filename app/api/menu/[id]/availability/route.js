import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import MenuItem from "@/models/MenuItem";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { availabilitySchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";

export async function PATCH(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id", 400);
  const { data, error } = parse(availabilitySchema, await readJson(req));
  if (error) return fail(error);

  const update = {};
  if (data.isAvailable !== undefined) update.isAvailable = data.isAvailable;
  if (data.stockCount !== undefined) update.stockCount = data.stockCount;
  if (!Object.keys(update).length) return fail("Nothing to update");

  await connectDB();
  const item = await MenuItem.findByIdAndUpdate(id, update, { new: true });
  return item ? ok(item) : fail("Not found", 404);
}

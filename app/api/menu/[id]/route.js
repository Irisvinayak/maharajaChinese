import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import MenuItem from "@/models/MenuItem";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { menuItemSchema, parse, CATEGORY_ORDER } from "@/lib/validators";
import { readJson } from "@/lib/json";

const validId = (id) => mongoose.isValidObjectId(id);

export async function GET(req, { params }) {
  const { id } = await params;
  if (!validId(id)) return fail("Invalid id", 400);
  await connectDB();
  const item = await MenuItem.findById(id).lean();
  return item ? ok(item) : fail("Not found", 404);
}

export async function PUT(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!validId(id)) return fail("Invalid id", 400);
  const { data, error } = parse(menuItemSchema, await readJson(req));
  if (error) return fail(error);

  await connectDB();
  // Stock is NOT changed here: orders change it all the time, so a form opened earlier would overwrite it.
  // Stock is edited only through PATCH /api/menu/[id]/availability (the Inventory list).
  const { stockCount, ...fields } = data;
  const item = await MenuItem.findByIdAndUpdate(
    id,
    { ...fields, categoryOrder: CATEGORY_ORDER[data.category] ?? 99 },
    { new: true, runValidators: true }
  );
  return item ? ok(item) : fail("Not found", 404);
}

export async function DELETE(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!validId(id)) return fail("Invalid id", 400);
  await connectDB();
  const item = await MenuItem.findByIdAndDelete(id);
  return item ? ok({ id }) : fail("Not found", 404);
}

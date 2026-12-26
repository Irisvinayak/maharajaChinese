import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import Ingredient from "@/models/Ingredient";
import StockMovement from "@/models/StockMovement";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { ingredientUpdateSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";

// Admin: one item with its latest 50 history entries
export async function GET(req, { params }) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const item = await Ingredient.findById(id).lean();
  if (!item) return fail("Not found", 404);
  const history = await StockMovement.find({ ingredient: id }).sort({ createdAt: -1 }).limit(50).lean();
  return ok({ item, history });
}

// Admin: edit details or restore an archived item. Quantity is changed only through movements.
export async function PUT(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(ingredientUpdateSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const update = { ...data };
  if (data.name) update.nameKey = data.name.toLowerCase();
  try {
    const item = await Ingredient.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    return item ? ok(item) : fail("Not found", 404);
  } catch (e) {
    if (e?.code === 11000) return fail("An item with this name already exists", 409);
    throw e;
  }
}

// Admin: delete. Items with history are archived instead, so past records stay correct.
export async function DELETE(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const item = await Ingredient.findById(id).lean();
  if (!item) return fail("Not found", 404);
  if (await StockMovement.exists({ ingredient: id })) {
    await Ingredient.updateOne({ _id: id }, { isActive: false });
    return ok({ id, archived: true });
  }
  await Ingredient.deleteOne({ _id: id });
  return ok({ id, deleted: true });
}

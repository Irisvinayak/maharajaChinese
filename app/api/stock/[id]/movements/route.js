import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { stockMovementSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { applyMovement } from "@/lib/stockOps";

// Admin: purchase / usage / wastage / adjustment for one item
export async function POST(req, { params }) {
  const { session, error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(stockMovementSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const r = await applyMovement(id, data, session.user);
  if (r.error) return fail(r.error, r.status);
  return ok({ item: r.item, movement: r.movement }, 201);
}

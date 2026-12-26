import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dineItemSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { setItemQty } from "@/lib/dine";

// Admin: set how many of one dish + size are on the bill (0 removes it). Price comes from the menu.
export async function POST(req, { params }) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  const { data, error } = parse(dineItemSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  const r = await setItemQty(id, data);
  return r.error ? fail(r.error, r.status) : ok(r.bill);
}

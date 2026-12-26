import { connectDB } from "@/lib/db";
import MenuItem from "@/models/MenuItem";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { menuItemSchema, parse, CATEGORY_ORDER } from "@/lib/validators";
import { readJson } from "@/lib/json";

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const q = {};
  if (["veg", "nonveg"].includes(sp.get("type"))) q.type = sp.get("type");
  if (sp.get("category")) q.category = sp.get("category");
  if (sp.get("search")) q.name = { $regex: escapeRe(sp.get("search").slice(0, 50)), $options: "i" };
  await connectDB();
  const items = await MenuItem.find(q).sort({ categoryOrder: 1, name: 1 }).lean();
  return ok(items);
}

export async function POST(req) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { data, error } = parse(menuItemSchema, await readJson(req));
  if (error) return fail(error);

  await connectDB();
  const base = `${data.type}-${data.name}`.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  let slug = base;
  for (let i = 2; await MenuItem.exists({ slug }); i++) slug = `${base}-${i}`;

  const item = await MenuItem.create({
    ...data,
    stockCount: data.stockCount ?? null,
    slug,
    categoryOrder: CATEGORY_ORDER[data.category] ?? 99,
  });
  return ok(item, 201);
}

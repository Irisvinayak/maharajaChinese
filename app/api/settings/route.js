import { connectDB } from "@/lib/db";
import Setting from "@/models/Setting";
import { ok, fail } from "@/lib/api";
import { getSession, requireAdmin } from "@/lib/auth";
import { settingsSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { getSettings } from "@/lib/pricing";

// Public: small subset. Admin with ?full=1: everything (areas, alerts, notification switches).
export async function GET(req) {
  await connectDB();
  const s = await getSettings();
  if (new URL(req.url).searchParams.get("full") === "1") {
    const session = await getSession();
    if (session?.user?.role === "admin") return ok(s);
  }
  return ok({ freeDeliveryMin: s.freeDeliveryMin, deliveryFee: s.deliveryFee, shopOpen: s.shopOpen });
}

export async function PUT(req) {
  const { error: authError } = await requireAdmin();
  if (authError) return authError;
  const { data, error } = parse(settingsSchema, await readJson(req));
  if (error) return fail(error);
  if (data.deliveryAreas) {
    const seen = new Set();
    for (const a of data.deliveryAreas) {
      if (seen.has(a.pincode)) return fail(`Pincode ${a.pincode} is listed twice`);
      seen.add(a.pincode);
    }
  }
  // Flatten notifications to dotted keys so a partial update never resets the other switches
  const { notifications, ...rest } = data;
  const $set = { ...rest };
  for (const [k, v] of Object.entries(notifications || {})) $set[`notifications.${k}`] = v;
  await connectDB();
  await Setting.findOneAndUpdate({}, { $set }, { upsert: true, new: true, setDefaultsOnInsert: true });
  return ok(await getSettings());
}

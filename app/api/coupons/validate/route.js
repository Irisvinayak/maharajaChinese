import { connectDB } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { couponValidateSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { resolveCart, calcTotals, getSettings } from "@/lib/pricing";
import { rateLimit } from "@/lib/rateLimit";
import { checkCoupon } from "@/lib/coupons";

export async function POST(req) {
  const { session, error: authError } = await requireUser();
  if (authError) return authError;
  if (!rateLimit(`coupon:${session.user.id}`, 20, 10 * 60 * 1000).ok) return fail("Too many coupon attempts. Try again shortly.", 429);
  const { data, error } = parse(couponValidateSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();

  const { lines } = await resolveCart(data.items);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const r = await checkCoupon({ code: data.code, subtotal, userId: session.user.id });
  if (r.error) return fail(r.error);
  const totals = calcTotals({ subtotal, discount: r.discount, settings: await getSettings() });
  return ok({ code: r.coupon.code, description: r.coupon.description, ...totals });
}

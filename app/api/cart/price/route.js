import { connectDB } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { cartPriceSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { resolveCart, calcTotals, getSettings } from "@/lib/pricing";
import { checkCoupon } from "@/lib/coupons";

// Server-side price preview for the cart. The client never supplies prices.
export async function POST(req) {
  const { data, error } = parse(cartPriceSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();

  const [{ lines, issues }, settings] = await Promise.all([resolveCart(data.items), getSettings()]);
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

  let discount = 0;
  let coupon = null;
  let couponError = null;
  if (data.couponCode) {
    const session = await getSession();
    if (!session?.user?.id) couponError = "Login to apply a coupon";
    else {
      const r = await checkCoupon({ code: data.couponCode, subtotal, userId: session.user.id });
      if (r.error) couponError = r.error;
      else {
        discount = r.discount;
        coupon = { code: r.coupon.code, type: r.coupon.type, value: r.coupon.value };
      }
    }
  }
  const totals = calcTotals({ subtotal, discount, settings, orderType: data.orderType });
  return ok({
    lines,
    issues,
    ...totals,
    coupon,
    couponError,
    freeDeliveryMin: settings.freeDeliveryMin,
    deliveryFeeSetting: settings.deliveryFee, // 0 = delivery is always free
    orderType: data.orderType,
    shopOpen: settings.shopOpen,
  });
}

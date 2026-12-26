// Single place that calculates prices. Everything is computed on the server from DB data.
import MenuItem from "@/models/MenuItem";
import Setting from "@/models/Setting";
import { SHOP } from "@/lib/config";

export const NOTIFY_EVENTS = ["order_placed", "status_preparing", "status_out_for_delivery", "status_delivered", "status_ready_for_pickup", "order_cancelled", "bill_receipt"];
const NOTIFY_DEFAULTS = Object.fromEntries(NOTIFY_EVENTS.map((e) => [e, true]));

export const round2 = (n) => Math.round(n * 100) / 100;

export async function getSettings() {
  const s = await Setting.findOne().lean();
  return {
    freeDeliveryMin: s?.freeDeliveryMin ?? SHOP.freeDeliveryMin,
    deliveryFee: s?.deliveryFee ?? SHOP.deliveryFee,
    shopOpen: s?.shopOpen ?? true,
    tableCount: s?.tableCount ?? 10,
    deliveryAreas: s?.deliveryAreas ?? [],
    alertsEnabled: s?.alertsEnabled ?? true,
    notifications: { ...NOTIFY_DEFAULTS, ...(s?.notifications || {}) },
  };
}

export const lineTotal = (unitPrice, qty) => round2(unitPrice * qty);

export function calcDiscount(coupon, subtotal) {
  if (!coupon) return 0;
  let d = coupon.type === "percent" ? (subtotal * coupon.value) / 100 : coupon.value;
  if (coupon.type === "percent" && coupon.maxDiscount != null) d = Math.min(d, coupon.maxDiscount);
  return round2(Math.max(0, Math.min(d, subtotal))); // never more than subtotal
}

// Delivery fee is decided on the subtotal BEFORE discount, so a coupon never removes free delivery.
// Takeaway never pays a delivery fee.
export function calcTotals({ subtotal, discount = 0, settings, orderType = "delivery" }) {
  const deliveryFee = orderType === "takeaway" || subtotal >= settings.freeDeliveryMin ? 0 : settings.deliveryFee;
  return { subtotal: round2(subtotal), discount, deliveryFee, total: round2(subtotal - discount + deliveryFee) };
}

// Turns client cart items into trusted lines using DB prices.
// Returns { lines, issues }. Lines with a problem are left out and described in issues.
export async function resolveCart(rawItems) {
  const lines = [];
  const issues = [];
  const ids = [...new Set(rawItems.map((i) => i.menuItemId))].filter((id) => /^[a-f\d]{24}$/i.test(id));
  const menu = await MenuItem.find({ _id: { $in: ids } }).lean();
  const menuById = new Map(menu.map((m) => [String(m._id), m]));
  const qtyByItem = {};

  for (const raw of rawItems) {
    const item = menuById.get(raw.menuItemId);
    const key = `${raw.menuItemId}|${raw.variant}`;
    if (!item) {
      issues.push({ key, message: "An item is no longer on the menu" });
      continue;
    }
    if (!item.isAvailable || item.stockCount === 0) {
      issues.push({ key, message: `${item.name} is sold out` });
      continue;
    }
    qtyByItem[raw.menuItemId] = (qtyByItem[raw.menuItemId] || 0) + raw.qty;
    if (item.stockCount != null && qtyByItem[raw.menuItemId] > item.stockCount) {
      issues.push({ key, message: `Only ${item.stockCount} of ${item.name} left` });
      continue;
    }
    const variant = item.variants.find((v) => v.label === raw.variant);
    if (!variant) {
      issues.push({ key, message: `${item.name}: size "${raw.variant}" is not available` });
      continue;
    }
    lines.push({
      key,
      menuItem: item._id,
      name: item.name,
      type: item.type,
      image: item.image,
      variant: variant.label,
      qty: raw.qty,
      unitPrice: variant.price,
      addons: [],
      lineTotal: lineTotal(variant.price, raw.qty),
    });
  }
  return { lines, issues };
}

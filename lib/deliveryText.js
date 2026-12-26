import { connectDB } from "@/lib/db";
import { getSettings } from "@/lib/pricing";
import { SHOP } from "@/lib/config";

// One-line delivery promise for the home page / footer, from the live Settings.
// Falls back to lib/config.js if the database cannot be reached, so the page never breaks.
export async function deliveryText() {
  let fee = SHOP.deliveryFee;
  let min = SHOP.freeDeliveryMin;
  try {
    await connectDB();
    const s = await getSettings();
    fee = s.deliveryFee;
    min = s.freeDeliveryMin;
  } catch {}
  return Number(fee) === 0 ? "Free home delivery on every order, or takeaway from the shop." : `Free home delivery on orders ₹${min} and above, or takeaway from the shop.`;
}

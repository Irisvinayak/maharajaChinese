import { getSettings } from "@/lib/pricing";

// Reads the live Settings, so disabling a pincode takes effect immediately.
export async function checkPincode(pincode, settings) {
  const s = settings || (await getSettings());
  const hit = s.deliveryAreas.find((a) => a.pincode === String(pincode).trim() && a.isActive);
  return { deliverable: Boolean(hit), area: hit?.area || null };
}

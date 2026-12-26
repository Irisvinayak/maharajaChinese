import { connectDB } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { checkPincode } from "@/lib/delivery";

export async function GET(req) {
  const pincode = new URL(req.url).searchParams.get("pincode") || "";
  if (!/^\d{6}$/.test(pincode)) return fail("Pincode must be 6 digits");
  await connectDB();
  return ok(await checkPincode(pincode));
}

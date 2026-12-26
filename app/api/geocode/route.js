import { z } from "zod";
import { ok, fail } from "@/lib/api";
import { requireUser } from "@/lib/auth";
import { parse } from "@/lib/validators";
import { rateLimit } from "@/lib/rateLimit";
import { reverseGeocode } from "@/lib/geocode";

const schema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});

// Logged-in customers: GET /api/geocode?lat=..&lng=.. -> { line, area, pincode } for the address form
export async function GET(req) {
  const { session, error: authError } = await requireUser();
  if (authError) return authError;
  // The free service allows about 1 request per second for the whole app; this keeps one person well under it
  if (!rateLimit(`geocode:${session.user.id}`, 10, 10 * 60 * 1000).ok) return fail("Too many location lookups. Please type the address.", 429);
  const sp = new URL(req.url).searchParams;
  const { data, error } = parse(schema, { lat: sp.get("lat"), lng: sp.get("lng") });
  if (error) return fail("Invalid location");
  try {
    const addr = await reverseGeocode(data.lat.toFixed(6), data.lng.toFixed(6));
    if (!addr.line && !addr.pincode) return fail("Could not find an address here. Please type it.", 404);
    return ok(addr);
  } catch (e) {
    console.error("Reverse geocode failed:", e.message);
    return fail("Address lookup is not available right now. Please type the address.", 502);
  }
}

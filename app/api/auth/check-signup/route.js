import { z } from "zod";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { ok, fail } from "@/lib/api";
import { phoneSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { rateLimit, clientIp } from "@/lib/rateLimit";

const schema = z.object({ phone: phoneSchema, email: z.string().trim().toLowerCase().max(120).optional().default("") });

// Sign-up step 1: tell the customer early if the phone or email already has an account
// (otherwise they only find out after the OTP and password steps).
export async function POST(req) {
  if (!rateLimit(`check-signup:${clientIp(req.headers)}`, 30, 60 * 60 * 1000).ok) {
    return fail("Too many requests from this network. Try again later.", 429);
  }
  const { data, error } = parse(schema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  if (await User.exists({ phone: data.phone })) return fail("This mobile number is already registered. Please log in.", 409);
  if (data.email && (await User.exists({ email: data.email }))) return fail("This email is already registered. Please log in.", 409);
  return ok({ available: true });
}

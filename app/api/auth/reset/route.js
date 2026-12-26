import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { ok, fail } from "@/lib/api";
import { emailVerificationOn } from "@/lib/authConfig";
import { resetSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { consumeToken } from "@/lib/otp";

export async function POST(req) {
  if (!emailVerificationOn()) return fail("Email verification is turned off", 403);
  if (!rateLimit(`reset:${clientIp(req.headers)}`, 10, 60 * 60 * 1000).ok) return fail("Too many attempts. Try again later.", 429);
  const { data, error } = parse(resetSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  if (!(await consumeToken(data.email, "reset", data.token))) return fail("Verification expired. Please start again.");
  const r = await User.updateOne({ email: data.email }, { passwordHash: await bcrypt.hash(data.password, 10), emailVerified: true });
  if (!r.matchedCount) return fail("Account not found", 404);
  return ok({ reset: true });
}

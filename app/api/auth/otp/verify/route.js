import { connectDB } from "@/lib/db";
import { ok, fail } from "@/lib/api";
import { emailVerificationOn, passwordResetOn, resetEmailFor } from "@/lib/authConfig";
import { otpVerifySchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { verifyOtp } from "@/lib/otp";

export async function POST(req) {
  if (!rateLimit(`otp-verify:${clientIp(req.headers)}`, 30, 15 * 60 * 1000).ok) {
    return fail("Too many attempts. Try again later.", 429);
  }
  const { data, error } = parse(otpVerifySchema, await readJson(req));
  if (error) return fail(error);
  if (data.purpose === "register" ? !emailVerificationOn() : !passwordResetOn()) return fail("This is turned off", 403);
  await connectDB();
  const email = data.purpose === "reset" ? await resetEmailFor(data.email) : data.email;
  if (!email) return fail("Wrong or expired code");
  const r = await verifyOtp(email, data.purpose, data.code);
  if (r.error) return fail(r.error);
  return ok({ token: r.token });
}

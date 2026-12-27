import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { ok, fail } from "@/lib/api";
import { emailVerificationOn, passwordResetOn, resetEmailFor, maskEmail } from "@/lib/authConfig";
import { otpSendSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { issueOtp } from "@/lib/otp";
import { sendOtpEmail } from "@/lib/mail";
import Otp from "@/models/Otp";

export async function POST(req) {
  if (!rateLimit(`otp-send:${clientIp(req.headers)}`, 10, 60 * 60 * 1000).ok) {
    return fail("Too many requests from this network. Try again later.", 429);
  }
  const { data, error } = parse(otpSendSchema, await readJson(req));
  if (error) return fail(error);
  if (data.purpose === "register" && !emailVerificationOn()) return fail("Email verification is turned off", 403);
  if (data.purpose === "reset" && !passwordResetOn()) return fail("Password reset by email is not available. Please call the shop.", 403);
  await connectDB();

  if (data.purpose === "register" && (await User.exists({ email: data.email }))) return fail("This email is already registered. Please log in.", 409);
  // Reset: the account can be found by email or phone; the code always goes to the email saved on it.
  // Unknown account: same reply, nothing sent (no account probing).
  let to = data.email;
  if (data.purpose === "reset") {
    to = await resetEmailFor(data.email);
    if (!to) return ok({ sent: true, to: null });
  }

  const issued = await issueOtp(to, data.purpose);
  if (issued.error) return fail(issued.error, issued.status);
  try {
    await sendOtpEmail(to, issued.code, data.purpose);
  } catch (e) {
    console.error("OTP email failed:", e.message);
    await Otp.deleteOne({ email: to, purpose: data.purpose });
    return fail("Could not send the email. Please try again.", 502);
  }
  return ok({ sent: true, to: data.purpose === "reset" ? maskEmail(to) : to });
}

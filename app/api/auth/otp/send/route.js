import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { ok, fail } from "@/lib/api";
import { emailVerificationOn } from "@/lib/authConfig";
import { otpSendSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { issueOtp } from "@/lib/otp";
import { sendOtpEmail } from "@/lib/mail";
import Otp from "@/models/Otp";

export async function POST(req) {
  if (!emailVerificationOn()) return fail("Email verification is turned off", 403);
  if (!rateLimit(`otp-send:${clientIp(req.headers)}`, 10, 60 * 60 * 1000).ok) {
    return fail("Too many requests from this network. Try again later.", 429);
  }
  const { data, error } = parse(otpSendSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();

  const user = await User.findOne({ email: data.email }).select("_id").lean();
  if (data.purpose === "register" && user) return fail("This email is already registered. Please log in.", 409);
  // Reset: same reply whether or not the account exists (no account probing)
  if (data.purpose === "reset" && !user) return ok({ sent: true });

  const issued = await issueOtp(data.email, data.purpose);
  if (issued.error) return fail(issued.error, issued.status);
  try {
    await sendOtpEmail(data.email, issued.code, data.purpose);
  } catch (e) {
    console.error("OTP email failed:", e.message);
    await Otp.deleteOne({ email: data.email, purpose: data.purpose });
    return fail("Could not send the email. Please try again.", 502);
  }
  return ok({ sent: true });
}

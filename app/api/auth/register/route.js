import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { ok, fail } from "@/lib/api";
import { registerSchema, registerPlainSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { consumeToken } from "@/lib/otp";
import { emailVerificationOn } from "@/lib/authConfig";

// EMAIL_VERIFICATION=true: needs a token from /api/auth/otp/verify (email verified) plus the password.
// EMAIL_VERIFICATION=false: plain sign-up (email optional, nothing verified).
export async function POST(req) {
  if (!rateLimit(`register:${clientIp(req.headers)}`, 10, 60 * 60 * 1000).ok) {
    return fail("Too many sign-ups from this network. Try again later.", 429);
  }
  const verify = emailVerificationOn();
  const { data, error } = parse(verify ? registerSchema : registerPlainSchema, await readJson(req));
  if (error) return fail(error);
  const email = data.email || undefined;
  await connectDB();

  if (await User.exists({ $or: [{ phone: data.phone }, ...(email ? [{ email }] : [])] })) {
    return fail("An account with this phone or email already exists", 409);
  }
  if (verify && !(await consumeToken(data.email, "register", data.token))) {
    return fail("Email verification expired. Please verify again.", 400);
  }
  try {
    const user = await User.create({
      name: data.name,
      phone: data.phone,
      email,
      emailVerified: verify,
      birthDate: new Date(`${data.birthDate}T00:00:00Z`),
      adminSeen: false,
      passwordHash: await bcrypt.hash(data.password, 10),
      role: "user", // role is never taken from the client
    });
    return ok({ id: user._id.toString() }, 201);
  } catch {
    return fail("An account with this phone or email already exists", 409);
  }
}

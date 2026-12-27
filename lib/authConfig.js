// EMAIL_VERIFICATION=true in .env turns on OTP email verification (sign-up) and forgot-password.
export const emailVerificationOn = () => String(process.env.EMAIL_VERIFICATION || "").toLowerCase() === "true";

// Forgot password by email code. On with PASSWORD_RESET_EMAIL=true (or when sign-up email OTP is on).
export const passwordResetOn = () => String(process.env.PASSWORD_RESET_EMAIL || "").toLowerCase() === "true" || emailVerificationOn();

// Reset can start from an email or a 10-digit phone: returns the account's email, or null.
export async function resetEmailFor(identifier) {
  const User = (await import("@/models/User")).default;
  const id = String(identifier || "").trim().toLowerCase();
  const q = /^[6-9]\d{9}$/.test(id) ? { phone: id } : { email: id };
  const u = await User.findOne(q).select("email").lean();
  return u?.email || null;
}

// "vinayak@gmail.com" -> "vi*****@gmail.com"
export const maskEmail = (e) => String(e).replace(/^(.{2})(.*)(@.*)$/, (_, a, b, c) => a + "*".repeat(Math.max(3, b.length)) + c);

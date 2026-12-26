import crypto from "crypto";
import Otp from "@/models/Otp";

const hmac = (v) => crypto.createHmac("sha256", process.env.NEXTAUTH_SECRET || "dev-secret").update(String(v)).digest("hex");
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export const OTP_TTL_MS = 10 * 60 * 1000;
export const TOKEN_TTL_MS = 15 * 60 * 1000;
export const RESEND_GAP_MS = 60 * 1000;
export const MAX_SENDS_PER_HOUR = 5;
export const MAX_ATTEMPTS = 5;

// Creates (or replaces) a code. Returns { code } or { error, status }.
export async function issueOtp(email, purpose) {
  const now = Date.now();
  const existing = await Otp.findOne({ email, purpose });
  let sendCount = 1;
  let windowStart = new Date(now);
  if (existing) {
    if (now - existing.lastSentAt.getTime() < RESEND_GAP_MS) {
      const wait = Math.ceil((RESEND_GAP_MS - (now - existing.lastSentAt.getTime())) / 1000);
      return { error: `Please wait ${wait}s before asking for another code`, status: 429 };
    }
    if (now - existing.windowStart.getTime() < 60 * 60 * 1000) {
      if (existing.sendCount >= MAX_SENDS_PER_HOUR) return { error: "Too many codes requested. Try again in an hour.", status: 429 };
      sendCount = existing.sendCount + 1;
      windowStart = existing.windowStart;
    }
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
  await Otp.findOneAndUpdate(
    { email, purpose },
    { codeHash: hmac(`${email}:${purpose}:${code}`), attempts: 0, verified: false, tokenHash: null, lastSentAt: new Date(now), windowStart, sendCount, expiresAt: new Date(now + OTP_TTL_MS) },
    { upsert: true }
  );
  return { code };
}

// Checks a code. On success returns { token } (single use, used by register/reset).
export async function verifyOtp(email, purpose, code) {
  const existing = await Otp.findOne({ email, purpose }).lean();
  if (!existing || existing.verified || existing.expiresAt < new Date()) return { error: "Code expired. Request a new one." };
  // Use up one attempt atomically; fails once MAX_ATTEMPTS have been used, even for parallel requests
  const doc = await Otp.findOneAndUpdate(
    { _id: existing._id, verified: false, attempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { new: true }
  );
  if (!doc) {
    await Otp.deleteOne({ _id: existing._id });
    return { error: "Too many wrong attempts. Request a new code." };
  }
  if (!safeEq(doc.codeHash, hmac(`${email}:${purpose}:${code}`))) return { error: "Wrong code" };
  const token = crypto.randomBytes(24).toString("hex");
  doc.verified = true;
  doc.tokenHash = hmac(`token:${token}`);
  doc.expiresAt = new Date(Date.now() + TOKEN_TTL_MS);
  await doc.save();
  return { token };
}

// Consumes a verification token (deletes it so it works once). Returns true/false.
export async function consumeToken(email, purpose, token) {
  const doc = await Otp.findOne({ email, purpose, verified: true });
  if (!doc || !doc.tokenHash || doc.expiresAt < new Date()) return false;
  if (!safeEq(doc.tokenHash, hmac(`token:${token}`))) return false;
  await doc.deleteOne();
  return true;
}

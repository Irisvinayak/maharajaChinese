// Forgot-password flow on a running server (:3059) started with PASSWORD_RESET_EMAIL=true, EMAIL_VERIFICATION=false,
// no SMTP and NEXTAUTH_SECRET=testsecretxyz. As no email can be sent, the test puts a known code in the DB itself.
//   node --env-file=.env scripts/test-forgot-password.mjs
import crypto from "crypto";
import mongoose from "mongoose";

const BASE = "http://localhost:3059";
const SECRET = "testsecretxyz"; // must match the test server
const PHONE = "6000000555";
const EMAIL = "forgot.test.maharaja@example.com";
const OLD = "OldPass@123";
const NEW = "NewPass@456";
let pass = 0, fail = 0;
const check = (name, okay, extra = "") => { okay ? pass++ : fail++; console.log(`${okay ? "PASS" : "FAIL"}  ${name}${!okay && extra ? "  -> " + extra : ""}`); };
let ip = 0;
const call = async (path, body) => (await fetch(BASE + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", "x-vercel-forwarded-for": `10.5.5.${++ip}` }, body: body && JSON.stringify(body) })).json();
async function login(identifier, password) {
  const c = await fetch(`${BASE}/api/auth/csrf`);
  const jar = (c.headers.getSetCookie?.() || []).map((x) => x.split(";")[0]).join("; ");
  const { csrfToken } = await c.json();
  const r = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", cookie: jar }, body: new URLSearchParams({ csrfToken, identifier, password, json: "true" }) });
  return (r.headers.getSetCookie?.() || []).some((x) => x.startsWith("next-auth.session-token") || x.includes("session-token="));
}
const plant = (db, code) =>
  db.collection("otps").updateOne(
    { email: EMAIL, purpose: "reset" },
    { $set: { codeHash: crypto.createHmac("sha256", SECRET).update(`${EMAIL}:reset:${code}`).digest("hex"), attempts: 0, verified: false, tokenHash: null, lastSentAt: new Date(0), windowStart: new Date(), sendCount: 1, expiresAt: new Date(Date.now() + 600000) } },
    { upsert: true }
  );

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const clean = async () => { await db.collection("users").deleteMany({ phone: PHONE }); await db.collection("otps").deleteMany({ email: EMAIL }); };
try {
  await clean();
  const cfg = await call("/api/auth/config");
  check("config says reset is on (sign-up OTP off)", cfg.data?.passwordReset === true && cfg.data?.emailVerification === false, JSON.stringify(cfg.data));
  const reg = await call("/api/auth/register", { name: "Forgot Test", phone: PHONE, email: EMAIL, birthDate: "1990-01-01", password: OLD, confirmPassword: OLD });
  check("test account created", reg.success, reg.error);
  check("old password works", await login(PHONE, OLD));

  const unknown = await call("/api/auth/otp/send", { email: "nobody.here.maharaja@example.com", purpose: "reset" });
  check("unknown account: same calm reply, nothing sent", unknown.success && unknown.data.to === null);
  check("rubbish input refused", !(await call("/api/auth/otp/send", { email: "abc", purpose: "reset" })).success);
  const byPhone = await call("/api/auth/otp/send", { email: PHONE, purpose: "reset" });
  check("send by phone reaches the mail step (no SMTP here, so it reports the mail error)", !byPhone.success && /email/i.test(byPhone.error), byPhone.error);

  await plant(db, "123456");
  check("wrong code refused", !(await call("/api/auth/otp/verify", { email: PHONE, purpose: "reset", code: "000000" })).success);
  const v = await call("/api/auth/otp/verify", { email: PHONE, purpose: "reset", code: "123456" });
  check("right code (typed phone) gives a token", v.success && v.data.token, v.error);
  check("password under 6 characters refused", !(await call("/api/auth/reset", { email: PHONE, password: "weak", confirmPassword: "weak", token: v.data?.token })).success);
  check("mismatched confirm refused", !(await call("/api/auth/reset", { email: PHONE, password: NEW, confirmPassword: "NewPass@457", token: v.data?.token })).success);
  check("token for another account refused", !(await call("/api/auth/reset", { email: "9999999998", password: NEW, confirmPassword: NEW, token: v.data?.token })).success);
  const r = await call("/api/auth/reset", { email: PHONE, password: NEW, confirmPassword: NEW, token: v.data?.token });
  check("password reset via phone", r.success, r.error);
  check("token cannot be used twice", !(await call("/api/auth/reset", { email: PHONE, password: "Other@789x", confirmPassword: "Other@789x", token: v.data?.token })).success);
  check("old password no longer works", !(await login(PHONE, OLD)));
  check("new password works", await login(PHONE, NEW));

  await plant(db, "654321");
  const v2 = await call("/api/auth/otp/verify", { email: EMAIL.toUpperCase(), purpose: "reset", code: "654321" });
  check("reset also works with the email (any case)", v2.success, v2.error);
  const stored = (await db.collection("users").findOne({ phone: PHONE }))?.passwordHash || "";
  check("password stored as a bcrypt hash, not plain text", stored.startsWith("$2") && !stored.includes(NEW));
} finally {
  await clean();
  console.log(`\n${pass} passed, ${fail} failed. Test account removed.`);
  await mongoose.disconnect();
}

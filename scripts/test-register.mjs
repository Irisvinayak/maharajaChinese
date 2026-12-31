// Integration test for sign-up rules + new-customer alert. Needs a server on :3059 started with EMAIL_VERIFICATION=false.
//   node --env-file=.env scripts/test-register.mjs
import mongoose from "mongoose";

const BASE = "http://localhost:3059";
const PHONE = "6000000777";
let pass = 0, fail = 0;
const check = (name, okay, extra = "") => { okay ? pass++ : fail++; console.log(`${okay ? "PASS" : "FAIL"}  ${name}${extra ? "  -> " + extra : ""}`); };

async function login(identifier, password) {
  const c = await fetch(`${BASE}/api/auth/csrf`);
  const jar = (c.headers.getSetCookie?.() || []).map((x) => x.split(";")[0]).join("; ");
  const { csrfToken } = await c.json();
  const r = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", cookie: jar }, body: new URLSearchParams({ csrfToken, identifier, password, json: "true" }) });
  return [jar, ...(r.headers.getSetCookie?.() || []).map((x) => x.split(";")[0])].join("; ");
}
const call = async (cookie, method, path, body) => (await fetch(BASE + path, { method, headers: { "content-type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body) })).json();

await mongoose.connect(process.env.MONGODB_URI);
const users = mongoose.connection.db.collection("users");
await users.deleteMany({ phone: { $in: [PHONE, "6000000776"] } });

const good = { name: "Reg Test", phone: PHONE, email: "regtest.maharaja@example.com", birthDate: "1995-06-15", password: "Strong@123", confirmPassword: "Strong@123" };
// Each attempt comes from a different (fake) network so the 10-per-hour sign-up limit does not get in the way
let ipN = 0;
const reg = async (over) =>
  (await fetch(`${BASE}/api/auth/register`, { method: "POST", headers: { "content-type": "application/json", "x-vercel-forwarded-for": `10.9.8.${++ipN}` }, body: JSON.stringify({ ...good, ...over }) })).json();
try {
  let r = await reg({ password: "12345", confirmPassword: "12345" });
  check("password under 6 characters refused", !r.success && /6 characters/.test(r.error), r.error);
  r = await reg({ phone: "6000000776", email: "simplepw.maharaja@example.com", password: "123456", confirmPassword: "123456" });
  check("simple 6-digit password allowed (numbers only)", r.success, r.error);
  r = await reg({ password: "Strong@12", confirmPassword: "Strong@13" });
  check("passwords must match", !r.success && /match/i.test(r.error), r.error);
  r = await reg({ email: "name@gmail" });
  check("email without .com refused", !r.success && /email/i.test(r.error), r.error);
  r = await reg({ email: "na me@gmail.com" });
  check("email with space refused", !r.success, r.error);
  r = await reg({ birthDate: "2099-01-01" });
  check("future birthdate refused", !r.success && /birth/i.test(r.error), r.error);
  r = await reg({ birthDate: "2001-02-30" });
  check("impossible date refused", !r.success, r.error);
  r = await reg({ birthDate: "" });
  check("birthdate required", !r.success, r.error);
  r = await reg({ email: "" });
  check("email required", !r.success && /email/i.test(r.error), r.error);
  r = await reg({ name: "" });
  check("name required", !r.success && /name/i.test(r.error), r.error);
  r = await reg({ phone: "" });
  check("phone required", !r.success, r.error);
  r = await reg({ role: "admin" });
  check("valid sign-up works", r.success, r.error);
  const u = await users.findOne({ phone: PHONE });
  check("saved as user (role not from client)", u?.role === "user");
  check("birthdate saved", u?.birthDate?.toISOString().slice(0, 10) === "1995-06-15");
  check("marked as new for admin", u?.adminSeen === false);

  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  const cust = await login(PHONE, "Strong@123");
  check("new customer can log in", cust.includes("session-token"));
  const n = await call(admin, "GET", "/api/customers/new");
  check("admin sees the new customer", n.success && n.data.users.some((x) => x.phone === PHONE), JSON.stringify(n.data?.count));
  check("customer cannot read new sign-ups", !(await call(cust, "GET", "/api/customers/new")).success);
  check("customer cannot clear the badge", !(await call(cust, "POST", "/api/customers/new")).success);
  await call(admin, "POST", "/api/customers/new");
  check("opening Customers clears the badge", (await users.findOne({ phone: PHONE }))?.adminSeen === true);
} finally {
  await users.deleteMany({ phone: { $in: [PHONE, "6000000776"] } });
  console.log(`\n${pass} passed, ${fail} failed. Test user removed.`);
  await mongoose.disconnect();
}

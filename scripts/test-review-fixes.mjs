// Tests for the fixes from the code review. Needs a server on :3059 started with the fake keys from
// docs/PAYMENTS_AND_WHATSAPP_SETUP.md section 3 (NEXTAUTH_SECRET=testsecretxyz, RAZORPAY_WEBHOOK_SECRET=whsec123).
// Creates synthetic data and removes it; restores any setting or stock it changes.
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import crypto from "crypto";

const BASE = "http://localhost:3059";
const AUTH_SECRET = "testsecretxyz";
const U1 = { email: "revfix1-cleanup@example.com", phone: "9000000031" };
const U2 = { email: "revfix2-cleanup@example.com", phone: "9000000032" };
const ADM = { email: "revfix-admin-cleanup@example.com", phone: "9000000033" };
let pass = 0, failN = 0;
const check = (label, cond, extra = "") => { (cond ? pass++ : failN++); console.log(cond ? "PASS" : "FAIL", label, cond ? "" : extra); };
const hm = (s, d) => crypto.createHmac("sha256", s).update(d).digest("hex");

async function login(identifier, password) {
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  const { csrfToken } = await csrfRes.json();
  const jar = csrfRes.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", cookie: jar }, body: new URLSearchParams({ csrfToken, identifier, password, json: "true" }) });
  const map = new Map([...csrfRes.headers.getSetCookie(), ...res.headers.getSetCookie()].map((c) => c.split(";")[0]).map((c) => [c.split("=")[0], c]));
  return [...map.values()].join("; ");
}
const call = async (cookie, method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t.slice(0, 200) }; }
  return { status: r.status, ...j };
};

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const oid = (s) => new mongoose.Types.ObjectId(String(s));
const coll = (n) => db.collection(n);
let stockDish = null, origStock = null;
const cleanup = async () => {
  for (const u of [U1, U2, ADM]) {
    const doc = await coll("users").findOne({ email: u.email });
    if (doc) {
      const orders = await coll("orders").find({ user: doc._id }).project({ _id: 1 }).toArray();
      await coll("couponuses").deleteMany({ order: { $in: orders.map((o) => o._id) } });
      await coll("orders").deleteMany({ user: doc._id });
      await coll("addresses").deleteMany({ user: doc._id });
    }
    await coll("users").deleteMany({ email: u.email });
  }
  await coll("coupons").deleteMany({ code: { $in: ["RACE1", "FREEALL", "RENAMEME", "RENAMED1", "PCT10"] } });
  await coll("otps").deleteMany({ email: U1.email });
  if (stockDish) await coll("menuitems").updateOne({ _id: stockDish }, { $set: { stockCount: origStock } });
};

try {
  await cleanup();
  const mk = async (u, role = "user") => (await coll("users").insertOne({ name: "Rev Fix", email: u.email, phone: u.phone, role, emailVerified: true, passwordHash: await bcrypt.hash("testpass1", 10), createdAt: new Date() })).insertedId;
  const u1 = await mk(U1), u2 = await mk(U2), adminId = await mk(ADM, "admin");
  const addrA = (await coll("addresses").insertOne({ user: u1, label: "Home", line: "Test line A", landmark: "", pincode: "410206", isDefault: true, createdAt: new Date(), updatedAt: new Date() })).insertedId;
  const addrB = (await coll("addresses").insertOne({ user: u1, label: "Work", line: "Test line B", landmark: "", pincode: "410206", isDefault: false, createdAt: new Date(), updatedAt: new Date() })).insertedId;
  const c1 = await login(U1.phone, "testpass1"), c2 = await login(U2.phone, "testpass1");
  const realAdmin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  check("logins", [c1, c2, realAdmin].every((c) => c.includes("session-token")));

  const menu = (await call("", "GET", "/api/menu")).data;
  const dish = menu.find((m) => m.isAvailable && m.stockCount == null && m.variants[0].price >= 100);
  const line = { menuItemId: dish._id, variant: dish.variants[0].label, qty: 1 };
  const deliv = (extra = {}) => ({ orderType: "delivery", items: [line], addressId: String(addrA), phone: U1.phone, note: "", paymentMethod: "cod", couponCode: "", ...extra });
  const take = (extra = {}) => ({ orderType: "takeaway", items: [line], phone: U1.phone, note: "", paymentMethod: "pay_at_shop", couponCode: "", pickupInMinutes: 0, ...extra });

  // 1. Online payment was removed: it is refused
  stockDish = oid(dish._id); origStock = dish.stockCount ?? null;
  const on = await call(c1, "POST", "/api/orders", take({ paymentMethod: "online" }));
  check("online payment is refused (removed)", !on.success && on.status === 400, on.error);

  // 4. Per-customer coupon limit under 5 parallel orders
  await coll("coupons").insertOne({ code: "RACE1", description: "", type: "flat", value: 5, minOrder: 0, maxDiscount: null, usageLimit: null, perUserLimit: 1, firstOrderOnly: false, isActive: true, usedCount: 0, createdAt: new Date(), updatedAt: new Date() });
  const race = await Promise.all(Array.from({ length: 5 }, () => call(c2, "POST", "/api/orders", { ...take({ couponCode: "RACE1" }), phone: U2.phone })));
  const won = race.filter((r) => r.success);
  const raceCoupon = await coll("coupons").findOne({ code: "RACE1" });
  check("FIX 11: 5 orders at once with a once-per-customer coupon -> exactly 1 succeeds", won.length === 1, `${won.length} succeeded: ${race.map((r) => r.error || "ok").join(" | ")}`);
  check("FIX 11: coupon counted once", raceCoupon.usedCount === 1 && (await coll("couponuses").countDocuments({ coupon: raceCoupon._id })) === 1);
  if (won[0]) {
    await call(realAdmin, "PATCH", `/api/orders/${won[0].data.id}`, { status: "cancelled" });
    const rc = await coll("coupons").findOne({ code: "RACE1" });
    check("cancel gives the coupon use back (count and per-customer record)", rc.usedCount === 0 && (await coll("couponuses").countDocuments({ coupon: rc._id })) === 0);
    check("customer can use it again after cancel", (await call(c2, "POST", "/api/orders", { ...take({ couponCode: "RACE1" }), phone: U2.phone })).success);
  }

  // 5. Renaming a coupon keeps its count working
  await coll("coupons").insertOne({ code: "RENAMEME", description: "", type: "flat", value: 5, minOrder: 0, maxDiscount: null, usageLimit: null, perUserLimit: null, firstOrderOnly: false, isActive: true, usedCount: 0, createdAt: new Date(), updatedAt: new Date() });
  const rn = await call(c1, "POST", "/api/orders", take({ couponCode: "RENAMEME" }));
  const rnCoupon = await coll("coupons").findOne({ code: "RENAMEME" });
  check("order stores the coupon id", String((await coll("orders").findOne({ _id: oid(rn.data.id) })).coupon.id) === String(rnCoupon._id));
  check("rename coupon", (await call(realAdmin, "PUT", `/api/coupons/${rnCoupon._id}`, { code: "RENAMED1" })).success);
  await call(realAdmin, "PATCH", `/api/orders/${rn.data.id}`, { status: "cancelled" });
  check("FIX 'rename': cancel after rename still gives the use back", (await coll("coupons").findOne({ _id: rnCoupon._id })).usedCount === 0);

  // 6. Percent over 100 by editing only the value
  await coll("coupons").insertOne({ code: "PCT10", description: "", type: "percent", value: 10, minOrder: 0, maxDiscount: null, usageLimit: null, perUserLimit: 1, firstOrderOnly: false, isActive: true, usedCount: 0, createdAt: new Date(), updatedAt: new Date() });
  const pct = await coll("coupons").findOne({ code: "PCT10" });
  check("FIX 'percent': value 500 on a percent coupon is refused", !(await call(realAdmin, "PUT", `/api/coupons/${pct._id}`, { value: 500 })).success);

  // 7. ₹0 order
  await coll("coupons").insertOne({ code: "FREEALL", description: "", type: "flat", value: 100000, minOrder: 0, maxDiscount: null, usageLimit: null, perUserLimit: null, firstOrderOnly: false, isActive: true, usedCount: 0, createdAt: new Date(), updatedAt: new Date() });
  check("₹0 order is fine with pay at shop", (await call(c1, "POST", "/api/orders", take({ couponCode: "FREEALL" }))).success);

  // 8. Demoted / deleted admin loses access at once
  const ac = await login(ADM.phone, "testpass1");
  check("temp admin can use admin APIs", (await call(ac, "GET", "/api/customers")).status === 200);
  await coll("users").updateOne({ _id: adminId }, { $set: { role: "user" } });
  check("FIX 10: demoted admin is refused immediately (403)", (await call(ac, "GET", "/api/customers")).status === 403);
  await coll("users").deleteOne({ _id: adminId });
  check("FIX 10: deleted account is logged out immediately (401)", (await call(ac, "GET", "/api/orders")).status === 401);

  // 9. Saving a dish does not overwrite stock
  const before = await coll("menuitems").findOne({ _id: oid(dish._id) });
  await coll("menuitems").updateOne({ _id: before._id }, { $set: { stockCount: 7 } });
  const put = await call(realAdmin, "PUT", `/api/menu/${dish._id}`, { name: before.name, type: before.type, category: before.category, variants: before.variants, image: before.image, isAvailable: before.isAvailable, stockCount: 99 });
  check("FIX 13: dish edit keeps live stock (7, not 99)", put.success && (await coll("menuitems").findOne({ _id: before._id })).stockCount === 7, JSON.stringify(put.error));
  await coll("menuitems").updateOne({ _id: before._id }, { $set: { stockCount: before.stockCount ?? null } });

  // 10. Impossible report dates do not crash
  for (const d of ["2026-13-45", "2026-02-30"]) check(`FIX 'dates': report with ${d} -> 200`, (await call(realAdmin, "GET", `/api/reports/daily?date=${d}`)).status === 200);
  check("FIX 'dates': CSV with a bad date -> 200", (await fetch(`${BASE}/api/export/orders?from=2026-99-99`, { headers: { cookie: realAdmin } })).status === 200);

  // 11. Address edits keep the default and cannot touch other customers
  const editA = await call(c1, "PUT", `/api/addresses/${addrA}`, { label: "Home", line: "Test line A edited", landmark: "", pincode: "410206" });
  check("FIX 'address': editing the default (no isDefault sent) keeps it default", editA.success && editA.data.isDefault === true);
  check("someone else's address -> 404", (await call(c2, "PUT", `/api/addresses/${addrA}`, { label: "X", line: "Hijack attempt", landmark: "", pincode: "410206", isDefault: true })).status === 404);
  check("FIX 'address': and the owner's default is untouched", (await coll("addresses").findOne({ _id: addrA })).isDefault === true);
  const makeB = await call(c1, "PUT", `/api/addresses/${addrB}`, { label: "Work", line: "Test line B", landmark: "", pincode: "410206", isDefault: true });
  check("making another address default moves the default", makeB.data?.isDefault === true && (await coll("addresses").findOne({ _id: addrA })).isDefault === false);

  // 12. OTP: 12 wrong guesses at once cannot exceed 5 attempts
  await coll("otps").insertOne({ email: U1.email, purpose: "register", codeHash: hm(AUTH_SECRET, `${U1.email}:register:123456`), attempts: 0, verified: false, tokenHash: null, lastSentAt: new Date(), windowStart: new Date(), sendCount: 1, expiresAt: new Date(Date.now() + 600000) });
  const burst = await Promise.all(Array.from({ length: 12 }, () => call("", "POST", "/api/auth/otp/verify", { email: U1.email, purpose: "register", code: "000000" })));
  const wrongs = burst.filter((r) => r.error === "Wrong code").length;
  const otpDoc = await coll("otps").findOne({ email: U1.email, purpose: "register" });
  check("FIX 'otp': at most 5 guesses counted in a burst of 12", wrongs <= 5 && (!otpDoc || otpDoc.attempts <= 5), `${wrongs} wrong, attempts=${otpDoc?.attempts}`);
} finally {
  await cleanup();
  console.log(`\n${pass} passed, ${failN} failed. Test data cleaned up.`);
  await mongoose.disconnect();
}

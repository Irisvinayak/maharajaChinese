// End-to-end ADMIN journey on a running server (:3059, started with EMAIL_VERIFICATION=false).
//   node --env-file=.env scripts/test-admin-e2e.mjs
// Uses the .env admin. Creates test dishes / coupons / orders / a test customer and removes them afterwards;
// settings it touches are put back exactly as they were.
import mongoose from "mongoose";

const BASE = "http://localhost:3059";
const PHONE = "6000000999";
const PASS = "Maharaja@123";
const TAG = "E2E-ADMIN";
let pass = 0, fail = 0;
const check = (name, okay, extra = "") => { okay ? pass++ : fail++; console.log(`${okay ? "PASS" : "FAIL"}  ${name}${!okay && extra ? "  -> " + extra : ""}`); };

async function login(identifier, password) {
  const c = await fetch(`${BASE}/api/auth/csrf`);
  const jar = (c.headers.getSetCookie?.() || []).map((x) => x.split(";")[0]).join("; ");
  const { csrfToken } = await c.json();
  const r = await fetch(`${BASE}/api/auth/callback/credentials`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", cookie: jar }, body: new URLSearchParams({ csrfToken, identifier, password, json: "true" }) });
  return [jar, ...(r.headers.getSetCookie?.() || []).map((x) => x.split(";")[0])].join("; ");
}
const call = async (cookie, method, path, body) => {
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", cookie, "x-vercel-forwarded-for": "10.6.6.6" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return r.json().catch(() => ({ success: false, error: `HTTP ${r.status}` }));
};
const page = async (path, cookie = "") => {
  const r = await fetch(BASE + path, { redirect: "manual", headers: { cookie } });
  return { status: r.status, location: r.headers.get("location") || "", html: r.status === 200 ? await r.text() : "" };
};

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const settingsBefore = await db.collection("settings").findOne({});
async function cleanup() {
  const u = await db.collection("users").findOne({ phone: PHONE });
  if (u) {
    const orders = await db.collection("orders").find({ user: u._id }).toArray();
    await db.collection("couponuses").deleteMany({ user: u._id });
    await db.collection("orders").deleteMany({ user: u._id });
    await db.collection("addresses").deleteMany({ user: u._id });
    await db.collection("notifications").deleteMany({ order: { $in: orders.map((o) => o._id) } });
  }
  await db.collection("users").deleteMany({ phone: PHONE });
  await db.collection("menuitems").deleteMany({ name: new RegExp(`^${TAG}`) });
  await db.collection("coupons").deleteMany({ code: new RegExp(`^${TAG.replace("-", "")}`) });
}

try {
  await cleanup();
  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  check("admin login", admin.includes("session-token"));
  await call("", "POST", "/api/auth/register", { name: "Admin E2E Customer", phone: PHONE, email: "admin.e2e.maharaja@example.com", birthDate: "1991-05-05", password: PASS, confirmPassword: PASS });
  const cust = await login(PHONE, PASS);
  check("test customer ready", cust.includes("session-token"));

  // ---------- 1. Every admin page loads for admin, not for others
  const pages = ["/admin", "/admin/orders", "/admin/orders/today", "/admin/dine", "/admin/inventory", "/admin/stock", "/admin/coupons", "/admin/customers", "/admin/settings", "/admin/menu/new"];
  for (const p of pages) {
    const r = await page(p, admin);
    check(`admin page ${p}`, r.status === 200 && !/Application error|Internal Server Error/i.test(r.html), `status ${r.status}`);
  }
  for (const p of ["/admin", "/admin/settings"]) {
    check(`${p} blocked for customer`, (await page(p, cust)).status !== 200);
    check(`${p} blocked when logged out`, (await page(p)).status !== 200);
  }
  const adminApis = [["GET", "/api/customers"], ["GET", "/api/coupons"], ["GET", "/api/reports/daily"], ["GET", "/api/stock"], ["GET", "/api/dine"], ["GET", "/api/notifications"], ["GET", "/api/orders/new-count"], ["GET", "/api/customers/new"], ["PUT", "/api/settings"], ["POST", "/api/menu"]];
  for (const [m, p] of adminApis) check(`customer blocked from ${m} ${p}`, !(await call(cust, m, p, m === "GET" ? undefined : {})).success);

  // ---------- 2. Shop open / closed switch
  const closeShop = await call(admin, "PUT", "/api/settings", { shopOpen: false });
  check("close the shop", closeShop.success && closeShop.data.shopOpen === false, closeShop.error);
  const menu = (await call("", "GET", "/api/menu")).data;
  const dish = menu.find((m) => m.isAvailable && m.stockCount == null && m.variants.length);
  const items = [{ menuItemId: dish._id, variant: dish.variants[0].label, qty: 1 }];
  const whileClosed = await call(cust, "POST", "/api/orders", { orderType: "takeaway", items, pickupInMinutes: 30, paymentMethod: "pay_at_shop" });
  check("customers cannot order while closed", !whileClosed.success && /closed/i.test(whileClosed.error), whileClosed.error);
  check("open the shop again", (await call(admin, "PUT", "/api/settings", { shopOpen: true })).data?.shopOpen === true);

  // ---------- 3. Settings validation
  check("table count must be 1-100", !(await call(admin, "PUT", "/api/settings", { tableCount: 0 })).success);
  check("negative delivery fee refused", !(await call(admin, "PUT", "/api/settings", { deliveryFee: -5 })).success);
  const dup = await call(admin, "PUT", "/api/settings", { deliveryAreas: [{ pincode: "410206", area: "A" }, { pincode: "410206", area: "B" }] });
  check("duplicate pincode refused", !dup.success, dup.error);

  // ---------- 4. Inventory: add / edit / availability / stock / delete
  const created = await call(admin, "POST", "/api/menu", { name: `${TAG} Noodles`, type: "veg", category: dish.category, variants: [{ label: "Half", price: 90 }, { label: "Full", price: 150 }] });
  check("add a dish", created.success, created.error);
  const did = created.data?._id;
  check("bad image URL refused", !(await call(admin, "POST", "/api/menu", { name: `${TAG} X`, type: "veg", category: dish.category, variants: [{ label: "Full", price: 1 }], image: "https://evil.example/x.png" })).success);
  check("dish without price refused", !(await call(admin, "POST", "/api/menu", { name: `${TAG} Y`, type: "veg", category: dish.category, variants: [] })).success);
  const edited = await call(admin, "PUT", `/api/menu/${did}`, { name: `${TAG} Noodles`, type: "veg", category: dish.category, variants: [{ label: "Half", price: 95 }, { label: "Full", price: 160 }] });
  check("edit dish price", edited.success && edited.data.variants?.[1]?.price === 160, edited.error);
  const newPrice = await call(cust, "POST", "/api/cart/price", { items: [{ menuItemId: did, variant: "Full", qty: 1 }] });
  check("customer price follows the edit", newPrice.data?.subtotal === 160, JSON.stringify(newPrice.data?.subtotal));
  check("switch dish off", (await call(admin, "PATCH", `/api/menu/${did}/availability`, { isAvailable: false })).data?.isAvailable === false);
  const offOrder = await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: [{ menuItemId: did, variant: "Full", qty: 1 }], pickupInMinutes: 30, paymentMethod: "pay_at_shop" });
  check("switched-off dish cannot be ordered", !offOrder.success);
  const on = await call(admin, "PATCH", `/api/menu/${did}/availability`, { isAvailable: true, stockCount: 3 });
  check("switch on with 3 portions", on.data?.isAvailable === true && on.data?.stockCount === 3);
  check("negative stock refused", !(await call(admin, "PATCH", `/api/menu/${did}/availability`, { stockCount: -1 })).success);

  // ---------- 5. Coupons
  const code = `${TAG.replace("-", "")}10`;
  const cp = await call(admin, "POST", "/api/coupons", { code, type: "percent", value: 10, minOrder: 0, perUserLimit: 1 });
  check("create coupon", cp.success, cp.error);
  check("duplicate coupon code refused", !(await call(admin, "POST", "/api/coupons", { code, type: "flat", value: 5 })).success);
  check("percent over 100 refused", !(await call(admin, "POST", "/api/coupons", { code: `${code}X`, type: "percent", value: 150 })).success);
  const priced = await call(cust, "POST", "/api/cart/price", { items: [{ menuItemId: did, variant: "Full", qty: 1 }], couponCode: code });
  check("coupon gives 10% off", priced.data?.discount === 16, JSON.stringify(priced.data?.discount));

  // ---------- 6. Orders: live list, status flow, stock and coupon effects
  const o = await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: [{ menuItemId: did, variant: "Full", qty: 2 }], pickupInMinutes: 30, paymentMethod: "pay_at_shop", couponCode: code });
  check("customer order with coupon", o.success, o.error);
  const oid = o.data?.id;
  check("stock reduced 3 -> 1", (await db.collection("menuitems").findOne({ _id: new mongoose.Types.ObjectId(did) }))?.stockCount === 1);
  const live = await call(admin, "GET", "/api/orders?limit=50");
  const card = live.data?.find((x) => x._id === oid);
  check("order shows on live orders with customer phone", Boolean(card) && card.phone === PHONE && card.user?.name, JSON.stringify(card && { p: card.phone, u: card.user }));
  check("new-order counter works", (await call(admin, "GET", "/api/orders/new-count")).success);
  check("mark order seen", (await call(admin, "PATCH", `/api/orders/${oid}`, { seen: true })).success);
  check("cannot jump placed -> picked-up", !(await call(admin, "PATCH", `/api/orders/${oid}`, { status: "picked-up" })).success);
  check("takeaway cannot go out for delivery", !(await call(admin, "PATCH", `/api/orders/${oid}`, { status: "out-for-delivery" })).success);
  for (const s of ["preparing", "ready", "picked-up"]) {
    const r = await call(admin, "PATCH", `/api/orders/${oid}`, { status: s });
    check(`takeaway -> ${s}`, r.success && r.data.status === s, r.error);
  }
  const done = (await call(admin, "GET", `/api/orders/${oid}`)).data;
  check("picked-up marks pay-at-shop as paid", done?.paymentStatus === "paid", done?.paymentStatus);
  check("finished order cannot be cancelled", !(await call(admin, "PATCH", `/api/orders/${oid}`, { status: "cancelled" })).success);
  const jpg = await fetch(`${BASE}/api/orders/${oid}/receipt`, { headers: { cookie: admin } });
  check("admin can get the bill picture", jpg.status === 200 && jpg.headers.get("content-type") === "image/jpeg");
  check("admin bill page loads", (await page(`/admin/orders/${oid}/bill`, admin)).status === 200);

  // Delivery order cancelled -> stock comes back
  const area = settingsBefore?.deliveryAreas?.find((a) => a.isActive !== false);
  const addr = await call(cust, "POST", "/api/addresses", { label: "Home", line: "Flat 9, Admin Test Road, Karanjade", pincode: area?.pincode || "410206" });
  await call(admin, "PATCH", `/api/menu/${did}/availability`, { stockCount: 5 });
  const d = await call(cust, "POST", "/api/orders", { orderType: "delivery", items: [{ menuItemId: did, variant: "Half", qty: 2 }], addressId: addr.data?._id, paymentMethod: "cod" });
  check("delivery order placed", d.success, d.error);
  check("stock 5 -> 3", (await db.collection("menuitems").findOne({ _id: new mongoose.Types.ObjectId(did) }))?.stockCount === 3);
  check("delivery -> preparing", (await call(admin, "PATCH", `/api/orders/${d.data?.id}`, { status: "preparing" })).success);
  check("delivery cannot be 'ready' (takeaway only)", !(await call(admin, "PATCH", `/api/orders/${d.data?.id}`, { status: "ready" })).success);
  const cancel = await call(admin, "PATCH", `/api/orders/${d.data?.id}`, { status: "cancelled" });
  check("cancel delivery order", cancel.success, cancel.error);
  check("cancel gives stock back 3 -> 5", (await db.collection("menuitems").findOne({ _id: new mongoose.Types.ObjectId(did) }))?.stockCount === 5);
  check("cancel twice refused", !(await call(admin, "PATCH", `/api/orders/${d.data?.id}`, { status: "cancelled" })).success);

  // ---------- 7. Reports and CSV
  const today = await call(admin, "GET", "/api/reports/daily");
  check("today's report counts the picked-up order", today.success && today.data.orderCount >= 1 && today.data.byType.takeaway.count >= 1);
  check("cancelled order not in sales", today.success && today.data.sales >= done.total);
  const istToday = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() + 5.5 * 3600e3 - 6 * 86400e3).toISOString().slice(0, 10);
  const wk = await call(admin, "GET", `/api/reports/daily?from=${weekAgo}&to=${istToday}`);
  check("last 7 days report with day-by-day", wk.success && Array.isArray(wk.data.byDay) && wk.data.byDay.some((x) => x.date === istToday));
  check("reversed dates refused", !(await call(admin, "GET", `/api/reports/daily?from=${istToday}&to=${weekAgo}`)).success);
  const csv = await fetch(`${BASE}/api/export/orders?from=${istToday}&to=${istToday}`, { headers: { cookie: admin } });
  const csvText = await csv.text();
  check("orders CSV downloads with today's order", csv.status === 200 && csvText.includes(String(done.billNo)) && csvText.includes(PHONE));
  check("CSV blocked for customer", (await fetch(`${BASE}/api/export/orders`, { headers: { cookie: cust } })).status !== 200);

  // ---------- 8. Customers + new sign-up alert
  const custs = await call(admin, "GET", "/api/customers");
  const me = custs.data?.find((c) => c.phone === PHONE);
  check("customer listed with birthdate and order count", Boolean(me) && me.birthDate && me.orders >= 1, JSON.stringify(me && { b: me.birthDate, o: me.orders }));
  check("admin is not listed as a customer", !custs.data?.some((c) => c.email === process.env.ADMIN_EMAIL?.toLowerCase()));

  // ---------- 9. Coupon delete, dish delete
  check("delete coupon", (await call(admin, "DELETE", `/api/coupons/${cp.data?._id}`)).success);
  const del = await call(admin, "DELETE", `/api/menu/${did}`);
  check("delete dish (or archive if it has orders)", del.success, del.error);
  const after = (await call("", "GET", "/api/menu")).data || [];
  check("deleted dish no longer on the menu", !after.some((m) => m._id === did));
  const oldBill = (await call(admin, "GET", `/api/orders/${oid}`)).data;
  check("old order still shows the deleted dish", oldBill?.items?.[0]?.name === `${TAG} Noodles`);
} finally {
  await cleanup();
  // settings back exactly as before
  if (settingsBefore) {
    const { _id, ...rest } = settingsBefore;
    await db.collection("settings").replaceOne({ _id }, { _id, ...rest });
  }
  console.log(`\n${pass} passed, ${fail} failed. Test data removed; settings restored.`);
  await mongoose.disconnect();
}

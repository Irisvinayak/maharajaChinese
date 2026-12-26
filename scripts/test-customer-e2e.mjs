// End-to-end customer journey on a running server (:3059, started with EMAIL_VERIFICATION=false).
//   node --env-file=.env scripts/test-customer-e2e.mjs
// Creates one test customer, places orders, checks pages/APIs, then removes everything it made and restores stock.
import mongoose from "mongoose";

const BASE = "http://localhost:3059";
const PHONE = "6000000888";
const EMAIL = "e2e.customer.maharaja@example.com";
const PASS = "Maharaja@123";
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
  const r = await fetch(BASE + path, { method, headers: { "content-type": "application/json", cookie, "x-vercel-forwarded-for": "10.7.7.7" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return r.json().catch(() => ({ success: false, error: `HTTP ${r.status}` }));
};
const page = async (path, cookie = "") => {
  const r = await fetch(BASE + path, { redirect: "manual", headers: { cookie } });
  return { status: r.status, location: r.headers.get("location") || "", html: r.status === 200 ? await r.text() : "" };
};

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const restoreStock = [];
async function cleanup() {
  const u = await db.collection("users").findOne({ phone: PHONE });
  if (u) {
    const orders = await db.collection("orders").find({ user: u._id }).toArray();
    for (const o of orders) await db.collection("couponuses").deleteMany({ order: o._id }).catch(() => {});
    await db.collection("orders").deleteMany({ user: u._id });
    await db.collection("addresses").deleteMany({ user: u._id });
    await db.collection("notifications").deleteMany({ order: { $in: orders.map((o) => o._id) } });
  }
  await db.collection("users").deleteMany({ phone: PHONE });
  for (const r of restoreStock.splice(0)) await db.collection("menuitems").updateOne({ _id: r._id }, { $set: { stockCount: r.stockCount ?? null, isAvailable: r.isAvailable } });
}

try {
  await cleanup();

  // ---------- 1. Public pages
  for (const p of ["/", "/menu", "/menu?category=Noodles", "/menu?type=veg", "/cart", "/login", "/register", "/forgot-password"]) {
    const r = await page(p);
    check(`page ${p} loads`, r.status === 200 && !/Application error|Internal Server Error/i.test(r.html), `status ${r.status}`);
  }
  for (const p of ["/checkout", "/orders", "/profile"]) {
    const r = await page(p);
    check(`page ${p} needs login`, r.status >= 300 && r.status < 400 && /login/.test(r.location), `${r.status} ${r.location}`);
  }
  const settings = await call("", "GET", "/api/settings");
  check("public settings", settings.success && typeof settings.data.shopOpen === "boolean");
  const menu = await call("", "GET", "/api/menu");
  check("menu API lists dishes", menu.success && menu.data.length > 10, menu.error);
  check("menu API hides internal fields", menu.success && !("__v" in menu.data[0] && "costPrice" in menu.data[0]));

  // ---------- 2. Sign up + login
  const taken = await call("", "POST", "/api/auth/check-signup", { phone: "9999999999".replace(/9{10}/, (await db.collection("users").findOne({ phone: { $exists: true, $ne: null } }))?.phone || "9999999999"), email: "" });
  check("sign-up step 1 spots a registered phone", !taken.success && /already registered/i.test(taken.error), taken.error);
  const free = await call("", "POST", "/api/auth/check-signup", { phone: PHONE, email: EMAIL });
  check("sign-up step 1 allows a new phone/email", free.success, free.error);
  const reg = await call("", "POST", "/api/auth/register", { name: "E2E Customer", phone: PHONE, email: EMAIL, birthDate: "1992-03-10", password: PASS, confirmPassword: PASS });
  check("register", reg.success, reg.error);
  const again = await call("", "POST", "/api/auth/register", { name: "E2E Customer", phone: PHONE, email: "other.e2e@example.com", birthDate: "1992-03-10", password: PASS, confirmPassword: PASS });
  check("same phone cannot register twice", !again.success && /already exists/i.test(again.error), again.error);
  const bad = await login(PHONE, "Wrong@1234");
  check("wrong password refused", !bad.includes("session-token"));
  const cust = await login(PHONE, PASS);
  check("login with phone", cust.includes("session-token"));
  check("login with email", (await login(EMAIL, PASS)).includes("session-token"));
  for (const p of ["/checkout", "/orders", "/profile"]) {
    const r = await page(p, cust);
    check(`page ${p} opens when logged in`, r.status === 200, `status ${r.status}`);
  }
  const adminPage = await page("/admin", cust);
  check("customer cannot open admin", adminPage.status !== 200, `status ${adminPage.status}`);
  check("customer cannot use admin API", !(await call(cust, "GET", "/api/customers")).success);

  // ---------- 3. Address
  const area = (await db.collection("settings").findOne({}))?.deliveryAreas?.find((a) => a.isActive !== false);
  check("a delivery pincode is set up", Boolean(area), "no active delivery area in Settings");
  const badPin = await call(cust, "POST", "/api/addresses", { label: "Home", line: "Flat 1, Test Building, Karanjade", pincode: "123" });
  check("bad pincode refused", !badPin.success);
  const addr = await call(cust, "POST", "/api/addresses", { label: "Home", line: "Flat 1, Test Building, Karanjade", landmark: "Near park", pincode: area?.pincode || "410206", isDefault: true });
  check("add address", addr.success, addr.error);
  const addrId = addr.data?._id;
  const list = await call(cust, "GET", "/api/addresses");
  check("list my addresses", list.success && list.data.some((a) => a._id === addrId));
  const dc = await call("", "GET", `/api/delivery-check?pincode=${area?.pincode}`);
  check("delivery check for my pincode", dc.success && dc.data && dc.data.ok !== false, JSON.stringify(dc));

  // ---------- 4. Cart pricing (server decides)
  const dishes = menu.data.filter((m) => m.isAvailable && m.stockCount == null);
  const cheap = [...dishes].sort((a, b) => a.variants[0].price - b.variants[0].price)[0];
  const small = [{ menuItemId: cheap._id, variant: cheap.variants[0].label, qty: 1 }];
  const smallPrice = await call(cust, "POST", "/api/cart/price", { items: small, orderType: "delivery" });
  const fee = smallPrice.data?.deliveryFee;
  const sub = smallPrice.data?.subtotal;
  check("cart price works", smallPrice.success, smallPrice.error);
  check(`delivery fee follows the ₹${settings.data.freeDeliveryMin} rule`, sub < settings.data.freeDeliveryMin ? fee === settings.data.deliveryFee : fee === 0, `subtotal ${sub} fee ${fee}`);
  const tk = await call(cust, "POST", "/api/cart/price", { items: small, orderType: "takeaway" });
  check("takeaway has no delivery fee", tk.success && tk.data.deliveryFee === 0);
  const qtyBig = Math.ceil(settings.data.freeDeliveryMin / cheap.variants[0].price) + 1;
  const big = [{ menuItemId: cheap._id, variant: cheap.variants[0].label, qty: Math.min(qtyBig, 20) }];
  const bigPrice = await call(cust, "POST", "/api/cart/price", { items: big, orderType: "delivery" });
  check("free delivery above the minimum", bigPrice.success && (bigPrice.data.subtotal < settings.data.freeDeliveryMin || bigPrice.data.deliveryFee === 0), JSON.stringify(bigPrice.data && { s: bigPrice.data.subtotal, f: bigPrice.data.deliveryFee }));
  const fake = await call(cust, "POST", "/api/cart/price", { items: [{ menuItemId: cheap._id, variant: "Jumbo", qty: 1 }] });
  check("unknown size is flagged", fake.success ? fake.data.issues?.length > 0 : true);
  const badCoupon = await call(cust, "POST", "/api/cart/price", { items: small, couponCode: "NOPE-XYZ" });
  check("unknown coupon does not give a discount", badCoupon.success && !badCoupon.data.discount);

  // ---------- 5. Place a delivery order (COD), phone taken from the account
  const o1 = await call(cust, "POST", "/api/orders", { orderType: "delivery", items: big, addressId: addrId, phone: "", paymentMethod: "cod", note: "less spicy", total: 1 });
  check("place delivery order (cash on delivery)", o1.success, o1.error);
  const o1full = (await call(cust, "GET", `/api/orders/${o1.data?.id}`)).data;
  check("order total is computed by the server (client total ignored)", o1full && o1full.total === bigPrice.data.total, `${o1full?.total} vs ${bigPrice.data?.total}`);
  check("order uses the account phone", o1full?.phone === PHONE, o1full?.phone);
  check("order has the address snapshot", o1full?.addressSnapshot?.pincode === area?.pincode);
  check("bill number is today's sequence (small number)", o1full?.billNo >= 1 && o1full.billNo < 1000, o1full?.billNo);
  // ---------- 6. Takeaway, other phone
  const o2 = await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: small, pickupInMinutes: 30, phone: "9123456780", paymentMethod: "pay_at_shop" });
  check("place takeaway order (pay at shop)", o2.success, o2.error);
  const o2full = (await call(cust, "GET", `/api/orders/${o2.data?.id}`)).data;
  check("takeaway: no delivery fee, other phone kept", o2full?.deliveryFee === 0 && o2full?.phone === "9123456780");
  check("takeaway with cash on delivery refused", !(await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: small, pickupInMinutes: 30, paymentMethod: "cod" })).success);
  check("delivery without address refused", !(await call(cust, "POST", "/api/orders", { orderType: "delivery", items: small, paymentMethod: "cod" })).success);
  check("empty cart refused", !(await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: [], pickupInMinutes: 30, paymentMethod: "pay_at_shop" })).success);
  check("bad phone refused", !(await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: small, pickupInMinutes: 30, paymentMethod: "pay_at_shop", phone: "12345" })).success);

  // ---------- 7. Sold-out dish
  const so = dishes[1];
  restoreStock.push(await db.collection("menuitems").findOne({ _id: new mongoose.Types.ObjectId(so._id) }));
  await db.collection("menuitems").updateOne({ _id: new mongoose.Types.ObjectId(so._id) }, { $set: { stockCount: 0 } });
  const soOrder = await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: [{ menuItemId: so._id, variant: so.variants[0].label, qty: 1 }], pickupInMinutes: 30, paymentMethod: "pay_at_shop" });
  check("sold-out dish cannot be ordered", !soOrder.success, soOrder.error);
  await db.collection("menuitems").updateOne({ _id: new mongoose.Types.ObjectId(so._id) }, { $set: { stockCount: 2 } });
  const tooMany = await call(cust, "POST", "/api/orders", { orderType: "takeaway", items: [{ menuItemId: so._id, variant: so.variants[0].label, qty: 3 }], pickupInMinutes: 30, paymentMethod: "pay_at_shop" });
  check("cannot order more than stock left", !tooMany.success, tooMany.error);

  // ---------- 8. My orders, tracking, bill
  const mine = await call(cust, "GET", "/api/orders");
  check("my orders lists both orders", mine.success && [o1.data?.id, o2.data?.id].every((id) => mine.data.some((o) => o._id === id)));
  check("unknown status filter refused", !(await call(cust, "GET", "/api/orders?status=hacked")).success);
  for (const p of [`/orders/${o1.data?.id}`, `/orders/${o1.data?.id}/bill`, "/orders"]) {
    const r = await page(p, cust);
    check(`page ${p.replace(o1.data?.id, ":id")} loads`, r.status === 200, `status ${r.status}`);
  }
  const jpg = await fetch(`${BASE}/api/orders/${o1.data?.id}/receipt`, { headers: { cookie: cust } });
  const jpgBytes = Buffer.from(await jpg.arrayBuffer());
  check("bill picture (JPG) downloads", jpg.status === 200 && jpg.headers.get("content-type") === "image/jpeg" && jpgBytes[0] === 0xff && jpgBytes[1] === 0xd8);

  // ---------- 9. Privacy: another customer cannot see these
  const otherPhone = "6000000889";
  await db.collection("users").deleteMany({ phone: otherPhone });
  await call("", "POST", "/api/auth/register", { name: "Other Person", phone: otherPhone, email: "other.e2e.maharaja@example.com", birthDate: "1990-01-01", password: PASS, confirmPassword: PASS });
  const other = await login(otherPhone, PASS);
  check("other customer cannot read my order", !(await call(other, "GET", `/api/orders/${o1.data?.id}`)).success);
  check("other customer cannot get my bill picture", (await fetch(`${BASE}/api/orders/${o1.data?.id}/receipt`, { headers: { cookie: other } })).status !== 200);
  check("other customer cannot delete my address", !(await call(other, "DELETE", `/api/addresses/${addrId}`)).success);
  check("other customer cannot order to my address", !(await call(other, "POST", "/api/orders", { orderType: "delivery", items: big, addressId: addrId, paymentMethod: "cod" })).success);
  check("other customer sees none of my orders", !((await call(other, "GET", "/api/orders")).data || []).some((o) => o._id === o1.data?.id));
  await db.collection("users").deleteMany({ phone: otherPhone });

  // ---------- 10. Address delete + logged-out API
  check("delete my address", (await call(cust, "DELETE", `/api/addresses/${addrId}`)).success);
  check("orders API needs login", !(await call("", "GET", "/api/orders")).success);
  check("place order needs login", !(await call("", "POST", "/api/orders", { orderType: "takeaway", items: small, pickupInMinutes: 30, paymentMethod: "pay_at_shop" })).success);
} finally {
  await cleanup();
  console.log(`\n${pass} passed, ${fail} failed. Test customer, orders and addresses removed; stock restored.`);
  await mongoose.disconnect();
}

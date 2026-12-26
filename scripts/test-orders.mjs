// Integration test for the core order flow (COD). Needs a server on :3059 (see docs/PAYMENTS_AND_WHATSAPP_SETUP.md section 3).
// Uses synthetic users/orders/coupon and restores any setting or stock it changes.
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const BASE = "http://localhost:3059";
const E1 = "ordertest1-cleanup@example.com", E2 = "ordertest2-cleanup@example.com", P1 = "9000000011", P2 = "9000000012";
let pass = 0, failN = 0;
const check = (label, cond, extra = "") => { (cond ? pass++ : failN++); console.log(cond ? "PASS" : "FAIL", label, cond ? "" : extra); };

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
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = {}; }
  return { status: r.status, ...j };
};

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const oid = (s) => new mongoose.Types.ObjectId(s);
let origSetting = null, stockDish = null, origStock = null;
const cleanup = async () => {
  for (const e of [E1, E2]) {
    const u = await db.collection("users").findOne({ email: e });
    if (u) { await db.collection("orders").deleteMany({ user: u._id }); await db.collection("addresses").deleteMany({ user: u._id }); }
    await db.collection("users").deleteMany({ email: e });
  }
  await db.collection("coupons").deleteMany({ code: "TESTC10" });
  await db.collection("notifications").deleteMany({ to: { $in: ["919000000011", "919000000012", "919999999999"] } });
  if (origSetting) await db.collection("settings").updateOne({ _id: origSetting._id }, { $set: { shopOpen: origSetting.shopOpen, deliveryAreas: origSetting.deliveryAreas, deliveryFee: origSetting.deliveryFee, freeDeliveryMin: origSetting.freeDeliveryMin } });
  if (stockDish) await db.collection("menuitems").updateOne({ _id: stockDish }, { $set: { stockCount: origStock } });
};

try {
  await cleanup();
  const mk = async (email, phone) => (await db.collection("users").insertOne({ name: "Order Test", email, phone, role: "user", emailVerified: true, passwordHash: await bcrypt.hash("testpass1", 10), createdAt: new Date() })).insertedId;
  const u1 = await mk(E1, P1), u2 = await mk(E2, P2);
  const addrDoc = (user, pincode) => ({ user, label: "Home", line: "Test address line 1", landmark: "", pincode, isDefault: true, createdAt: new Date(), updatedAt: new Date() });
  await db.collection("addresses").insertOne(addrDoc(u1, "410206"));
  const bad = (await db.collection("addresses").insertOne({ ...addrDoc(u1, "999999"), isDefault: false })).insertedId.toString();
  const a1 = (await db.collection("addresses").findOne({ user: u1, pincode: "410206" }))._id.toString();
  const c1 = await login(P1, "testpass1"), c2 = await login(P2, "testpass1");
  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  check("logins", [c1, c2, admin].every((c) => c.includes("session-token")));

  const menu = (await call("", "GET", "/api/menu")).data;
  const cheap = menu.find((m) => m.isAvailable && m.stockCount == null && m.variants.length === 2); // Half/Full
  const rich = menu.find((m) => m.isAvailable && m.stockCount == null && m.variants[0].price >= 250);
  const setting = await db.collection("settings").findOne({});
  origSetting = { _id: setting._id, shopOpen: setting.shopOpen, deliveryAreas: setting.deliveryAreas, deliveryFee: setting.deliveryFee ?? 30, freeDeliveryMin: setting.freeDeliveryMin ?? 250 };
  const free = setting.freeDeliveryMin ?? 250, fee = setting.deliveryFee ?? 30;
  const line = (item, v, qty = 1) => ({ menuItemId: item._id, variant: item.variants[v].label, qty });
  const order = (extra = {}) => ({ items: [line(cheap, 0)], addressId: a1, phone: P1, note: "less spicy", paymentMethod: "cod", couponCode: "", ...extra });

  // --- pricing
  const half = cheap.variants[0].price;
  const o1 = await call(c1, "POST", "/api/orders", order());
  check("COD order created", o1.success, o1.error);
  const d1 = await db.collection("orders").findOne({ _id: oid(o1.data.id) });
  const expFee = half >= free ? 0 : fee;
  check(`total = price + delivery fee (${half} + ${expFee})`, d1.subtotal === half && d1.deliveryFee === expFee && d1.total === half + expFee, JSON.stringify([d1.subtotal, d1.deliveryFee, d1.total]));
  check("order has bill number, status placed, snapshot address", d1.billNo > 0 && d1.status === "placed" && d1.addressSnapshot.pincode === "410206" && d1.note === "less spicy");
  check("item saved with name/type/variant (the earlier Mongoose bug)", d1.items[0].name === cheap.name && d1.items[0].type === cheap.type && d1.items[0].variant === cheap.variants[0].label);
  const big = await call(c1, "POST", "/api/orders", order({ items: [line(rich, 0)] }));
  const dBig = await db.collection("orders").findOne({ _id: oid(big.data.id) });
  check(`₹${free}+ subtotal gets FREE delivery`, dBig.deliveryFee === 0 && dBig.total === rich.variants[0].price, JSON.stringify([dBig.subtotal, dBig.deliveryFee]));
  // tampering: client-supplied prices/totals are ignored
  const tamper = await call(c1, "POST", "/api/orders", { ...order(), total: 1, subtotal: 1, items: [{ ...line(cheap, 0), unitPrice: 1, price: 1 }] });
  const dT = await db.collection("orders").findOne({ _id: oid(tamper.data.id) });
  check("client-sent prices/totals are ignored", dT.total === half + expFee && dT.items[0].unitPrice === half, JSON.stringify([dT.total, dT.items[0].unitPrice]));

  // --- add-ons were removed from the app
  check("add-ons API is gone (404)", (await fetch(`${BASE}/api/addons`)).status === 404);
  const anyAddon = await db.collection("addons").findOne({});
  const sneak = await call(c1, "POST", "/api/orders", order({ items: [{ ...line(cheap, 0), addonIds: [anyAddon?._id?.toString() || "000000000000000000000000"] }] }));
  const dS = sneak.success ? await db.collection("orders").findOne({ _id: oid(sneak.data.id) }) : null;
  check("an add-on sent by the browser is ignored (no extra charge)", dS && dS.items[0].addons.length === 0 && dS.subtotal === half, JSON.stringify(dS?.items?.[0]?.addons));

  // --- delivery area + closed shop
  check("non-deliverable pincode blocked by API", !(await call(c1, "POST", "/api/orders", order({ addressId: bad }))).success);
  check("cannot use another customer's address", !(await call(c2, "POST", "/api/orders", order({ phone: P2 }))).success);
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { shopOpen: false } });
  check("shop closed blocks checkout", !(await call(c1, "POST", "/api/orders", order())).success);
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { shopOpen: true } });
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { "deliveryAreas.0.isActive": false } });
  const first = setting.deliveryAreas[0].pincode;
  await db.collection("addresses").updateOne({ _id: oid(a1) }, { $set: { pincode: first } });
  check("disabling a pincode takes effect immediately", !(await call(c1, "POST", "/api/orders", order())).success);
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { deliveryAreas: setting.deliveryAreas } });
  check("re-enabling it works again", (await call(c1, "POST", "/api/orders", order())).success);
  await db.collection("addresses").updateOne({ _id: oid(a1) }, { $set: { pincode: "410206" } });

  // --- stock
  stockDish = oid(cheap._id); origStock = cheap.stockCount ?? null;
  await db.collection("menuitems").updateOne({ _id: stockDish }, { $set: { stockCount: 2 } });
  const s1 = await call(c1, "POST", "/api/orders", order({ items: [line(cheap, 0, 2)] }));
  check("order of stock-tracked dish succeeds", s1.success, s1.error);
  check("stock reduced to 0", (await db.collection("menuitems").findOne({ _id: stockDish })).stockCount === 0);
  check("sold-out dish cannot be ordered", !(await call(c1, "POST", "/api/orders", order())).success);
  check("cart price preview reports it sold out", (await call("", "POST", "/api/cart/price", { items: [line(cheap, 0)] })).data.issues.length === 1);

  // --- admin status flow + access control
  const sid = s1.data.id;
  check("customer cannot change status (403)", (await call(c1, "PATCH", `/api/orders/${sid}`, { status: "delivered" })).status === 403);
  check("skipping a step is rejected", !(await call(admin, "PATCH", `/api/orders/${sid}`, { status: "delivered" })).success);
  check("placed -> preparing", (await call(admin, "PATCH", `/api/orders/${o1.data.id}`, { status: "preparing" })).success);
  check("preparing -> out-for-delivery", (await call(admin, "PATCH", `/api/orders/${o1.data.id}`, { status: "out-for-delivery" })).success);
  const dv = await call(admin, "PATCH", `/api/orders/${o1.data.id}`, { status: "delivered" });
  check("out-for-delivery -> delivered marks COD paid", dv.success && dv.data.paymentStatus === "paid", JSON.stringify(dv.data?.paymentStatus));
  check("delivered order cannot be cancelled", !(await call(admin, "PATCH", `/api/orders/${o1.data.id}`, { status: "cancelled" })).success);
  const trk = await call(c1, "GET", `/api/orders/${o1.data.id}`);
  check("customer tracking shows new status", trk.success && trk.data.status === "delivered");
  check("another customer cannot read the order (404)", (await call(c2, "GET", `/api/orders/${o1.data.id}`)).status === 404);
  check("admin can read any order", (await call(admin, "GET", `/api/orders/${o1.data.id}`)).success);
  check("customer's list shows only own orders", (await call(c2, "GET", "/api/orders")).data.length === 0);
  check("today's orders endpoint works", (await call(c1, "GET", "/api/orders/today")).data.length >= 4);

  // --- cancel restores stock
  const cn = await call(admin, "PATCH", `/api/orders/${sid}`, { status: "cancelled" });
  check("admin cancel works", cn.success && cn.data.status === "cancelled");
  check("cancel restored stock (0 -> 2)", (await db.collection("menuitems").findOne({ _id: stockDish })).stockCount === 2);
  check("second cancel is rejected (no double restock)", !(await call(admin, "PATCH", `/api/orders/${sid}`, { status: "cancelled" })).success && (await db.collection("menuitems").findOne({ _id: stockDish })).stockCount === 2);

  // --- coupons
  await db.collection("coupons").insertOne({ code: "TESTC10", description: "t", type: "percent", value: 10, minOrder: 0, maxDiscount: 5, usageLimit: 1, perUserLimit: 1, firstOrderOnly: false, isActive: true, usedCount: 0, createdAt: new Date(), updatedAt: new Date() });
  const cp = await call(c1, "POST", "/api/orders", order({ items: [line(rich, 0)], couponCode: "testc10" }));
  const dC = await db.collection("orders").findOne({ _id: oid(cp.data.id) });
  check("percent coupon respects maxDiscount (₹5)", cp.success && dC.discount === 5 && dC.total === rich.variants[0].price - 5, JSON.stringify([dC.discount, dC.total]));
  check("coupon does not remove free delivery", dC.deliveryFee === 0);
  check("coupon usedCount went up", (await db.collection("coupons").findOne({ code: "TESTC10" })).usedCount === 1);
  check("same user cannot reuse (per-user limit)", !(await call(c1, "POST", "/api/orders", order({ couponCode: "TESTC10" }))).success);
  check("other user blocked by total usage limit", !(await call(c2, "POST", "/api/orders", { ...order({ couponCode: "TESTC10", phone: P2 }), addressId: (await call(c2, "GET", "/api/addresses")).data?.[0]?._id || "x" })).success);
  await call(admin, "PATCH", `/api/orders/${cp.data.id}`, { status: "cancelled" });
  check("cancel gave the coupon use back", (await db.collection("coupons").findOne({ code: "TESTC10" })).usedCount === 0);
  await db.collection("coupons").updateOne({ code: "TESTC10" }, { $set: { isActive: false } });
  check("inactive coupon rejected", !(await call(c1, "POST", "/api/coupons/validate", { items: [line(cheap, 0)], code: "TESTC10" })).success);
  await db.collection("coupons").updateOne({ code: "TESTC10" }, { $set: { isActive: true, expiresAt: new Date(Date.now() - 1000) } });
  check("expired coupon rejected", !(await call(c1, "POST", "/api/coupons/validate", { items: [line(cheap, 0)], code: "TESTC10" })).success);
  await db.collection("coupons").updateOne({ code: "TESTC10" }, { $set: { expiresAt: null, minOrder: 100000 } });
  check("below-minimum coupon rejected", !(await call(c1, "POST", "/api/coupons/validate", { items: [line(cheap, 0)], code: "TESTC10" })).success);

  // --- takeaway (customer collects the order from the shop)
  await db.collection("menuitems").updateOne({ _id: stockDish }, { $set: { stockCount: origStock } }); // undo the stock test above
  const tkBody = (extra = {}) => ({ orderType: "takeaway", items: [line(cheap, 0)], phone: P1, note: "", paymentMethod: "pay_at_shop", couponCode: "", pickupInMinutes: 30, ...extra });
  const tk = await call(c1, "POST", "/api/orders", tkBody());
  check("takeaway order needs no address", tk.success, tk.error);
  const dTk = await db.collection("orders").findOne({ _id: oid(tk.data.id) });
  check("takeaway saved: type, pickup time, no address, no delivery fee", dTk.orderType === "takeaway" && dTk.pickupInMinutes === 30 && dTk.pickupAt && !dTk.addressSnapshot?.line && dTk.deliveryFee === 0 && dTk.total === half, JSON.stringify([dTk.orderType, dTk.deliveryFee, dTk.total]));
  // Turn a delivery fee on to prove takeaway never pays it while delivery does
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { deliveryFee: 40, freeDeliveryMin: 100000 } });
  const tkFee = await call(c1, "POST", "/api/orders", tkBody({ pickupInMinutes: 0 }));
  const dTkFee = await db.collection("orders").findOne({ _id: oid(tkFee.data.id) });
  const dlFee = await call(c1, "POST", "/api/orders", order());
  if (!dlFee.success) throw new Error("delivery order failed: " + dlFee.error);
  const dDlFee = await db.collection("orders").findOne({ _id: oid(dlFee.data.id) });
  check("with a ₹40 fee set: takeaway pays 0, delivery pays 40", dTkFee.deliveryFee === 0 && dTkFee.total === half && dDlFee.deliveryFee === 40 && dDlFee.total === half + 40, JSON.stringify([dTkFee.deliveryFee, dDlFee.deliveryFee]));
  const pv = async (orderType) => (await call("", "POST", "/api/cart/price", { items: [line(cheap, 0)], orderType })).data;
  const pvT = await pv("takeaway"), pvD = await pv("delivery");
  check("cart preview: takeaway fee 0, delivery fee 40", pvT.deliveryFee === 0 && pvT.orderType === "takeaway" && pvD.deliveryFee === 40 && pvD.deliveryFeeSetting === 40);
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { deliveryFee: 0 } });
  check("with fee set to ₹0 delivery is free", (await pv("delivery")).deliveryFee === 0 && (await pv("delivery")).deliveryFeeSetting === 0);
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { deliveryFee: origSetting.deliveryFee, freeDeliveryMin: origSetting.freeDeliveryMin } });
  check("cash on delivery not allowed for takeaway", !(await call(c1, "POST", "/api/orders", tkBody({ paymentMethod: "cod" }))).success);
  check("pay at shop not allowed for delivery", !(await call(c1, "POST", "/api/orders", order({ paymentMethod: "pay_at_shop" }))).success);
  check("only 0/30/45/60 pickup times", !(await call(c1, "POST", "/api/orders", tkBody({ pickupInMinutes: 20 }))).success);
  check("delivery still needs an address", !(await call(c1, "POST", "/api/orders", order({ addressId: "" }))).success);
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { shopOpen: false } });
  check("shop closed blocks takeaway too", !(await call(c1, "POST", "/api/orders", tkBody())).success);
  await db.collection("settings").updateOne({ _id: setting._id }, { $set: { shopOpen: true } });
  const tid = tk.data.id;
  check("takeaway cannot go 'out for delivery'", !(await call(admin, "PATCH", `/api/orders/${tid}`, { status: "out-for-delivery" })).success);
  check("takeaway placed -> preparing", (await call(admin, "PATCH", `/api/orders/${tid}`, { status: "preparing" })).success);
  check("takeaway preparing -> ready for pickup", (await call(admin, "PATCH", `/api/orders/${tid}`, { status: "ready" })).data?.status === "ready");
  check("customer tracking shows 'ready'", (await call(c1, "GET", `/api/orders/${tid}`)).data?.status === "ready");
  check("takeaway cannot be 'delivered'", !(await call(admin, "PATCH", `/api/orders/${tid}`, { status: "delivered" })).success);
  const pu = await call(admin, "PATCH", `/api/orders/${tid}`, { status: "picked-up" });
  check("ready -> picked up marks pay-at-shop as paid", pu.success && pu.data.paymentStatus === "paid", JSON.stringify(pu.data?.paymentStatus));
  check("delivery order cannot be 'ready'", !(await call(admin, "PATCH", `/api/orders/${dlFee.data.id}`, { status: "ready" })).success);
  const repT = (await call(admin, "GET", "/api/reports/daily")).data;
  check("daily report splits delivery and takeaway", repT.byType?.takeaway?.count >= 2 && repT.byType?.delivery?.count >= 1, JSON.stringify(repT.byType));
  const csvT = await (await fetch(`${BASE}/api/export/orders`, { headers: { cookie: admin } })).text();
  check("CSV has a Type column with Takeaway", csvT.includes("Bill No,Date,Type,") && csvT.includes("Takeaway") && csvT.includes("Pickup in 30 min"));

  // --- reorder
  const ro = await call(c1, "POST", `/api/orders/${o1.data.id}/reorder`);
  check("reorder returns the items at current prices", ro.success && ro.data.items.length === 1 && ro.data.items[0].menuItemId === cheap._id, JSON.stringify(ro));
  check("cannot reorder someone else's order", (await call(c2, "POST", `/api/orders/${o1.data.id}/reorder`)).status === 404);
} finally {
  await cleanup();
  console.log(`\n${pass} passed, ${failN} failed. Test data cleaned up; settings and stock restored.`);
  await mongoose.disconnect();
}

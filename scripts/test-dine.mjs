// Integration test for Dine-in Billing. Needs a server on :3059 (see docs/PAYMENTS_AND_WHATSAPP_SETUP.md section 3).
// Test bills are named "TEST-DINE ..." and removed at the end; dish availability/stock it changes is restored.
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const BASE = "http://localhost:3059";
const CUST = { email: "dinetest-cleanup@example.com", phone: "9000000071" };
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
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t.slice(0, 200) }; }
  return { status: r.status, ...j };
};

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const restore = [];
const cleanup = async () => {
  await db.collection("dinebills").deleteMany({ name: /^TEST-DINE/ });
  await db.collection("users").deleteMany({ email: CUST.email });
  for (const r of restore.splice(0)) await db.collection("menuitems").updateOne({ _id: r._id }, { $set: { isAvailable: r.isAvailable, stockCount: r.stockCount ?? null } });
};

try {
  await cleanup();
  await db.collection("users").insertOne({ name: "Dine Test", email: CUST.email, phone: CUST.phone, role: "user", passwordHash: await bcrypt.hash("testpass1", 10), createdAt: new Date() });
  const cust = await login(CUST.phone, "testpass1");
  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  check("logins", cust.includes("session-token") && admin.includes("session-token"));

  const menu = (await call("", "GET", "/api/menu")).data.filter((m) => m.isAvailable && m.stockCount == null);
  const A = menu.find((m) => m.variants.length === 2); // Half / Full
  const B = menu.find((m) => m.variants.length === 1 && m._id !== A._id);
  const C = menu.find((m) => m._id !== A._id && m._id !== B._id);
  for (const d of [A, B, C]) restore.push(await db.collection("menuitems").findOne({ _id: new mongoose.Types.ObjectId(d._id) }));

  // --- access
  check("customer cannot open dine-in billing (403)", (await call(cust, "GET", "/api/dine")).status === 403);
  check("logged-out cannot (401)", (await call("", "POST", "/api/dine", { name: "TEST-DINE X" })).status === 401);

  // --- create
  const b1 = await call(admin, "POST", "/api/dine", { name: "TEST-DINE Table 1", customerName: "Ravi", phone: "9000000072" });
  check("open a bill with a bill number", b1.success && b1.data.billNo > 0 && b1.data.status === "open", b1.error);
  const id = b1.data._id;
  check("same open name refused (409)", (await call(admin, "POST", "/api/dine", { name: "test-dine table 1" })).status === 409);
  check("bad phone refused", !(await call(admin, "POST", "/api/dine", { name: "TEST-DINE Bad", phone: "123" })).success);
  check("empty name refused", !(await call(admin, "POST", "/api/dine", { name: "" })).success);

  // --- add dishes one by one (prices from the menu)
  const setQ = (dish, variant, qty, billId = id) => call(admin, "POST", `/api/dine/${billId}/items`, { menuItemId: dish._id, variant, qty });
  const half = A.variants[0], full = A.variants[1];
  let r = await setQ(A, half.label, 1);
  check("add 1 x Half: price comes from the menu", r.success && r.data.items[0].unitPrice === half.price && r.data.total === half.price, r.error);
  r = await setQ(A, half.label, 3);
  check("raise to 3", r.data.items[0].qty === 3 && r.data.subtotal === half.price * 3);
  r = await setQ(A, full.label, 1);
  check("same dish, other size = separate line", r.data.items.length === 2);
  r = await setQ(B, B.variants[0].label, 2);
  const expected = half.price * 3 + full.price + B.variants[0].price * 2;
  check("three lines, total adds up", r.data.items.length === 3 && r.data.subtotal === expected && r.data.total === expected, JSON.stringify([r.data.subtotal, expected]));
  r = await setQ(A, full.label, 0);
  check("quantity 0 removes the line", r.data.items.length === 2 && !r.data.items.some((i) => i.variant === full.label && String(i.menuItem) === A._id));
  check("unknown size refused", !(await setQ(A, "Jumbo", 1)).success);
  check("unknown dish refused", !(await call(admin, "POST", `/api/dine/${id}/items`, { menuItemId: "000000000000000000000000", variant: "Half", qty: 1 })).success);
  check("customer cannot add items (403)", (await call(cust, "POST", `/api/dine/${id}/items`, { menuItemId: A._id, variant: half.label, qty: 9 })).status === 403);
  await db.collection("menuitems").updateOne({ _id: new mongoose.Types.ObjectId(C._id) }, { $set: { isAvailable: false } });
  check("sold-out dish cannot be added", /sold out/.test((await setQ(C, C.variants[0].label, 1)).error || ""));
  await db.collection("menuitems").updateOne({ _id: new mongoose.Types.ObjectId(C._id) }, { $set: { isAvailable: true, stockCount: 2 } });

  // --- stock
  r = await setQ(C, C.variants[0].label, 2);
  const stockAfter = async () => (await db.collection("menuitems").findOne({ _id: new mongoose.Types.ObjectId(C._id) })).stockCount;
  check("stock 2 -> 0 when 2 are added", r.success && (await stockAfter()) === 0);
  check("cannot add more than in stock", /Only 0|sold out/.test((await setQ(C, C.variants[0].label, 3)).error || ""));
  await setQ(C, C.variants[0].label, 1);
  check("lowering to 1 gives 1 back (stock 1)", (await stockAfter()) === 1);

  // --- discount
  r = await call(admin, "PATCH", `/api/dine/${id}`, { discountType: "percent", discountValue: 10 });
  const sub = r.data.subtotal;
  check("10% discount", r.success && Math.abs(r.data.discount - Math.round(sub * 0.1 * 100) / 100) < 0.01 && Math.abs(r.data.total - (sub - r.data.discount)) < 0.01);
  check("percent over 100 refused", !(await call(admin, "PATCH", `/api/dine/${id}`, { discountType: "percent", discountValue: 150 })).success);
  r = await call(admin, "PATCH", `/api/dine/${id}`, { discountType: "flat", discountValue: 99999 });
  check("flat discount never above the subtotal (total 0, not negative)", r.data.discount === r.data.subtotal && r.data.total === 0);
  r = await call(admin, "PATCH", `/api/dine/${id}`, { discountType: "none" });
  check("remove discount", r.data.discount === 0 && r.data.total === r.data.subtotal);

  // --- kitchen slips
  const k1 = await call(admin, "POST", `/api/dine/${id}/kot`);
  check("kitchen slip lists all dishes the first time", k1.success && k1.data.items.length === 3 && k1.data.kotIndex === 0, k1.error);
  check("nothing new -> no second slip", !(await call(admin, "POST", `/api/dine/${id}/kot`)).success);
  await setQ(B, B.variants[0].label, 4);
  const k2 = await call(admin, "POST", `/api/dine/${id}/kot`);
  check("second slip only has the 2 new plates", k2.success && k2.data.items.length === 1 && k2.data.items[0].qty === 2);

  // --- several staff at once: 4 different dishes added in parallel are never lost
  const b2 = (await call(admin, "POST", "/api/dine", { name: "TEST-DINE Table 2" })).data;
  const four = menu.filter((m) => ![A._id, B._id, C._id].includes(m._id)).slice(0, 4);
  const par = await Promise.all(four.map((d) => setQ(d, d.variants[0].label, 1, b2._id)));
  const okN = par.filter((x) => x.success).length;
  const b2now = (await call(admin, "GET", `/api/dine/${b2._id}`)).data;
  check("parallel adds: every successful add is on the bill (others asked to retry)", b2now.items.length === okN && par.every((x) => x.success || x.status === 409), `${okN} ok, ${b2now.items.length} lines`);

  // --- checkout
  const empty = (await call(admin, "POST", "/api/dine", { name: "TEST-DINE Empty" })).data;
  check("empty bill cannot be checked out", /at least one dish/.test((await call(admin, "POST", `/api/dine/${empty._id}/checkout`, { paymentMethod: "cash" })).error || ""));
  check("payment method must be cash/upi", !(await call(admin, "POST", `/api/dine/${id}/checkout`, { paymentMethod: "card" })).success);
  const co = await call(admin, "POST", `/api/dine/${id}/checkout`, { paymentMethod: "upi" });
  check("checkout by UPI -> paid", co.success && co.data.status === "paid" && co.data.paymentMethod === "upi" && co.data.paidAt);
  check("paid bill: no more dishes", !(await setQ(A, half.label, 9)).success);
  check("paid bill: details locked", !(await call(admin, "PATCH", `/api/dine/${id}`, { name: "X" })).success);
  check("paid bill: no second checkout", !(await call(admin, "POST", `/api/dine/${id}/checkout`, { paymentMethod: "cash" })).success);
  check("paid bill leaves the open list", !(await call(admin, "GET", "/api/dine")).data.some((b) => b._id === id));
  check("paid bill in today's closed list", (await call(admin, "GET", "/api/dine?closed=1")).data.some((b) => b._id === id));

  // --- reports
  const rep = (await call(admin, "GET", "/api/reports/daily")).data;
  check("daily report counts dine-in sales", rep.byType.dine_in.count >= 1 && rep.byType.dine_in.sales >= co.data.total && rep.sales >= co.data.total);
  check("dine-in dishes appear in top dishes / categories", rep.topDishes.length > 0 && rep.salesByCategory.length > 0);
  const csv = await (await fetch(`${BASE}/api/export/orders`, { headers: { cookie: admin } })).text();
  check("orders CSV includes the dine-in bill", csv.includes("Dine-in") && csv.includes("TEST-DINE Table 1"));

  // --- cancel
  check("cancel needs a reason", !(await call(admin, "POST", `/api/dine/${id}/cancel`, { reason: "" })).success);
  const stockBefore = await stockAfter();
  const cn = await call(admin, "POST", `/api/dine/${id}/cancel`, { reason: "customer complaint" });
  check("cancel a paid bill with a reason", cn.success && cn.data.status === "cancelled" && cn.data.cancelReason === "customer complaint");
  check("cancel gives dish stock back (+1)", (await stockAfter()) === stockBefore + 1);
  check("second cancel refused", !(await call(admin, "POST", `/api/dine/${id}/cancel`, { reason: "again again" })).success);
  const rep2 = (await call(admin, "GET", "/api/reports/daily")).data;
  check("cancelled bill no longer counted in sales", Math.abs(rep2.byType.dine_in.sales - (rep.byType.dine_in.sales - co.data.total)) < 0.01 && rep2.byType.dine_in.count === rep.byType.dine_in.count - 1, JSON.stringify([rep.byType.dine_in, rep2.byType.dine_in]));
} finally {
  await cleanup();
  console.log(`\n${pass} passed, ${failN} failed. Test bills removed; dish settings restored.`);
  await mongoose.disconnect();
}

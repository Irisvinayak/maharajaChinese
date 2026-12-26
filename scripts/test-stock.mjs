// Integration test for Kitchen Stock (raw materials). Needs a server on :3059 (see docs/PAYMENTS_AND_WHATSAPP_SETUP.md section 3).
// Test items are named "TEST-STOCK ..." and removed at the end. The starter list it adds is real data (kept).
import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const BASE = "http://localhost:3059";
const CUST = { email: "stocktest-cleanup@example.com", phone: "9000000051" };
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
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t }; }
  return { status: r.status, ...j };
};

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
const cleanup = async () => {
  const items = await db.collection("ingredients").find({ nameKey: /^test-stock/ }).project({ _id: 1 }).toArray();
  await db.collection("stockmovements").deleteMany({ ingredient: { $in: items.map((i) => i._id) } });
  await db.collection("ingredients").deleteMany({ nameKey: /^test-stock/ });
  await db.collection("users").deleteMany({ email: CUST.email });
};

try {
  await cleanup();
  await db.collection("users").insertOne({ name: "Stock Test", email: CUST.email, phone: CUST.phone, role: "user", passwordHash: await bcrypt.hash("testpass1", 10), createdAt: new Date() });
  const cust = await login(CUST.phone, "testpass1");
  const admin = await login(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD);
  check("logins", cust.includes("session-token") && admin.includes("session-token"));

  // --- access
  check("customer cannot see stock (403)", (await call(cust, "GET", "/api/stock")).status === 403);
  check("logged-out cannot see stock (401)", (await call("", "GET", "/api/stock")).status === 401);
  check("customer cannot add stock items (403)", (await call(cust, "POST", "/api/stock", { name: "TEST-STOCK X", category: "Other", unit: "kg" })).status === 403);

  // --- create
  const c = await call(admin, "POST", "/api/stock", { name: "TEST-STOCK Chicken", category: "Meat & Eggs", unit: "kg", quantity: 10, lowStockLevel: 8, costPerUnit: 180, supplierName: "Test Supplier", supplierPhone: "9000000099" });
  check("add item with opening stock 10", c.success && c.data.quantity === 10, c.error);
  const id = c.data._id;
  const h0 = (await call(admin, "GET", `/api/stock/${id}`)).data.history;
  check("opening stock recorded in history", h0.length === 1 && h0[0].type === "adjustment" && h0[0].delta === 10 && h0[0].note === "Opening stock");
  check("duplicate name (any case) refused (409)", (await call(admin, "POST", "/api/stock", { name: "test-stock chicken", category: "Other", unit: "kg" })).status === 409);
  check("unknown unit refused", !(await call(admin, "POST", "/api/stock", { name: "TEST-STOCK Bad", category: "Other", unit: "tonne" })).success);
  check("negative alert level refused", !(await call(admin, "POST", "/api/stock", { name: "TEST-STOCK Bad2", category: "Other", unit: "kg", lowStockLevel: -1 })).success);
  check("bad supplier phone refused", !(await call(admin, "POST", "/api/stock", { name: "TEST-STOCK Bad3", category: "Other", unit: "kg", supplierPhone: "123" })).success);

  // --- movements
  const mv = (type, qty, extra = {}) => call(admin, "POST", `/api/stock/${id}/movements`, { type, qty, ...extra });
  const p = await mv("purchase", 5, { unitCost: 200, note: "bill 42" });
  check("purchase 5 kg @ ₹200 -> 15 kg, price remembered, ₹1000 recorded", p.success && p.data.item.quantity === 15 && p.data.item.costPerUnit === 200 && p.data.movement.totalCost === 1000, JSON.stringify(p.error || p.data?.movement));
  const u = await mv("usage", 3.25);
  check("use 3.25 kg -> 11.75 kg (decimals kept exactly)", u.success && u.data.item.quantity === 11.75, JSON.stringify(u.data?.item?.quantity));
  const tooMuch = await mv("usage", 100);
  check("cannot use more than in stock", !tooMuch.success && /Only 11\.75 kg/.test(tooMuch.error || ""), tooMuch.error);
  check("customer cannot record usage (403)", (await call(cust, "POST", `/api/stock/${id}/movements`, { type: "usage", qty: 1 })).status === 403);
  check("usage of 0 refused", !(await mv("usage", 0)).success);
  const burst = await Promise.all(Array.from({ length: 10 }, () => mv("usage", 2)));
  const okCount = burst.filter((r) => r.success).length;
  const afterBurst = (await call(admin, "GET", `/api/stock/${id}`)).data.item.quantity;
  check("10 people using 2 kg at once never go below 0", okCount === 5 && Math.abs(afterBurst - 1.75) < 1e-9, `${okCount} succeeded, left ${afterBurst}`);
  const w = await mv("wastage", 0.5, { note: "spoiled" });
  check("wastage 0.5 kg -> 1.25 kg", w.success && w.data.item.quantity === 1.25 && w.data.movement.delta === -0.5);
  const adj = await mv("adjustment", 7, { note: "physical count" });
  check("adjust to counted 7 kg (+5.75 recorded)", adj.success && adj.data.item.quantity === 7 && adj.data.movement.delta === 5.75, JSON.stringify(adj.data?.movement?.delta));

  // --- low stock + summary
  const low = await call(admin, "GET", "/api/stock?low=1");
  check("7 kg is below the 8 kg alert -> in the low list", low.data.items.some((i) => i._id === id));
  check("summary counts low items and stock value", low.data.summary.lowCount >= 1 && low.data.summary.stockValue >= 7 * 200 && low.data.summary.purchasesThisMonth >= 1000, JSON.stringify(low.data.summary));
  check("search and category filters", (await call(admin, "GET", "/api/stock?search=test-stock%20chick&category=Meat%20%26%20Eggs")).data.items.length === 1);

  // --- edit
  const ed = await call(admin, "PUT", `/api/stock/${id}`, { name: "TEST-STOCK Chicken boneless", quantity: 999, lowStockLevel: 2 });
  check("edit details; quantity cannot be changed by edit", ed.success && ed.data.quantity === 7 && ed.data.lowStockLevel === 2 && ed.data.name === "TEST-STOCK Chicken boneless");
  check("no longer low after lowering the alert to 2 kg", !(await call(admin, "GET", "/api/stock?low=1")).data.items.some((i) => i._id === id));
  const hist = (await call(admin, "GET", `/api/stock/${id}`)).data.history;
  check("history has every change, newest first, with who did it", hist.length === 10 && hist[0].type === "adjustment" && hist.every((m) => m.byName));

  // --- delete / archive / restore
  const del = await call(admin, "DELETE", `/api/stock/${id}`);
  check("delete an item with history -> archived (records kept)", del.success && del.data.archived === true);
  check("archived item hidden from the list", !(await call(admin, "GET", "/api/stock")).data.items.some((i) => i._id === id));
  check("archived item shown with archived=1", (await call(admin, "GET", "/api/stock?archived=1")).data.items.some((i) => i._id === id));
  check("no purchases on an archived item", !(await mv("purchase", 1)).success);
  check("restore archived item", (await call(admin, "PUT", `/api/stock/${id}`, { isActive: true })).data?.isActive === true);
  const fresh = await call(admin, "POST", "/api/stock", { name: "TEST-STOCK Fresh", category: "Other", unit: "pcs" });
  const delFresh = await call(admin, "DELETE", `/api/stock/${fresh.data._id}`);
  check("delete an item without history -> really deleted", delFresh.data?.deleted === true && !(await db.collection("ingredients").findOne({ nameKey: "test-stock fresh" })));

  // --- exports + history list
  const csv = await (await fetch(`${BASE}/api/export/stock`, { headers: { cookie: admin } })).text();
  // (the leading byte-order mark is stripped by fetch's text decoder)
  check("stock CSV lists the item", csv.includes("TEST-STOCK Chicken boneless") && csv.replace(/^﻿/, "").startsWith("Item,Category,Quantity"), csv.slice(0, 80));
  const hcsv = await (await fetch(`${BASE}/api/export/stock?history=1`, { headers: { cookie: admin } })).text();
  check("history CSV has today's purchase", hcsv.includes("Purchase") && hcsv.includes("bill 42"));
  check("all-items history for today", (await call(admin, "GET", "/api/stock/movements")).data.some((m) => m.note === "bill 42"));
  check("stock CSV is admin only", (await fetch(`${BASE}/api/export/stock`, { headers: { cookie: cust } })).status === 403);

  // --- starter list (real data, kept)
  const s1 = await call(admin, "POST", "/api/stock/starter");
  const s2 = await call(admin, "POST", "/api/stock/starter");
  check("starter list added; running it again adds nothing", s1.success && s2.success && s2.data.added === 0 && s1.data.total === 31, JSON.stringify([s1.data, s2.data]));
  check("customer cannot add the starter list (403)", (await call(cust, "POST", "/api/stock/starter")).status === 403);
} finally {
  await cleanup();
  console.log(`\n${pass} passed, ${failN} failed. Test items removed (starter list kept).`);
  await mongoose.disconnect();
}

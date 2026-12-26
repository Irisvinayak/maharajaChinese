// WhatsApp Cloud API notifications (Meta). Sending NEVER blocks or fails an order:
// every error is caught, logged to the `notifications` collection and swallowed.
import connectDB from "@/lib/db";
import { after } from "next/server";
import Notification from "@/models/Notification";
import { getSettings } from "@/lib/pricing";

const GRAPH = "https://graph.facebook.com/v21.0";

// Template names (create these in WhatsApp Manager; see README). Override with env if you named them differently.
export const TEMPLATES = {
  order_placed: process.env.WA_TPL_ORDER_PLACED || "order_placed_customer",
  order_placed_admin: process.env.WA_TPL_ORDER_PLACED_ADMIN || "order_placed_admin",
  status_preparing: process.env.WA_TPL_PREPARING || "order_preparing",
  status_out_for_delivery: process.env.WA_TPL_OUT_FOR_DELIVERY || "order_out_for_delivery",
  status_delivered: process.env.WA_TPL_DELIVERED || "order_delivered",
  status_ready_for_pickup: process.env.WA_TPL_READY || "order_ready_for_pickup",
  order_cancelled: process.env.WA_TPL_CANCELLED || "order_cancelled",
  bill_receipt: process.env.WA_TPL_BILL || "bill_receipt", // IMAGE header + body {{1}} name {{2}} bill no {{3}} total
};

// .env switch for the automatic bill picture: WHATSAPP_SEND_BILL_IMAGE=true turns it on (off when missing).
// The free 📲 button does not depend on it.
export const billImageEnabled = () => String(process.env.WHATSAPP_SEND_BILL_IMAGE || "").trim().toLowerCase() === "true";

export const whatsappConfigured = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

// Template text parameters cannot contain newlines/tabs or long runs of spaces, and have a length limit.
const clean = (v, max = 200) => String(v ?? "").replace(/[\r\n\t]+/g, ", ").replace(/ {2,}/g, " ").trim().slice(0, max) || "-";

// Indian numbers: 10 digits -> 91XXXXXXXXXX. Returns null if it does not look valid.
export function waNumber(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (d.length === 10) return `91${d}`;
  if (d.length === 12 && d.startsWith("91")) return d;
  return d.length >= 11 && d.length <= 15 ? d : null;
}

export const trackingLink = (order) => `${(process.env.NEXTAUTH_URL || "http://localhost:3000").replace(/\/$/, "")}/orders/${order._id}`;
const itemsSummary = (order) => clean(order.items.map((i) => `${i.qty}x ${i.name} (${i.variant})`).join(", "), 300);

// Body parameters. Customer templates: {{1}} name {{2}} bill no {{3}} items {{4}} total {{5}} tracking link.
export function customerParams(order, name) {
  return [clean(name || "Customer", 40), String(order.billNo), itemsSummary(order), String(order.total), trackingLink(order)];
}
// Admin template: {{1}} bill no {{2}} customer {{3}} phone {{4}} items {{5}} total {{6}} payment.
export function adminParams(order, name) {
  return [String(order.billNo), clean(name || "Customer", 40), clean(order.phone, 20), itemsSummary(order), String(order.total), `${order.paymentMethod} (${order.paymentStatus})`];
}

async function sendTemplate(to, template, params) {
  const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: {
        name: template,
        language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
        components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
      },
    }),
    signal: AbortSignal.timeout(10000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message || `WhatsApp API error ${res.status}`);
  return json?.messages?.[0]?.id || null;
}

async function deliver({ event, audience, to, template, params, order }) {
  const log = { event, audience, to, order: order._id, billNo: order.billNo };
  try {
    const id = await sendTemplate(to, template, params);
    await Notification.create({ ...log, status: "sent", waMessageId: id });
  } catch (e) {
    console.error(`WhatsApp ${event} -> ${audience} failed:`, e.message);
    await Notification.create({ ...log, status: "failed", error: String(e.message).slice(0, 300) }).catch(() => {});
  }
}

// Send after the HTTP response, but keep the serverless function alive until it finishes.
// Outside a request (scripts) it just runs in the background.
export function notifyLater(event, order) {
  try {
    after(() => notify(event, order));
  } catch {
    notify(event, order).catch(() => {});
  }
}

// event: order_placed | status_preparing | status_out_for_delivery | status_delivered | status_ready_for_pickup | order_cancelled
export async function notify(event, order) {
  try {
    if (!order || !TEMPLATES[event]) return;
    if (!whatsappConfigured()) {
      if (process.env.NODE_ENV !== "production") console.log(`[DEV] WhatsApp not configured, skipped "${event}" for bill ${order.billNo}`);
      return;
    }
    await connectDB();
    const settings = await getSettings();
    if (settings.notifications[event] === false) return;

    // Customer name comes from the order's user (populated or not)
    let name = order.user?.name;
    if (!name && order.user) {
      const User = (await import("@/models/User")).default;
      name = (await User.findById(order.user).select("name").lean())?.name;
    }

    const jobs = [];
    const customerTo = waNumber(order.phone);
    if (customerTo) jobs.push(deliver({ event, audience: "customer", to: customerTo, template: TEMPLATES[event], params: customerParams(order, name), order }));
    // The shop owner is told about new orders only
    const adminTo = waNumber(process.env.ADMIN_WHATSAPP_NUMBER);
    if (event === "order_placed" && adminTo) {
      jobs.push(deliver({ event, audience: "admin", to: adminTo, template: TEMPLATES.order_placed_admin, params: adminParams(order, name), order }));
    }
    await Promise.all(jobs);
  } catch (e) {
    console.error("notify failed:", e.message); // never throw
  }
}

// ---------- Bill as a JPG (80 mm receipt) on WhatsApp

// Upload the picture to WhatsApp first; the message then points at the media id (works without a public URL).
async function uploadJpg(jpg, filename) {
  const form = new FormData();
  form.append("messaging_product", "whatsapp");
  form.append("type", "image/jpeg");
  form.append("file", new Blob([jpg], { type: "image/jpeg" }), filename);
  const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/media`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` },
    body: form,
    signal: AbortSignal.timeout(20000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.id) throw new Error(json?.error?.message || `WhatsApp media upload error ${res.status}`);
  return json.id;
}

// Sends one bill picture. Returns { ok, error }. Never throws. Every try is logged in `notifications`.
export async function sendBillImage({ phone, jpg, name, billNo, total, refId }) {
  const to = waNumber(phone);
  if (!to) return { ok: false, error: "No valid phone number on this bill" };
  if (!billImageEnabled()) return { ok: false, error: "Sending the bill picture is switched off (WHATSAPP_SEND_BILL_IMAGE in .env)" };
  if (!whatsappConfigured()) return { ok: false, error: "WhatsApp is not connected yet (add the WhatsApp keys in .env)" };
  await connectDB();
  const log = { event: "bill_receipt", audience: "customer", to, order: refId, billNo };
  try {
    const mediaId = await uploadJpg(jpg, `bill-${billNo}.jpg`);
    const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: TEMPLATES.bill_receipt,
          language: { code: process.env.WHATSAPP_TEMPLATE_LANG || "en" },
          components: [
            { type: "header", parameters: [{ type: "image", image: { id: mediaId } }] },
            { type: "body", parameters: [clean(name || "Customer", 40), String(billNo), String(total)].map((text) => ({ type: "text", text })) },
          ],
        },
      }),
      signal: AbortSignal.timeout(10000),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json?.error?.message || `WhatsApp API error ${res.status}`);
    await Notification.create({ ...log, status: "sent", waMessageId: json?.messages?.[0]?.id || null });
    return { ok: true };
  } catch (e) {
    console.error("WhatsApp bill_receipt failed:", e.message);
    await Notification.create({ ...log, status: "failed", error: String(e.message).slice(0, 300) }).catch(() => {});
    return { ok: false, error: e.message };
  }
}

// Online order delivered / picked up: send the bill picture (if switched on in Settings)
export function sendOrderBillLater(order) {
  const job = async () => {
    try {
      if (!billImageEnabled() || !whatsappConfigured()) return;
      await connectDB();
      if ((await getSettings()).notifications.bill_receipt === false) return;
      const User = (await import("@/models/User")).default;
      const name = order.user?.name || (await User.findById(order.user).select("name").lean())?.name || "";
      const { renderReceiptJpg, receiptFromOrder } = await import("@/lib/receiptImage");
      const jpg = await renderReceiptJpg(receiptFromOrder(order, name));
      await sendBillImage({ phone: order.phone, jpg, name, billNo: order.billNo, total: order.total, refId: order._id });
    } catch (e) {
      console.error("bill picture failed:", e.message);
    }
  };
  try { after(job); } catch { job(); }
}

import crypto from "crypto";
import { connectDB } from "@/lib/db";
import Notification from "@/models/Notification";

export const runtime = "nodejs";

// Meta verifies the webhook URL with a GET containing hub.challenge.
export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && sp.get("hub.mode") === "subscribe" && sp.get("hub.verify_token") === token) {
    return new Response(sp.get("hub.challenge") || "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

function validSignature(raw, header) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret || !header) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  return header.length === expected.length && crypto.timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

const RANK = { sent: 1, delivered: 2, read: 3 };

// Delivery status updates (sent / delivered / read / failed) for messages we sent.
export async function POST(req) {
  const raw = await req.text();
  if (!validSignature(raw, req.headers.get("x-hub-signature-256"))) return new Response("Invalid signature", { status: 401 });
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  await connectDB();
  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      for (const st of change.value?.statuses || []) {
        if (!st.id) continue;
        const doc = await Notification.findOne({ waMessageId: st.id });
        if (!doc) continue;
        if (st.status === "failed") {
          doc.status = "failed";
          doc.error = String(st.errors?.[0]?.title || st.errors?.[0]?.message || "Delivery failed").slice(0, 300);
        } else if ((RANK[st.status] || 0) > (RANK[doc.status] || 0)) {
          doc.status = st.status; // never go backwards (events can arrive out of order)
        }
        await doc.save();
      }
    }
  }
  return Response.json({ ok: true });
}

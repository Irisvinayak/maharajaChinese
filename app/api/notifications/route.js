import { connectDB } from "@/lib/db";
import Notification from "@/models/Notification";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { whatsappConfigured } from "@/lib/notify";

// Admin: recent WhatsApp messages and whether WhatsApp is configured.
export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  await connectDB();
  const items = await Notification.find().sort({ createdAt: -1 }).limit(50).lean();
  return ok({ configured: whatsappConfigured(), items });
}

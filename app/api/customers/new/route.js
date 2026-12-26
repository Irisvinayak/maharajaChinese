import { connectDB } from "@/lib/db";
import User from "@/models/User";
import { ok } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";

// Admin: customers who signed up and the admin has not looked at yet (popup + side menu badge)
export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;
  await connectDB();
  const users = await User.find({ role: "user", adminSeen: false })
    .select("name phone email birthDate createdAt")
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
  const count = await User.countDocuments({ role: "user", adminSeen: false });
  return ok({ count, users });
}

// Admin: mark every new sign-up as seen (called when the Customers page opens)
export async function POST() {
  const { error } = await requireAdmin();
  if (error) return error;
  await connectDB();
  await User.updateMany({ role: "user", adminSeen: false }, { $set: { adminSeen: true } });
  return ok({ count: 0 });
}

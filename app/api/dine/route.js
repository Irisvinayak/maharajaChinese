import { connectDB } from "@/lib/db";
import DineBill from "@/models/DineBill";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { dineBillCreateSchema, parse } from "@/lib/validators";
import { readJson } from "@/lib/json";
import { getNextBillNo } from "@/lib/billNo";
import { dayRange } from "@/lib/dates";

// Admin: open bills (default) or the bills closed on a day: ?closed=1&date=YYYY-MM-DD
export async function GET(req) {
  const { error } = await requireAdmin();
  if (error) return error;
  const sp = new URL(req.url).searchParams;
  await connectDB();
  if (sp.get("closed") === "1") {
    const { start, end } = dayRange(sp.get("date"));
    const list = await DineBill.find({ status: { $in: ["paid", "cancelled"] }, $or: [{ paidAt: { $gte: start, $lt: end } }, { cancelledAt: { $gte: start, $lt: end } }] })
      .sort({ updatedAt: -1 })
      .lean();
    return ok(list);
  }
  return ok(await DineBill.find({ status: "open" }).sort({ createdAt: 1 }).lean());
}

// Admin: start a new bill
export async function POST(req) {
  const { session, error: authError } = await requireAdmin();
  if (authError) return authError;
  const { data, error } = parse(dineBillCreateSchema, await readJson(req));
  if (error) return fail(error);
  await connectDB();
  if (await DineBill.exists({ status: "open", name: new RegExp(`^${data.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") })) {
    return fail(`An open bill called "${data.name}" already exists`, 409);
  }
  const bill = await DineBill.create({
    ...data,
    billNo: await getNextBillNo(),
    createdBy: session.user.id,
    createdByName: session.user.name || "",
  });
  return ok(bill, 201);
}

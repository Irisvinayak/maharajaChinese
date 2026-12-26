import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import DineBill from "@/models/DineBill";
import { fail } from "@/lib/api";
import { requireAdmin } from "@/lib/auth";
import { renderReceiptJpg, receiptFromDineBill } from "@/lib/receiptImage";

// Admin: the dine-in bill as an 80 mm JPG (?download=1 saves it as a file)
export async function GET(req, { params }) {
  const { error } = await requireAdmin();
  if (error) return error;
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid id");
  await connectDB();
  const bill = await DineBill.findById(id).lean();
  if (!bill) return fail("Bill not found", 404);
  let jpg;
  try {
    jpg = await renderReceiptJpg(receiptFromDineBill(bill));
  } catch (e) {
    console.error("receipt picture failed:", e.message);
    return fail("Could not make the bill picture. Please try again.", 500);
  }
  const download = new URL(req.url).searchParams.get("download") === "1";
  return new Response(jpg, {
    headers: {
      "Content-Type": "image/jpeg",
      "Cache-Control": "private, no-store",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="maharaja-bill-${bill.billNo}.jpg"`,
    },
  });
}

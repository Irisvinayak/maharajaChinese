import mongoose from "mongoose";

// Log of every WhatsApp message we tried to send
const NotificationSchema = new mongoose.Schema(
  {
    event: { type: String, required: true },
    to: { type: String, required: true },
    audience: { type: String, enum: ["customer", "admin"], default: "customer" },
    order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null },
    billNo: { type: Number, default: null },
    status: { type: String, enum: ["sent", "delivered", "read", "failed"], default: "sent" },
    error: { type: String, default: "" },
    waMessageId: { type: String, default: null, index: true },
  },
  { timestamps: true }
);
NotificationSchema.index({ createdAt: -1 });

export default mongoose.models.Notification || mongoose.model("Notification", NotificationSchema);

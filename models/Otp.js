import mongoose from "mongoose";

// One active code per (email, purpose). Codes and tokens are stored hashed. Expired docs delete themselves.
const OtpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  purpose: { type: String, enum: ["register", "reset"], required: true },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  verified: { type: Boolean, default: false },
  tokenHash: { type: String, default: null },
  lastSentAt: { type: Date, default: Date.now },
  windowStart: { type: Date, default: Date.now },
  sendCount: { type: Number, default: 1 },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
});
OtpSchema.index({ email: 1, purpose: 1 }, { unique: true });

export default mongoose.models.Otp || mongoose.model("Otp", OtpSchema);

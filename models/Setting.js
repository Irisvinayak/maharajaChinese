import mongoose from "mongoose";
import { DELIVERY_CONFIG } from "../lib/deliveryConfig.js";

const SettingSchema = new mongoose.Schema({
  freeDeliveryMin: { type: Number, default: DELIVERY_CONFIG.freeDeliveryMin },
  deliveryFee: { type: Number, default: DELIVERY_CONFIG.deliveryFee },
  shopOpen: { type: Boolean, default: true },
  tableCount: { type: Number, default: 10 }, // dine-in tables shown on the billing screen
  phones: { type: [String], default: [] },
  address: { type: String, default: "" },
  deliveryAreas: [{ _id: false, pincode: String, area: String, isActive: { type: Boolean, default: true } }],
  shopLat: { type: Number, default: null },
  shopLng: { type: Number, default: null },
  alertsEnabled: { type: Boolean, default: true },
  // WhatsApp: which events send a message (true by default)
  notifications: {
    order_placed: { type: Boolean, default: true },
    status_preparing: { type: Boolean, default: true },
    status_out_for_delivery: { type: Boolean, default: true },
    status_delivered: { type: Boolean, default: true },
    status_ready_for_pickup: { type: Boolean, default: true },
    order_cancelled: { type: Boolean, default: true },
    bill_receipt: { type: Boolean, default: true },
  },
});

export default mongoose.models.Setting || mongoose.model("Setting", SettingSchema);

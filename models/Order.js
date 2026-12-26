import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    billNo: { type: Number, required: true, index: true }, // restarts at 1 every day (IST)
    // delivery = brought to the customer's address; takeaway = customer collects it from the shop
    orderType: { type: String, enum: ["delivery", "takeaway"], default: "delivery" },
    pickupInMinutes: { type: Number, default: null }, // takeaway: 0 = as soon as possible, else 30/45/60
    pickupAt: { type: Date, default: null }, // takeaway: requested pickup time
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    phone: { type: String, required: true },
    note: { type: String, default: "" },
    items: [
      {
        _id: false,
        menuItem: { type: mongoose.Schema.Types.ObjectId, ref: "MenuItem" },
        name: String,
        // NOTE: a field called "type" must be written { type: String } or Mongoose treats the whole object as a type
        type: { type: String },
        variant: String,
        qty: Number,
        unitPrice: Number,
        addons: [{ _id: false, name: String, price: Number, qty: { type: Number, default: 1 } }],
        lineTotal: Number,
      },
    ],
    addressSnapshot: {
      label: String,
      line: String,
      landmark: String,
      pincode: String,
      lat: Number,
      lng: Number,
    },
    subtotal: Number,
    discount: { type: Number, default: 0 },
    coupon: { id: { type: mongoose.Schema.Types.ObjectId, ref: "Coupon" }, code: String, type: { type: String }, value: Number },
    deliveryFee: { type: Number, default: 0 },
    total: Number,
    status: {
      type: String,
      enum: ["placed", "preparing", "out-for-delivery", "delivered", "ready", "picked-up", "cancelled"],
      default: "placed",
    },
    paymentMethod: { type: String, enum: ["cod", "upi_on_delivery", "pay_at_shop", "online"], default: "cod" },
    paymentStatus: { type: String, enum: ["pending", "paid", "failed", "refunded"], default: "pending" },
    // V2 fields (unused in V1)
    // Old online-payment (Razorpay, removed) fields: kept only so past orders still show their history
    razorpayOrderId: String,
    razorpayPaymentId: String,
    razorpayRefundId: String,
    refundInProgress: { type: Boolean, default: false }, // lock while a refund call is running
    refundPending: { type: Boolean, default: false }, // a refund failed and must be retried by the admin
    refundError: { type: String, default: "" },
    seenByAdmin: { type: Boolean, default: false },
  },
  { timestamps: true }
);
OrderSchema.index({ createdAt: -1 });

export default mongoose.models.Order || mongoose.model("Order", OrderSchema);

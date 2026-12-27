// Delivery charges: the ONE place to change the default values.
// These are the starting values. Once the shop is set up, the admin can change them any time in
// Admin > Settings (saved in the database), and the saved values win over these.
export const DELIVERY_CONFIG = {
  freeDeliveryMin: 250, // ₹ subtotal at or above which delivery is FREE
  deliveryFee: 30, // ₹ charged on delivery orders below that amount (takeaway never pays it)
};

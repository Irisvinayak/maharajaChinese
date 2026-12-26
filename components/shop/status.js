export const STEPS = [
  ["placed", "Order placed"],
  ["preparing", "Preparing"],
  ["out-for-delivery", "Out for delivery"],
  ["delivered", "Delivered"],
];
// Takeaway: the customer collects the food from the shop
export const PICKUP_STEPS = [
  ["placed", "Order placed"],
  ["preparing", "Preparing"],
  ["ready", "Ready for pickup"],
  ["picked-up", "Picked up"],
];
export const stepsFor = (order) => (order?.orderType === "takeaway" ? PICKUP_STEPS : STEPS);
export const pickupLabel = (order) =>
  !order?.pickupInMinutes
    ? "As soon as possible"
    : `${new Date(order.pickupAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })} (in ${order.pickupInMinutes} min)`;

export const STATUS_LABEL = { placed: "Placed", preparing: "Preparing", "out-for-delivery": "Out for delivery", delivered: "Delivered", ready: "Ready for pickup", "picked-up": "Picked up", cancelled: "Cancelled" };
export const PAYMENT_LABEL = { cod: "Cash on delivery", upi_on_delivery: "UPI on delivery", pay_at_shop: "Pay at shop", online: "Online", cash: "Cash", upi: "UPI", card: "Card" };

export const fmtDate = (d) =>
  new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

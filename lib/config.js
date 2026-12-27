import { DELIVERY_CONFIG } from "./deliveryConfig.js";

export const SHOP = {
  name: "Maharaja Chinese Food Court",
  shortName: "Maharaja",
  phones: ["8828032630", "9137986564"],
  address: "Shop No. 1 & 2, Plot No. 7, Mapale 7, Sector-5A, Karanjade, Panvel",
  ...DELIVERY_CONFIG, // freeDeliveryMin, deliveryFee: change them in lib/deliveryConfig.js
  logo: "/brand/logo.png",
  whatsapp: "918828032630",
  // Opens the shop address in Google Maps (for takeaway pickup)
  mapsUrl: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Maharaja Chinese Food Court, Sector-5A, Karanjade, Panvel"),
  notDeliverableMsg: "Sorry, we do not deliver to this area yet. Call 8828032630.",
};

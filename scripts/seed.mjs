// Usage: npm run seed (reads .env via node --env-file)
import fs from "node:fs";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import MenuItem from "../models/MenuItem.js";
import Coupon from "../models/Coupon.js";
import Setting from "../models/Setting.js";
import User from "../models/User.js";
import { DELIVERY_CONFIG } from "../lib/deliveryConfig.js";
import Ingredient from "../models/Ingredient.js";
import { STARTER_ITEMS } from "../lib/stock.js";

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!MONGODB_URI) throw new Error("MONGODB_URI missing in .env");

await mongoose.connect(MONGODB_URI);

// Menu: upsert by slug. Re-running never overwrites admin-edited availability or image.
const menu = JSON.parse(fs.readFileSync(new URL("../data/menu.json", import.meta.url), "utf8"));
for (const { isAvailable, image, ...d } of menu) {
  await MenuItem.updateOne({ slug: d.slug }, { $set: d, $setOnInsert: { isAvailable, image } }, { upsert: true });
}
console.log("Menu items:", await MenuItem.countDocuments());


// Settings (single doc). Sample pincodes: replace in admin Settings.
if (!(await Setting.findOne())) {
  await Setting.create({
    ...DELIVERY_CONFIG,
    shopOpen: true,
    phones: ["8828032630", "9137986564"],
    address: "Shop No. 1 & 2, Plot No. 7, Mapale 7, Sector-5A, Karanjade, Panvel",
    deliveryAreas: [
      { pincode: "410206", area: "Karanjade", isActive: true },
      { pincode: "410208", area: "Panvel", isActive: true },
      { pincode: "410221", area: "Kalamboli", isActive: true },
    ],
    alertsEnabled: true,
  });
  console.log("Settings created");
}

// Sample coupon
await Coupon.updateOne(
  { code: "WELCOME10" },
  {
    $setOnInsert: {
      code: "WELCOME10",
      description: "10% off your first order",
      type: "percent",
      value: 10,
      minOrder: 150,
      maxDiscount: 50,
      perUserLimit: 1,
      firstOrderOnly: true,
      isActive: true,
    },
  },
  { upsert: true }
);

// Kitchen stock: common raw materials with quantity 0 (never overwrites existing items)
for (const it of STARTER_ITEMS) {
  const nameKey = it.name.toLowerCase();
  await Ingredient.updateOne({ nameKey }, { $setOnInsert: { ...it, nameKey, quantity: 0 } }, { upsert: true });
}
console.log("Kitchen stock items:", await Ingredient.countDocuments());

// Admin user from .env
if (ADMIN_EMAIL && ADMIN_PASSWORD) {
  const email = ADMIN_EMAIL.toLowerCase();
  if (await User.findOne({ email })) {
    console.log("Admin already exists");
  } else {
    await User.create({ name: "Admin", email, passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 10), role: "admin" });
    console.log("Admin created:", email);
  }
} else {
  console.log("ADMIN_EMAIL / ADMIN_PASSWORD not set: admin skipped");
}

await mongoose.disconnect();
console.log("Seed done");

// Usage: node --env-file=.env scripts/sync-dish-images.mjs
// Copies images from data/menu.json into the DB, but only for items still on an
// old shared placeholder (empty or /dishes/{dish-N,rice,noodle,soup}.jpeg), so admin uploads are kept.
import fs from "node:fs";
import mongoose from "mongoose";
import MenuItem from "../models/MenuItem.js";
await mongoose.connect(process.env.MONGODB_URI);
const placeholder = /^$|^\/dishes\/(dish-\d+|rice|noodle|soup)\.jpeg$/;
let n = 0;
for (const d of JSON.parse(fs.readFileSync("data/menu.json", "utf8"))) {
  const r = await MenuItem.updateOne({ slug: d.slug, image: { $regex: placeholder } }, { $set: { image: d.image } });
  n += r.modifiedCount;
}
console.log(`updated ${n} items`);
await mongoose.disconnect();

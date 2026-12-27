// Usage: node --env-file=.env scripts/import-new-photos.mjs "<folder>"
// Matches photo file names to dish names, saves each as an optimized WebP (max 800px)
// at public/dishes/<slug>.webp, and points menu.json + the DB menu item at it.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import mongoose from "mongoose";

const dir = process.argv[2];
if (!dir) throw new Error("Pass the photo folder");
const norm = (s) => s.toLowerCase().replace(/\.(jpe?g|png|webp)$/, "").replace(/&/g, "and").replace(/chilly/g, "chilli").replace(/lollypop/g, "lollipop").replace(/noodles/g, "noodle").replace(/[^a-z0-9]/g, "");
// File names that do not match a dish name exactly
const ALIAS = { drymanchurian: "manchuriandry", nonvegtriplerice: null };
// Dishes that share another dish's photo
const SHARE = { "Chicken Garlic Soup": "Veg Garlic Soup", "Chicken Hot & Sour Soup": "Veg Hot & Sour Soup" };

const files = {};
for (const f of fs.readdirSync(dir)) {
  if (!/\.(jpe?g|png|webp)$/i.test(f)) continue;
  let k = norm(f);
  if (k in ALIAS) k = ALIAS[k];
  if (k) files[k] = path.join(dir, f);
}
const menu = JSON.parse(fs.readFileSync("data/menu.json", "utf8"));
await mongoose.connect(process.env.MONGODB_URI);
const items = mongoose.connection.db.collection("menuitems");
const done = [], missing = [];
let inB = 0, outB = 0;
for (const d of menu) {
  const src = files[norm(SHARE[d.name] || d.name)];
  if (!src) { missing.push(d.name); continue; }
  const input = fs.readFileSync(src);
  const buf = await sharp(input).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 75 }).toBuffer();
  const rel = `/dishes/${d.slug}.webp`;
  fs.writeFileSync(`public${rel}`, buf);
  inB += input.length; outB += buf.length;
  // (Old files are NOT deleted here: the home page, the dish strip or past orders may still use them.)
  d.image = rel;
  await items.updateOne({ slug: d.slug }, { $set: { image: rel } });
  done.push(`${d.name} <- ${path.basename(src)}`);
}
fs.writeFileSync("data/menu.json", JSON.stringify(menu, null, 2) + "\n");
await mongoose.disconnect();
console.log(done.join("\n"));
console.log(`\n${done.length} dishes updated, ${(inB / 1024).toFixed(0)}KB -> ${(outB / 1024).toFixed(0)}KB`);
console.log("No photo for:", missing.join(", ") || "none");
console.log("Unused files:", Object.entries(files).filter(([k]) => !menu.some((d) => norm(SHARE[d.name] || d.name) === k)).map(([, v]) => path.basename(v)).join(", ") || "none");

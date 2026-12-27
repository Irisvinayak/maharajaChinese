// Usage: node --env-file=.env scripts/optimize-images.mjs
// Converts every dish photo in public/dishes (and public/dishes/menu) to WebP, max 800px wide,
// rewrites the paths in data/menu.json, the code and the DB (menu items + past order lines),
// then deletes the originals. Also shrinks the logo in place. Safe to re-run.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import mongoose from "mongoose";

const DIRS = ["public/dishes", "public/dishes/menu"];
const CODE = ["data/menu.json", "app/(shop)/page.js", "components/ui/AnimatedBackground.js"];
const renames = {}; // "/dishes/x.jpg" -> "/dishes/x.webp"
let before = 0, after = 0;

for (const dir of DIRS) {
  for (const f of fs.readdirSync(dir)) {
    if (!/\.(jpe?g|png|webp)$/i.test(f)) continue;
    const src = path.join(dir, f);
    const out = src.replace(/\.(jpe?g|png|webp)$/i, ".webp");
    const input = fs.readFileSync(src);
    const buf = await sharp(input).rotate().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
    before += input.length;
    if (src === out && buf.length >= input.length) { after += input.length; continue; } // already small
    fs.writeFileSync(out, buf);
    after += buf.length;
    if (src !== out) {
      fs.unlinkSync(src);
      renames["/" + path.relative("public", src).replaceAll("\\", "/")] = "/" + path.relative("public", out).replaceAll("\\", "/");
    }
  }
}

// Logo: keep the name (PNG for transparency), just make it smaller
const logo = "public/brand/logo.png";
const lb = fs.readFileSync(logo);
const small = await sharp(lb).resize({ width: 256, withoutEnlargement: true }).png({ compressionLevel: 9, palette: true }).toBuffer();
if (small.length < lb.length) fs.writeFileSync(logo, small);
console.log(`logo: ${Math.round(lb.length / 1024)}KB -> ${Math.round(Math.min(small.length, lb.length) / 1024)}KB`);

for (const f of CODE) {
  let s = fs.readFileSync(f, "utf8");
  for (const [a, b] of Object.entries(renames)) s = s.split(a).join(b);
  fs.writeFileSync(f, s);
}

await mongoose.connect(process.env.MONGODB_URI);
const db = mongoose.connection.db;
let n = 0;
for (const [a, b] of Object.entries(renames)) {
  n += (await db.collection("menuitems").updateMany({ image: a }, { $set: { image: b } })).modifiedCount;
  n += (await db.collection("orders").updateMany({ "items.image": a }, { $set: { "items.$[i].image": b } }, { arrayFilters: [{ "i.image": a }] })).modifiedCount;
}
await mongoose.disconnect();

console.log(`dishes: ${(before / 1048576).toFixed(1)}MB -> ${(after / 1048576).toFixed(1)}MB, ${Object.keys(renames).length} renamed, ${n} DB docs updated`);

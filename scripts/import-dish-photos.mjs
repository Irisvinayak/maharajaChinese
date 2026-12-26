// Import dish photos from a folder: match each file name to a dish name, crop to the card shape,
// save as WebP in public/dishes/menu/<slug>.webp and point the dish at it (database + data/menu.json).
//
//   npm run import-photos -- "C:\Users\me\Desktop\Dish photos"          (do it)
//   npm run import-photos -- "C:\Users\me\Desktop\Dish photos" --dry    (only show what would match)
//   add --force to also replace photos uploaded through the admin (Cloudinary)
//
// Name matching ignores case, punctuation and word order, and treats chilly/chilli, hong kong/hongkong,
// lollypop/lollipop, noodles/noodle as the same. "Non Veg X" also matches "Chicken X".
// If two files match one dish, the exact name wins, then the newest file.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import mongoose from "mongoose";

const args = process.argv.slice(2);
const folder = args.find((a) => !a.startsWith("--"));
const DRY = args.includes("--dry");
const FORCE = args.includes("--force");
if (!folder || !fs.existsSync(folder)) {
  console.log('Usage: npm run import-photos -- "<folder with photos>" [--dry] [--force]');
  process.exit(1);
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "dishes", "menu");
const MENU_JSON = path.join(ROOT, "data", "menu.json");
const EXT = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);

const norm = (s) =>
  s
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/hong\s*kong/g, "hongkong")
    .replace(/chilly/g, "chilli")
    .replace(/lollypop/g, "lollipop")
    .replace(/noodles/g, "noodle")
    .replace(/soups/g, "soup")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const tokens = (s) => norm(s).split(" ").filter(Boolean).sort().join(" ");

const menu = JSON.parse(fs.readFileSync(MENU_JSON, "utf8"));
// candidate keys per dish -> priority (1 exact, 2 same words any order, 3 alias)
function matchDish(fileBase) {
  const f = norm(fileBase);
  const ft = tokens(fileBase);
  let best = null;
  for (const d of menu) {
    const n = norm(d.name);
    const keys = [
      [n, 1],
      [tokens(d.name), 2],
    ];
    // "Non Veg Triple Rice" -> "Chicken Triple Rice"
    if (d.type === "nonveg" && n.startsWith("chicken ")) keys.push([tokens("non veg " + d.name.slice(8)), 3]);
    // "Manchurian Dry" for a veg dish named "Veg Manchurian Dry" and the other way round
    if (d.type === "veg" && n.startsWith("veg ")) keys.push([tokens(d.name.slice(4)), 3]);
    if (d.type === "veg" && !n.startsWith("veg ")) keys.push([tokens("veg " + d.name), 3]);
    for (const [k, prio] of keys) {
      const hit = prio === 1 ? f === k : ft === k;
      if (hit && (!best || prio < best.prio)) best = { dish: d, prio };
    }
  }
  return best;
}

const files = fs.readdirSync(folder).filter((f) => EXT.has(path.extname(f).toLowerCase()));
const chosen = new Map(); // slug -> { file, prio, mtime }
const unmatched = [];
for (const file of files) {
  const m = matchDish(path.parse(file).name);
  if (!m) {
    unmatched.push(file);
    continue;
  }
  const mtime = fs.statSync(path.join(folder, file)).mtimeMs;
  const prev = chosen.get(m.dish.slug);
  if (!prev || m.prio < prev.prio || (m.prio === prev.prio && mtime > prev.mtime)) chosen.set(m.dish.slug, { file, prio: m.prio, mtime, name: m.dish.name, skippedOther: prev?.file });
  else chosen.set(m.dish.slug, { ...prev, skippedOther: file });
}

console.log(`${files.length} photos, ${chosen.size} dishes matched${DRY ? " (dry run, nothing changed)" : ""}\n`);
for (const [slug, c] of [...chosen].sort((a, b) => a[1].name.localeCompare(b[1].name))) {
  console.log(`  ${c.name.padEnd(30)} <- ${c.file}${c.skippedOther ? `   (ignored older/alias: ${c.skippedOther})` : ""}`);
}
if (unmatched.length) console.log(`\nNo dish found for (rename the file to the dish name):\n  ${unmatched.join("\n  ")}`);
if (DRY) process.exit(0);

fs.mkdirSync(OUT, { recursive: true });
const RATIO = 4 / 3;
for (const [slug, c] of chosen) {
  const src = path.join(folder, c.file);
  const img = sharp(src).rotate(); // respect phone orientation
  const { width, height } = await img.metadata();
  const cropW = Math.min(width, Math.round(height * RATIO));
  const outW = Math.min(800, cropW); // never enlarge small photos
  const outH = Math.round(outW / RATIO);
  await img
    .resize(outW, outH, { fit: "cover", position: sharp.strategy.attention }) // smart crop keeps the food
    .webp({ quality: 82 })
    .toFile(path.join(OUT, `${slug}.webp`));
  c.out = `${outW}x${outH}`;
}

// data/menu.json (used by npm run seed)
for (const d of menu) if (chosen.has(d.slug)) d.image = `/dishes/menu/${d.slug}.webp`;
fs.writeFileSync(MENU_JSON, JSON.stringify(menu, null, 2));

// database
let updated = 0;
const kept = [];
if (process.env.MONGODB_URI) {
  await mongoose.connect(process.env.MONGODB_URI);
  const col = mongoose.connection.db.collection("menuitems");
  for (const [slug, c] of chosen) {
    const doc = await col.findOne({ slug });
    if (!doc) continue;
    if (doc.image && !doc.image.startsWith("/dishes/") && !FORCE) {
      kept.push(`${c.name} (has a photo uploaded in admin; use --force to replace)`);
      continue;
    }
    await col.updateOne({ _id: doc._id }, { $set: { image: `/dishes/menu/${slug}.webp` } });
    updated++;
  }
  await mongoose.disconnect();
} else {
  console.log("\nMONGODB_URI not set: only files and data/menu.json were updated.");
}
const withOwn = menu.filter((d) => d.image.startsWith("/dishes/menu/")).length;
console.log(`\nSaved ${chosen.size} photos to public/dishes/menu, database updated for ${updated} dishes.`);
if (kept.length) console.log(`Kept admin uploads: ${kept.join(", ")}`);
console.log(`${withOwn} of ${menu.length} dishes now have their own photo; ${menu.length - withOwn} still use a placeholder.`);

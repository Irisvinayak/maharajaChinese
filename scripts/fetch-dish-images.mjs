// Usage: node scripts/fetch-dish-images.mjs
// Downloads one distinct, freely licensed photo per dish from Openverse (CC licensed)
// into public/dishes/<slug>.jpg and updates data/menu.json.
import fs from "node:fs";
import path from "node:path";

const MENU = "data/menu.json";
const OUT = "public/dishes";
const UA = "dish-image-fetcher/1.0 (local dev script)";
const menu = JSON.parse(fs.readFileSync(MENU, "utf8"));
const used = new Set();

// Search terms per dish: most specific first, generic fallbacks last.
function queries(d) {
  const n = d.name.toLowerCase().replace("&", "and").replace("lollypop", "lollipop").replace("chilly", "chilli");
  const veg = d.type === "veg";
  const base = n.replace(/^(chicken|veg)\s+/, "");
  const q = [n, `${base} ${veg ? "vegetable" : "chicken"}`, base];
  if (/rice/.test(n)) q.push(veg ? "vegetable fried rice" : "chicken fried rice", "fried rice", "schezwan fried rice");
  if (/noodle/.test(n)) q.push(veg ? "vegetable hakka noodles" : "chicken chow mein", "hakka noodles", "chow mein", "lo mein");
  if (/soup/.test(n)) q.push(veg ? "vegetable soup chinese" : "chicken soup chinese", "manchow soup", "hot and sour soup", "chinese soup");
  if (/manchurian/.test(n)) q.push("gobi manchurian", "veg manchurian", "manchurian");
  if (/paneer/.test(n)) q.push("chilli paneer", "paneer");
  if (/lollipop/.test(n)) q.push("chicken lollipop", "chicken drumettes");
  if (/bhel/.test(n)) q.push("chinese bhel", "bhel puri");
  if (/babycorn/.test(n)) q.push("baby corn fry", "baby corn");
  if (/potato/.test(n)) q.push("chilli potato", "honey chilli potato", "fried potato");
  if (/crispy/.test(n)) q.push(veg ? "crispy vegetables" : "crispy fried chicken", "indo chinese");
  if (!veg) q.push("chilli chicken", "chicken 65", "fried chicken indian", "garlic chicken");
  q.push("indo chinese food", "chinese food");
  return [...new Set(q)];
}

async function search(q) {
  const u = new URL("https://api.openverse.org/v1/images/");
  u.searchParams.set("q", q);
  u.searchParams.set("page_size", "20");
  u.searchParams.set("extension", "jpg");
  const r = await fetch(u, { headers: { "User-Agent": UA } });
  if (!r.ok) return [];
  const j = await r.json();
  return (j.results || []).map((p) => ({
    title: p.id,
    info: { url: p.url, thumburl: p.thumbnail, descriptionurl: `${p.foreign_landing_url} (${p.license} ${p.creator || ""})` },
  }));
}

const credits = [];
for (const d of menu) {
  if (d.image === `/dishes/${d.slug}.jpg` && fs.existsSync(path.join(OUT, `${d.slug}.jpg`))) continue;
  let hit = null;
  for (const q of queries(d)) {
    for (const p of await search(q)) {
      if (!used.has(p.title)) { hit = { ...p, q }; break; }
    }
    if (hit) break;
  }
  if (!hit) { console.log(`MISS  ${d.slug}`); continue; }
  used.add(hit.title);
  let res = await fetch(hit.info.url, { headers: { "User-Agent": UA } });
  if (!res.ok && hit.info.thumburl) res = await fetch(hit.info.thumburl, { headers: { "User-Agent": UA } });
  if (!res.ok || !(res.headers.get("content-type")||"").includes("image")) { used.delete(hit.title); console.log(`FAIL  ${d.slug} ${res.status}`); continue; }
  fs.writeFileSync(path.join(OUT, `${d.slug}.jpg`), Buffer.from(await res.arrayBuffer()));
  d.image = `/dishes/${d.slug}.jpg`;
  credits.push(`${d.slug}: ${hit.info.descriptionurl}`);
  console.log(`OK    ${d.slug}  <- "${hit.q}"  ${hit.title}`);
}

fs.writeFileSync(MENU, JSON.stringify(menu, null, 2) + "\n");
fs.writeFileSync(path.join(OUT, "CREDITS.txt"), "Images from Openverse (see each page for license/author):\n" + credits.join("\n") + "\n");

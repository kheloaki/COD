/**
 * Rebuild DEFAULT Ozon city map from https://api.ozonexpress.ma/cities
 * Splits bilingual names so Latin + Arabic don't share one conflicting key.
 *
 *   node scripts/build-ozon-city-map.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");

const ARABIC_RE =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;

function stripArabic(s) {
  return s
    .replace(ARABIC_RE, " ")
    .replace(/[-–—_/|,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function arabicOnly(s) {
  const parts = s.match(
    /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF][\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s]*/g,
  );
  return parts ? parts.join(" ").replace(/\s+/g, " ").trim() : "";
}

function addKey(map, conflicts, key, id) {
  const k = key.trim();
  if (!k) return;
  if (map[k] && map[k] !== id) {
    conflicts.push({ key: k, kept: map[k], skipped: id });
    return;
  }
  map[k] = id;
}

const res = await fetch("https://api.ozonexpress.ma/cities");
if (!res.ok) throw new Error(`Ozon cities HTTP ${res.status}`);
const data = await res.json();
const cities = data.CITIES || data.cities;
if (!cities || typeof cities !== "object") {
  throw new Error("Unexpected Ozon cities payload");
}

const map = {};
const conflicts = [];

for (const [idKey, city] of Object.entries(cities)) {
  const id = String(city.ID ?? idKey);
  const raw = String(city.NAME ?? "").trim();
  if (!raw) continue;

  const latin = stripArabic(raw);
  const arabic = arabicOnly(raw);

  // Prefer clean Latin / Arabic keys — never store bilingual "Latn-عربي" as the only key
  if (latin) addKey(map, conflicts, latin, id);
  if (arabic && arabic !== latin) addKey(map, conflicts, arabic, id);

  // Exact Ozon name only if it has no Arabic (avoids conflict keys in Integrations UI)
  if (!ARABIC_RE.test(raw)) {
    addKey(map, conflicts, raw, id);
  }
}

const outPretty = path.join(root, "src/lib/ozon-city-map.json");
const outConvex = path.join(root, "convex/lib/ozon-city-map.json");
const json = JSON.stringify(map, null, 2) + "\n";
fs.writeFileSync(outPretty, json);
fs.writeFileSync(outConvex, JSON.stringify(map) + "\n");

console.log(
  `Wrote ${Object.keys(map).length} keys from ${Object.keys(cities).length} Ozon cities`,
);
console.log("Arba Aounate →", map["Arba Aounate"]);
console.log("أربعاء العونات →", map["أربعاء العونات"]);
console.log("conflicts skipped:", conflicts.length);
if (conflicts.length) console.log(conflicts.slice(0, 10));

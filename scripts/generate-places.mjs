// Builds data/places.json: the places a self-made Ripple can start in.
//   US states (+ D.C.) as ISO 3166-2 slugs, e.g. "us-ia"
//   every other country/territory as its ISO 3166-1 alpha-2 code, lowercased, e.g. "fr"
// Slugs are stored on printed cards' rows, so once cards exist a slug must never change.
// Re-running is safe: it only ever adds places. Run: node scripts/generate-places.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const STATES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado",
  CT: "Connecticut", DE: "Delaware", DC: "Washington, D.C.", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas",
  KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland", MA: "Massachusetts",
  MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana",
  NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey", NM: "New Mexico",
  NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma",
  OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont",
  VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
};

// Codes Intl knows that are not current countries or territories.
const SKIP = new Set(
  "AC AN BU CP CQ CS DD DG DY EA EU EZ FX HV IC NH QO RH SU TA TP UK UN US VD XA XB YD YU ZR ZZ".split(" "),
);

const places = [];
for (const [code, name] of Object.entries(STATES)) {
  const file = `state-${name.toLowerCase().replace(/[^a-z]/g, "")}.jpg`;
  places.push({
    slug: `us-${code.toLowerCase()}`,
    name,
    kind: "us-state",
    country: "US",
    art: existsSync(new URL(`../public/assets/${file}`, import.meta.url)) ? `/assets/${file}` : null,
  });
}
const dn = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const countries = [];
for (const a of L) for (const b of L) {
  const code = a + b;
  if (SKIP.has(code)) continue;
  const name = dn.of(code);
  if (!name || name === code) continue;
  countries.push({ slug: code.toLowerCase(), name, kind: "country", country: code, art: null });
}
countries.sort((x, y) => x.name.localeCompare(y.name, "en"));
places.push(...countries);

// Never drop or rename a place that was already published.
const out = new URL("../data/places.json", import.meta.url);
if (existsSync(out)) {
  const old = JSON.parse(readFileSync(out, "utf8")).places;
  for (const p of old) {
    const now = places.find((q) => q.slug === p.slug);
    if (!now) throw new Error(`place ${p.slug} would disappear; places are permanent`);
  }
}
writeFileSync(out, JSON.stringify({
  _warning: "Slugs are stored on printed cards. Never remove or rename one; only add.",
  places,
}, null, 2) + "\n");
console.log(`${places.length} places`);

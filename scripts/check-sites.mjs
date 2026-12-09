// Verify candidate contractor websites before a pitch (docs/outreach-speed-pitch-2026-12.md).
// Actions → Check sites (public repo satellitequotes-uptime), names = path of a JSON file:
//   [{ "name": "Acme Roofing", "match": "acme", "place": "Louisville|KY", "domains": ["acmeroofing.com", …] }]
// For each candidate domain: fetches the homepage (and /contact, /contact-us), checks the
// company word (`match`) and the place (`place`, a regex) appear on the site, lists the
// business emails the site itself shows (mailto: and text), and flags an instant-quote
// tool already on it (Roofle, Roofr, "instant quote"…). Public business details only.
// Research only: nothing is sent or submitted.

import { readFileSync, existsSync } from "node:fs";

const file = process.argv[2] || process.env.BATCH;
if (!file || !existsSync(file)) {
  console.error("Pass the candidates JSON path");
  process.exit(1);
}
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const BAD = /\.(png|jpe?g|gif|webp|svg|css|js)$|sentry|wixpress|example\.|domain\.com|email\.com|yourname|@2x|godaddy|squarespace|wix\.com|sentry\.io/i;
const TOOL = /roofle|roofr\.com|instant (roof )?(quote|estimate)|quote in (\d+ )?seconds|get your (instant )?price|roofquotepro|hover\.to|instantroofer/i;

async function get(url) {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept: "text/html" }, redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const html = (await res.text()).slice(0, 1_500_000);
    return { url: res.url, html };
  } catch {
    return null;
  }
}
function emails(html) {
  const out = new Set();
  for (const m of html.matchAll(/mailto:([^"'?>\s]+)/gi)) out.add(decodeURIComponent(m[1]).toLowerCase());
  const text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<[^>]+>/g, " ");
  for (const m of text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) out.add(m[0].toLowerCase());
  return [...out].filter((e) => !BAD.test(e));
}

const list = JSON.parse(readFileSync(file, "utf8"));
for (const c of list) {
  let hit = false;
  for (const d of c.domains) {
    const home = (await get(`https://${d}`)) || (await get(`https://www.${d}`));
    if (!home) {
      console.log(`${c.name} | ${d} | no site`);
      continue;
    }
    const pages = [home];
    for (const p of ["/contact", "/contact-us", "/about", "/about-us"]) {
      const pg = await get(new URL(p, home.url).toString());
      if (pg) pages.push(pg);
    }
    const all = pages.map((p) => p.html).join("\n");
    const title = (home.html.match(/<title[^>]*>([^<]*)/i)?.[1] || "").trim().slice(0, 70);
    const nameOk = new RegExp(c.match, "i").test(all);
    const placeOk = new RegExp(c.place, "i").test(all);
    const found = emails(all);
    const tool = all.match(TOOL)?.[0] || "";
    console.log(`${c.name} | ${d} → ${new URL(home.url).host} | "${title}" | name:${nameOk ? "yes" : "NO"} place:${placeOk ? "yes" : "NO"} | ${found.join(", ") || "no email"}${tool ? ` | TOOL: ${tool}` : ""}`);
    if (nameOk && placeOk) {
      hit = true;
      break;
    }
  }
  if (!hit) console.log(`${c.name} | NOT CONFIRMED`);
}

// Makes each contractor's own working preview (their logo, colour, phone) on
// www.satellitequotes.com through its public preview maker, for a pitch.
// Usage: node scripts/make-previews.mjs lists/<file>.json
// List: [{ "key", "name", "website", "town", "service"? }]. One call per
// company (the maker allows 20 a day per address). internal: true, so the
// site logs and emails nothing about these. Public business details only.
import { readFileSync } from "node:fs";
const list = JSON.parse(readFileSync(process.argv[2], "utf8"));
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
for (const c of list) {
  try {
    const res = await fetch("https://www.satellitequotes.com/api/preview/self", {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": UA },
      body: JSON.stringify({ website: c.website, make: true, name: c.name, town: c.town, service: c.service || "roofing", internal: true }),
      signal: AbortSignal.timeout(40000)
    });
    const j = await res.json().catch(() => ({ ok: false, error: `http_${res.status}` }));
    const logo = j.found?.logoUrl || j.preview?.logoUrl ? "logo" : "no logo";
    console.log(`${c.key} | ${j.ok ? logo : "FAILED " + j.error} | ${j.url || ""}`);
  } catch (e) {
    console.log(`${c.key} | FAILED ${e.message}`);
  }
}

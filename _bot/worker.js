// NUSTAR stats bot. Runs on Cloudflare at nustarent.com/api/*
// POST /api/e      the site sends one view, play or click (counts only: no names, emails or IPs)
// POST /api/stats  the private stats page (/hq/#key) reads totals with its key
// Lives on Cloudflare as the Worker "nustar-stats" with the D1 database "nustar-stats" bound as DB.
// To change it, edit this file and upload it again (Claude can do this through the Cloudflare connector).

// sha256 of the private key in Wyo's stats link. The key itself is not stored anywhere public.
const KEY_HASH = "c386f9010617be53791058aabceebea774dbbf6cc18fc53675bf5bf4a60ffa3d";

const EVENTS = new Set(["view", "play", "spotify", "apple", "instagram", "tiktok", "youtube", "dm", "vinyl", "email", "form", "gumroad", "link"]);
const DEVICES = new Set(["phone", "tablet", "desktop"]);
const SITE = /^https:\/\/(www\.)?nustarent\.com$/;

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, event TEXT NOT NULL, artist TEXT, item TEXT, page TEXT, source TEXT, device TEXT, country TEXT)",
  "CREATE INDEX IF NOT EXISTS events_ts ON events (ts)"
];
let ready = null;
const setup = (db) => {
  if (!ready) ready = db.batch(SCHEMA.map((s) => db.prepare(s))).catch((e) => { ready = null; throw e; });
  return ready;
};

const clip = (v, n) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);
const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
});
const sha256 = async (text) => {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

async function collect(req, env, body) {
  const origin = req.headers.get("Origin") || "";
  if (origin && !SITE.test(origin)) return new Response(null, { status: 403 });
  if (!EVENTS.has(body.event)) return new Response(null, { status: 400 });
  await env.DB.prepare("INSERT INTO events (ts, event, artist, item, page, source, device, country) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
    .bind(
      Date.now(),
      body.event,
      clip(body.artist, 60),
      clip(body.item, 120),
      clip(body.page, 120),
      body.event === "view" ? clip(body.source, 80) : null,
      DEVICES.has(body.device) ? body.device : null,
      clip(req.cf && req.cf.country, 2)
    )
    .run();
  return new Response(null, { status: 204 });
}

async function stats(env, body) {
  if (typeof body.key !== "string" || (await sha256(body.key)) !== KEY_HASH) return json({ error: "key" }, 403);
  const days = Math.max(1, Math.min(365, Math.round(Number(body.days) || 30)));
  const tz = Math.max(-840, Math.min(840, Math.round(Number(body.tz) || 0))); // minutes behind UTC, like getTimezoneOffset()
  const since = Date.now() - days * 864e5;
  const q = (sql, ...more) => env.DB.prepare(sql).bind(since, ...more);
  const [totals, artists, items, pages, sources, devices, countries, daily, recent] = await env.DB.batch([
    q("SELECT event, COUNT(*) AS n FROM events WHERE ts >= ?1 GROUP BY event"),
    q("SELECT COALESCE(artist, '') AS artist, event, COUNT(*) AS n FROM events WHERE ts >= ?1 GROUP BY 1, 2"),
    q("SELECT COALESCE(artist, '') AS artist, item, event, COUNT(*) AS n FROM events WHERE ts >= ?1 AND item IS NOT NULL AND event <> 'view' GROUP BY 1, 2, 3 ORDER BY n DESC LIMIT 80"),
    q("SELECT page, MAX(item) AS title, COUNT(*) AS n FROM events WHERE ts >= ?1 AND event = 'view' GROUP BY page ORDER BY n DESC LIMIT 25"),
    q("SELECT source, COUNT(*) AS n FROM events WHERE ts >= ?1 AND event = 'view' AND source IS NOT NULL GROUP BY source ORDER BY n DESC LIMIT 15"),
    q("SELECT COALESCE(device, 'unknown') AS device, COUNT(*) AS n FROM events WHERE ts >= ?1 AND event = 'view' GROUP BY 1"),
    q("SELECT country, COUNT(*) AS n FROM events WHERE ts >= ?1 AND event = 'view' AND country IS NOT NULL GROUP BY country ORDER BY n DESC LIMIT 15"),
    q("SELECT date(ts / 1000 - ?2 * 60, 'unixepoch') AS d, SUM(event = 'view') AS views, SUM(event <> 'view') AS taps FROM events WHERE ts >= ?1 GROUP BY d ORDER BY d", tz),
    q("SELECT ts, event, artist, item, page, source, device, country FROM events WHERE ts >= ?1 ORDER BY ts DESC LIMIT 30")
  ]);
  const obj = (rows, k) => Object.fromEntries(rows.results.map((r) => [r[k], r.n]));
  return json({
    days,
    totals: obj(totals, "event"),
    artists: artists.results,
    items: items.results,
    pages: pages.results,
    sources: sources.results,
    devices: obj(devices, "device"),
    countries: countries.results,
    daily: daily.results,
    recent: recent.results
  });
}

export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname.replace(/\/+$/, "");
    if (req.method !== "POST") return new Response("NUSTAR stats bot is running.", { headers: { "Content-Type": "text/plain" } });
    let body;
    try { body = JSON.parse(await req.text()); } catch (e) { return new Response(null, { status: 400 }); }
    if (!body || typeof body !== "object") return new Response(null, { status: 400 });
    await setup(env.DB);
    if (path === "/api/e") return collect(req, env, body);
    if (path === "/api/stats") return stats(env, body);
    return new Response(null, { status: 404 });
  }
};

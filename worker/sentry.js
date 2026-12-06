// Crash reports to Sentry, through Ecrin's server.
//   POST /api/err   the wallet's reports (Sentry "envelopes"): checked, filtered again, and passed on to the Sentry
//                   project in SENTRY_DSN. Sentry sees Cloudflare's address, never the user's.
//   reportServerError(env, err, where)   the server's own unexpected errors (SENTRY_DSN_SERVER, else SENTRY_DSN).
// Cloudflare secrets (Settings → Variables and Secrets): SENTRY_DSN (the wallet's project), SENTRY_DSN_SERVER
// (optional). Without them nothing is sent and /api/err answers 204.
import { scrub, scrubText } from "../extension/src/scrub.js";

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const MAX = 200_000;

/** "https://KEY@o1.ingest.sentry.io/123" → { url of the envelope endpoint, key } (null if it isn't a DSN). */
export function parseDsn(dsn) {
  try { const u = new URL(String(dsn).trim()); const id = u.pathname.replace(/^\/+|\/+$/g, ""); if (!u.username || !/^\d+$/.test(id)) return null;
    return { url: `${u.protocol}//${u.host}/api/${id}/envelope/`, key: u.username, dsn: `${u.protocol}//${u.username}@${u.host}/${id}` }; } catch { return null; }
}

/** A wallet envelope, rebuilt with only error events (each filtered again) and our project's DSN. Null if none. */
export function rebuild(text, dsn) {
  const lines = String(text).split("\n"); const items = [];
  for (let i = 1; i < lines.length; i += 2) {
    if (!lines[i]) continue; let h, p;
    try { h = JSON.parse(lines[i]); p = JSON.parse(lines[i + 1] || "null"); } catch { return null; }
    if (h.type !== "event" || !p) continue; // only error reports: no sessions, replays, attachments or anything else
    if (!/^ecrin-wallet@[\w.-]{1,30}$/.test(p.release || "")) continue;
    const ev = JSON.stringify(scrub(p));
    items.push(JSON.stringify({ type: "event" }), ev);
  }
  if (!items.length) return null;
  let head = {}; try { head = JSON.parse(lines[0]); } catch {}
  return [JSON.stringify({ event_id: /^[0-9a-f]{32}$/.test(head.event_id || "") ? head.event_id : undefined, dsn, sent_at: new Date().toISOString() }), ...items].join("\n") + "\n";
}

export async function handleErr(request, env) {
  if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (request.method !== "POST") return new Response("POST only", { status: 405, headers: CORS });
  const d = parseDsn(env.SENTRY_DSN);
  const text = await request.text();
  if (!d || !text || text.length > MAX) return new Response(null, { status: 204, headers: CORS });
  const body = rebuild(text, d.dsn);
  if (!body) return new Response(null, { status: 204, headers: CORS });
  const r = await fetch(`${d.url}?sentry_key=${encodeURIComponent(d.key)}&sentry_version=7`, { method: "POST", headers: { "Content-Type": "application/x-sentry-envelope" }, body }).catch(() => null);
  return new Response(null, { status: r?.status === 429 ? 429 : 204, headers: CORS });
}

/** The server's own errors: the error and where it happened (the route), nothing from the request. */
export async function reportServerError(env, err, where) {
  const d = parseDsn(env.SENTRY_DSN_SERVER || env.SENTRY_DSN); if (!d) return;
  const id = crypto.randomUUID().replace(/-/g, "");
  const frames = String(err?.stack || "").split("\n").slice(1, 30).reverse().map((l) => { const m = l.match(/at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/); return m ? { function: m[1] || "?", filename: m[2].replace(/^.*\//, "~/"), lineno: +m[3], colno: +m[4], in_app: true } : null; }).filter(Boolean);
  const ev = { event_id: id, timestamp: Date.now() / 1000, platform: "javascript", level: "error", environment: "server", release: "ecrin-server", tags: { route: scrubText(String(where || "")).slice(0, 60) },
    exception: { values: [{ type: scrubText(err?.name || "Error"), value: scrubText(String(err?.message || err)), stacktrace: frames.length ? { frames } : undefined }] } };
  const body = [JSON.stringify({ event_id: id, dsn: d.dsn, sent_at: new Date().toISOString() }), JSON.stringify({ type: "event" }), JSON.stringify(ev)].join("\n") + "\n";
  await fetch(`${d.url}?sentry_key=${encodeURIComponent(d.key)}&sentry_version=7`, { method: "POST", headers: { "Content-Type": "application/x-sentry-envelope" }, body }).catch(() => {});
}

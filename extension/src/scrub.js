// What a crash report may contain: everything private is removed or blanked. Used by the wallet before sending
// (crash.js) and again by Ecrin's server before passing a report to Sentry (worker/sentry.js).
const WORDS = /\b(?:[a-z]{3,8}\s+){7,}[a-z]{3,8}\b/g; // 8 or more short lowercase words in a row: could be a recovery phrase
const RULES = [
  [WORDS, "[words]"],
  [/\b0x[0-9a-fA-F]{8,}\b/g, "[hex]"],
  [/\b(?:bc1|tb1|bcrt1)[02-9ac-hj-np-z]{8,}\b/gi, "[address]"],
  [/\b[0-9a-fA-F]{24,}\b/g, "[hex]"],
  [/\b[1-9A-HJ-NP-Za-km-z]{25,}\b/g, "[address]"], // Solana, Bitcoin, Tron, XRP (base58): also catches keys
  [/\b[A-Za-z0-9+/]{40,}={0,2}/g, "[data]"], // base64 (a PSBT, a signed transaction)
  [/\b\d+[.,]\d+\b/g, "[n]"], // amounts
  [/\b\d{5,}\b/g, "[n]"], // big numbers (amounts in units, ids)
  [/https?:\/\/[^\s"')]+/g, (u) => { try { return new URL(u).origin + "/…"; } catch { return "[url]"; } }],
];
/** One string with everything private replaced. */
export const scrubText = (s) => (typeof s === "string" ? RULES.reduce((t, [re, to]) => t.replace(re, to), s).slice(0, 600) : s);
const ROOT_FILE = /^(?:chrome-extension|capacitor|https?):\/\/[^/]+/;

/** A Sentry event with only what's allowed in it (the rest removed or blanked). */
export function scrub(ev) {
  const out = { event_id: ev.event_id, timestamp: ev.timestamp, platform: ev.platform, level: ev.level, release: ev.release, environment: ev.environment, tags: {}, contexts: {} };
  for (const [k, v] of Object.entries(ev.tags || {})) if (["platform", "screen", "mode"].includes(k)) out.tags[k] = scrubText(String(v)).slice(0, 40);
  for (const k of ["browser", "os", "device"]) if (ev.contexts?.[k]) out.contexts[k] = Object.fromEntries(Object.entries(ev.contexts[k]).filter(([n]) => ["name", "version", "family", "model"].includes(n)).map(([n, v]) => [n, scrubText(String(v))]));
  if (ev.message) out.message = scrubText(typeof ev.message === "string" ? ev.message : ev.message.formatted || "");
  if (ev.exception?.values) out.exception = { values: ev.exception.values.slice(0, 4).map((x) => ({
    type: scrubText(x.type), value: scrubText(x.value), mechanism: x.mechanism && { type: x.mechanism.type, handled: x.mechanism.handled },
    stacktrace: x.stacktrace && { frames: (x.stacktrace.frames || []).slice(-40).map((f) => ({ filename: String(f.filename || "").replace(ROOT_FILE, "~"), abs_path: String(f.abs_path || f.filename || "").replace(ROOT_FILE, "app://"), function: f.function, lineno: f.lineno, colno: f.colno, in_app: f.in_app })) },
  })) };
  if (ev.breadcrumbs) out.breadcrumbs = ev.breadcrumbs.filter((b) => b.category === "ui.click" || b.category === "screen").slice(-15).map((b) => ({ category: b.category, timestamp: b.timestamp, message: scrubText(String(b.message || "")).replace(/\[aria-label="[^"]*"\]|\[title="[^"]*"\]|\[alt="[^"]*"\]/g, "") }));
  return out;
}


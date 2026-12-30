// Tests for the emails (worker/email.js). Run: node worker/email.test.mjs
import { emailFrom, emailPage, webPage } from "./email.js";
import { message, messageV2, alertLinks } from "./alerts.js";
import fs from "node:fs";
let passed = 0, failed = 0;
const test = (name, fn) => { try { fn(); passed++; } catch (e) { failed++; console.log("FAIL", name, "\n ", e.message); } };
const ok = (c, m) => { if (!c) throw new Error(m || "expected true"); };
const O = "0x" + "4".repeat(40), now = 1_999_000_000, usdc = { unit: "USDC", decimals: 6 };
const send = (m, links, lang) => { const { subject, ...p } = emailFrom(m.text); return { subject, html: emailPage({ ...p, icon: m.icon || (m.urgent ? "time" : "mail"), kind: m.urgent ? "cancel" : "quiet", button: [links[0].label, links[0].url], second: links[1] && [links[1].label, links[1].url], secondNote: links[1]?.note, unsub: "https://x/u", lang }) }; };
const w = { type: "requested", id: 1, amount: "300000000", asset: usdc, dest: O, readyAt: now + 86400 };

test("an urgent alert: title, line, white Cancel, then Freeze, unsubscribe, not audited", () => {
  const { subject, html } = send(message(w, { net: "arbm", owner: O, now }), alertLinks(w, "arbm", undefined, O));
  ok(subject === "Ecrin · Withdrawal of 300 USDC started", subject); ok(html.includes("300&nbsp;USDC") && html.includes("time.png"));
  ok(/bgcolor="#F7F9FF"[^]*Review withdrawal in Ecrin[^]*blocks the whole Safe[^]*bgcolor="#203565"[^]*Freeze Safe/.test(html)); ok(html.includes("Unsubscribe") && html.includes("Not audited."));
});
test("calm alerts carry the right symbol", () => {
  for (const [e, i] of [[{ type: "cancelled", amount: "1", asset: usdc }, "back"], [{ type: "sent", amount: "1", asset: usdc, dest: O }, "transfer"], [{ type: "changed", kind: "SetDailyLimit", value: null }, "mail"]])
    ok(send(message(e, { net: "arbm", owner: O, now }), [{ label: "Open Ecrin", url: "https://x" }]).html.includes(`/${i}.png`), e.type);
});
test("someone else's Safe keeps the line saying whose", () => {
  const m = messageV2(w, { net: "eth", owner: O, role: "watcher", now }), { subject, title, context } = emailFrom(m.text);
  ok(subject === "Ecrin · A withdrawal was requested", subject); ok(/not yours/.test(context) && !/Ecrin/.test(title));
});
test("every image it uses exists on the site, and nothing Gmail strips", () => {
  const all = ["ecrin", "time", "check", "back", "transfer", "mail", "off", "end"]; for (const f of all) ok(fs.existsSync(new URL(`../app/email/${f}.png`, import.meta.url)), f);
  const { html } = send(message(w, { net: "arbm", owner: O, now }), alertLinks(w, "arbm", undefined, O)); ok(!/<svg|<style|<link|flex|grid/.test(html)); ok(html.length < 100_000, "Gmail clips past 102 KB");
});
test("unsubscribe asks with a form that posts back", () => ok(/<form method="post"[^]*<button[^]*Unsubscribe/.test(webPage({ title: "Stop email alerts?", body: "x", icon: "off", form: "Unsubscribe", lang: "en" }))));
console.log(`${passed} passed, ${failed} failed`); if (failed) process.exit(1);

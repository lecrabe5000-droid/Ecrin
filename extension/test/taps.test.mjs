// A tap made on one screen never presses a button of the next one, and ordinary quick taps always count.
import assert from "node:assert/strict"; import fs from "node:fs";
const { tapBook } = await import("../src/taps.js");
const book = () => { const b = tapBook(); b.open("home"); b.shown("home", 0); return b; };
{ const b = book(); b.down({ x: 50, y: 50, id: 1 }, 1000, 1000); assert.equal(b.late(50, 50, 1010), false, "one tap counts"); }
{ // two taps while the phone is frozen, both noticed before the first one opens a page
  const b = book(); b.down({ x: 50, y: 50, id: 1 }, 1000, 1900); b.down({ x: 51, y: 50, id: 2 }, 1300, 1901); assert.equal(b.late(50, 50, 1902), false); b.open("receive"); b.shown("receive", 1950); assert.equal(b.late(51, 50, 1960), true, "the second one does nothing"); }
{ // the second tap is noticed only after the page was drawn, but was made before it
  const b = book(); b.down({ x: 50, y: 50, id: 1 }, 1000, 1900); assert.equal(b.late(50, 50, 1901), false); b.open("receive"); b.down({ x: 50, y: 50, id: 2 }, 1300, 1905); b.shown("receive", 1940); assert.equal(b.late(50, 50, 1941), true); }
{ // a real tap on the new page, a moment after it appeared
  const b = book(); b.open("receive"); b.shown("receive", 1000); b.down({ x: 50, y: 50, id: 1 }, 1150, 1150); assert.equal(b.late(50, 50, 1160), false); }
{ // a long press that never became a tap doesn't spoil the next real tap at the same place
  const b = book(); b.down({ x: 50, y: 50, id: 1 }, 1000, 1000); b.open("send"); b.shown("send", 1100); b.down({ x: 50, y: 50, id: 2 }, 3000, 3000); assert.equal(b.late(50, 50, 3010), false); }
{ // a press that became a scroll is forgotten; a click with no press behind it (keyboard, screen reader) counts
  const b = book(); b.down({ x: 50, y: 50, id: 1 }, 1000, 1000); b.cancel(1); b.open("send"); assert.equal(b.late(50, 50, 1100), false); assert.equal(b.late(300, 300, 1100), false); }
// Swap has one screen: a tap that says "swap" while another page is open goes through openPanel, which picks it.
const src = fs.readFileSync(new URL("../src/popup.js", import.meta.url), "utf8"), at = src.indexOf('if (p === "swap" && S.panel)'); assert.ok(at > 0 && at < src.indexOf("else if (S.panel && p !== S.panel.p) { pushPanel(p);"));
console.log("ok: a tap only ever presses the screen it was made on");

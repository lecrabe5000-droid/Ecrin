// The end of Home must clear the floating bottom bar, in every built version (the web and phone build adds its own styles
// after popup.css, and once put the small page margin back on Home: the last row stayed hidden behind the bar).
import fs from "node:fs"; import assert from "node:assert";
const at = (f) => new URL(`../../${f}`, import.meta.url);
for (const f of ["app/wallet/wallet.css", "app/wallet-demo/wallet.css", "extension/dist/popup.css"]) {
  const css = fs.readFileSync(at(f), "utf8").replace(/\/\*[^]*?\*\//g, ""), last = [];
  for (const m of css.matchAll(/([^{}]*)\{([^{}]*)\}/g)) if (m[1].split(",").some((x) => x.trim() === ".home")) { const v = /padding-bottom:([^;]*!important)/.exec(m[2]); if (v) last.push(v[1].trim()); }
  assert.match(last.at(-1) || "", /136px/, `${f}: the room under Home is ${last.at(-1)}`);
}
console.log("ok: Home ends above the bottom bar");

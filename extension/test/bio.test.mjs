// Face ID in the phone apps: the phone's own check guards the phrase, older copies move under it, nothing is left behind.
import assert from "node:assert/strict"; import fs from "node:fs";
const OLD = "app.ecrinprotocol.wallet", PH = "one two three";
let plat, st;
const plug = {
  isAvailable: async () => ({ isAvailable: st.on, strongBiometryIsAvailable: st.strong }),
  verifyIdentity: async () => { st.checks++; if (!st.pass) throw Object.assign(new Error("x"), { code: "16" }); },
  setCredentials: async (o) => {
    if (!(o.accessControl > 0)) { st.open[o.server] = o.password; return; }
    if (plat === "android") { st.checks++; if (!st.pass) throw new Error("16"); }
    if (st.cantLock) throw new Error("-50");
    st.locked[o.server] = o.password;
  },
  getCredentials: async ({ server }) => { if (st.asleep || !(server in st.open)) throw new Error("none"); return { password: st.open[server] }; },
  getSecureCredentials: async ({ server }) => { if (!(server in st.locked)) throw Object.assign(new Error("none"), { code: "21" }); st.checks++; if (!st.pass) throw new Error("16"); return { password: st.locked[server] }; },
  isCredentialsSaved: async ({ server }) => ({ isSaved: server in st.open || server in st.locked }),
  deleteCredentials: async ({ server }) => { delete st.open[server]; delete st.locked[server]; },
};
const set = (p, x = {}) => { plat = p; st = { on: true, strong: true, pass: true, open: {}, locked: {}, checks: 0, ...x }; };
globalThis.Capacitor = { isNativePlatform: () => true, getPlatform: () => plat, Plugins: { NativeBiometric: plug } };
Object.defineProperty(globalThis, "navigator", { value: { userAgent: "iPhone" }, configurable: true });
const { bioEnable, bioUnlock, bioForget, bioSettle } = await import("../src/bio.js");
const none = () => { assert.deepEqual(st.open, {}); assert.deepEqual(st.locked, {}); };
for (const p of ["ios", "android"]) {
  set(p); const box = await bioEnable(PH); assert.equal(box.v, 3); assert.equal(st.checks, 1, "one check to turn on");
  assert.deepEqual(st.open, {}, "never an unlocked copy"); assert.equal(await bioUnlock(box), PH); assert.equal(st.checks, 2, "one check to unlock");
  st.pass = false; await assert.rejects(bioUnlock(box), (e) => !e.gone && /cancelled/.test(e.message)); assert.equal((await bioSettle(box))?.v, 3);
  st.locked = {}; await assert.rejects(bioUnlock(box), (e) => e.gone === true, "a new face: password"); assert.equal(await bioSettle(box), null);
  set(p); await bioEnable(PH); await bioForget(); none();
  set(p, { pass: false }); await assert.rejects(bioEnable(PH)); none();
  set(p, { open: { [OLD]: PH } }); assert.equal(await bioSettle(null), null); none(); // left by a wallet removed earlier
  // an older copy: moved, one check, saved before the old one goes
  set(p, { open: { [OLD]: PH } }); let kept = null; const save = async (b) => { assert.equal(st.open[OLD], PH); assert.equal(Object.values(st.locked)[0], PH); kept = b; };
  assert.equal(await bioUnlock({ v: 2, native: true }, save), PH); assert.equal(kept.v, 3); assert.equal(st.checks, 1); assert.deepEqual(st.open, {});
  set(p, { open: { [OLD]: PH }, strong: false }); await assert.rejects(bioUnlock({ v: 2, native: true }), (e) => e.gone); none();
  set(p, { open: { [OLD]: PH }, asleep: true }); await assert.rejects(bioUnlock({ v: 2, native: true }), (e) => !e.gone); assert.equal(st.open[OLD], PH);
  // the app closed right after the move: the old copy goes the next time it opens
  set(p, { open: { [OLD]: PH } }); st.locked[OLD + ".locked"] = PH; assert.equal((await bioSettle({ v: 3, native: true })).v, 3); assert.deepEqual(st.open, {});
}
{ // iPhone: moved as soon as the app opens, with no check and no tap; if it can't be locked, no copy stays
  set("ios", { open: { [OLD]: PH } }); let kept; assert.equal((await bioSettle({ v: 2, native: true }, async (b) => { kept = b; })).v, 3); assert.equal(kept.v, 3); assert.equal(st.checks, 0); assert.deepEqual(st.open, {});
  set("ios", { open: { [OLD]: PH }, cantLock: true }); assert.equal(await bioSettle({ v: 2, native: true }, async () => {}), null); none();
  set("android", { open: { [OLD]: PH }, pass: false }); await assert.rejects(bioUnlock({ v: 2, native: true }), (e) => !e.gone); assert.equal(st.open[OLD], PH); }
// Text from outside never becomes script in the iPhone app.
const sw = (f) => fs.readFileSync(new URL(`../../native/ios/App/App/${f}.swift`, import.meta.url), "utf8");
for (const f of ["SceneDelegate", "AppDelegate"]) for (const m of sw(f).matchAll(/evaluateJavaScript\((.*)/g)) assert.ok(/textScale\(\)/.test(m[1]) && !/\\\((?!EcrinViewController\.textScale\(\))/.test(m[1]), `${f}: ${m[1]}`);
assert.match(sw("SceneDelegate"), /callAsyncJavaScript\(js, arguments: \["link": link\]/);
const pop = fs.readFileSync(new URL("../src/popup.js", import.meta.url), "utf8"); assert.match(pop, /async function forget\(\) \{[^\n]*await bioForget\(\)[^\n]*storage\.local\.clear/);
console.log("ok: the phone guards the phrase, and no copy is left behind");

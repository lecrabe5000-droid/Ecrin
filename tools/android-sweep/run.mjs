// Runs the sweep (steps.mjs) in the Android emulator: starts the app, connects to its WebView over adb (the test build
// turns WebView debugging on), runs each step inside the app, and saves real screenshots of the phone screen.
//   node tools/android-sweep/run.mjs [out-dir]     (adb on PATH, one emulator running with the app installed)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { sweep } from "./steps.mjs";

const OUT = process.argv[2] || "sweep-out", APP = "app.ecrinprotocol.wallet";
mkdirSync(OUT, { recursive: true });
const adb = (...a) => execFileSync("adb", a, { encoding: "utf8" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = async (name) => { writeFileSync(`${OUT}/${name}.png`, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 64 << 20 })); };

// Throwaway recovery words for this run only (test networks; nothing is ever sent to them)
const req = createRequire(new URL("../../extension/package.json", import.meta.url));
const { generateMnemonic } = req("@scure/bip39"), { wordlist } = req("@scure/bip39/wordlists/english");
const words = generateMnemonic(wordlist).split(" ");

// The launch: what shows before the wallet draws (the splash and its colour)
adb("shell", "am", "force-stop", APP);
adb("shell", "am", "start", "-n", `${APP}/.MainActivity`);
for (const [ms, name] of [[300, "a"], [900, "b"], [2500, "c"]]) { await wait(ms); await shot(`00-launch-${name}`); }

// Connect to the app's WebView
let sock;
for (let i = 0; i < 40 && !sock; i++) { sock = adb("shell", "cat", "/proc/net/unix").match(/@(webview_devtools_remote_\d+)/)?.[1]; if (!sock) await wait(500); }
if (!sock) throw new Error("The app's WebView can't be reached (is WebView debugging on in this build?)");
adb("forward", "tcp:9222", `localabstract:${sock}`);
// The app can reload its page (or the WebView can change): every call has a time limit, and a lost connection reconnects.
let ws, id = 0; const pending = new Map(), errors = [];
async function connect() {
  let page;
  for (let i = 0; i < 40 && !page; i++) { page = await fetch("http://127.0.0.1:9222/json").then((r) => r.json()).then((l) => l.find((t) => t.type === "page" && /localhost/.test(t.url)) || l.find((t) => t.type === "page")).catch(() => null); if (!page) await wait(500); }
  if (!page) throw new Error("No page in the app's WebView");
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails?.exception?.description?.split("\n")[0] || d.params.exceptionDetails?.text); };
  ws.onclose = () => { for (const r of pending.values()) r({ lost: true }); pending.clear(); };
  await cdp("Runtime.enable");
  console.log(`connected to ${page.url}`);
}
const cdp = (method, params = {}, ms = 20_000) => new Promise((r) => { const n = ++id; const t = setTimeout(() => { pending.delete(n); r({ lost: true }); }, ms); pending.set(n, (d) => { clearTimeout(t); r(d); }); try { ws.send(JSON.stringify({ id: n, method, params })); } catch { clearTimeout(t); pending.delete(n); r({ lost: true }); } });
await connect();
const ev = async (expression) => {
  for (let i = 0; i < 3; i++) {
    const d = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (d.lost) { console.log("connection lost, reconnecting"); try { ws.close(); } catch {} await wait(1500); await connect().catch((e) => console.log(e.message)); continue; }
    if (d.result?.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description || "evaluate failed");
    return d.result?.result?.value;
  }
  throw new Error("The app stopped answering");
};

const back = async () => { adb("shell", "input", "keyevent", "4"); };
const tap = async (x, y) => { adb("shell", "input", "tap", String(Math.round(x)), String(Math.round(y))); };
const report = await sweep({ ev, shot, wait, words, back, tap, log: (m) => console.log(m) });
report.push(`app still open after the back button: ${adb("shell", "dumpsys", "activity", "activities").includes(`${APP}/.MainActivity`) ? "yes" : "no"}`);
report.push(`script errors: ${errors.length ? [...new Set(errors)].slice(0, 8).join(" / ") : "none"}`);
report.push(`screen: ${adb("shell", "wm", "size").trim()} · density ${adb("shell", "wm", "density").trim()}`);
writeFileSync(`${OUT}/report.txt`, report.join("\n") + "\n");
console.log(report.join("\n"));
ws.close();

// Runs the sweep (steps.mjs) in the Android emulator: starts the app, connects to its WebView over adb (the test build
// turns WebView debugging on), runs each step inside the app, and saves real screenshots of the phone screen.
//   node tools/android-sweep/run.mjs [out-dir]     (adb on PATH, one emulator running with the app installed)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { sweep } from "./steps.mjs";

const OUT = process.argv[2] || "sweep-out", APP = "app.ecrinprotocol.wallet";
mkdirSync(OUT, { recursive: true });
// Every adb call has a time limit: a stuck emulator must fail the run, not hang it for the whole job.
const adb = (...a) => execFileSync("adb", a, { encoding: "utf8", timeout: 30_000 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = () => { try { adb("shell", "am", "broadcast", "-a", "android.intent.action.CLOSE_SYSTEM_DIALOGS"); } catch {} };
const shot = async (name) => { calm(); await wait(300); writeFileSync(`${OUT}/${name}.png`, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 64 << 20, timeout: 30_000 })); };

// Throwaway recovery words for this run only (test networks; nothing is ever sent to them)
const req = createRequire(new URL("../../extension/package.json", import.meta.url));
const { generateMnemonic } = req("@scure/bip39"), { wordlist } = req("@scure/bip39/wordlists/english");
const words = generateMnemonic(wordlist).split(" ");

// The launch: what shows before the wallet draws (the splash and its colour)
adb("shell", "am", "force-stop", APP); adb("logcat", "-c");
adb("shell", "am", "start", "-n", `${APP}/.MainActivity`);
for (const [ms, name] of [[300, "a"], [900, "b"], [2500, "c"]]) { await wait(ms); await shot(`00-launch-${name}`); }

// Connect to the app's WebView
// The app's WebView, found again on every reconnect (if the app restarted, it has a new one)
async function forward() {
  let sock;
  // Ecrin's own WebView: its debug socket carries the app's process id (other apps on the phone have their own)
  for (let i = 0; i < 120 && !sock; i++) {
    let pid = ""; try { pid = adb("shell", "pidof", APP).trim().split(/\s+/)[0]; } catch {}
    if (pid) { const all = [...adb("shell", "cat", "/proc/net/unix").matchAll(/@(webview_devtools_remote_(\d+))/g)]; sock = all.find((m) => m[2] === pid)?.[1]; }
    if (!sock) await wait(500);
  }
  if (!sock) throw new Error("The app's WebView can't be reached (is WebView debugging on in this build?)");
  try { adb("forward", "--remove", "tcp:9222"); } catch {}
  adb("forward", "tcp:9222", `localabstract:${sock}`); return sock;
}
const crashLog = (why) => { try { const l = adb("logcat", "-d", "-b", "crash", "-b", "main", "*:E"); const keep = l.split("\n").filter((x) => /AndroidRuntime|FATAL|ecrinprotocol|chromium|Capacitor|Exception|ANR/.test(x)).slice(-80).join("\n"); writeFileSync(`${OUT}/logcat-${why}.txt`, keep); console.log(`--- Android log (${why}) ---\n${keep.slice(-6000)}`); } catch (e) { console.log("no log", e.message); } };
// The app can reload its page (or the WebView can change): every call has a time limit, and a lost connection reconnects.
let ws, closed = false, id = 0; const pending = new Map(), errors = [];
async function connect() {
  await forward();
  let page;
  for (let i = 0; i < 120 && !page; i++) { page = await fetch("http://127.0.0.1:9222/json").then((r) => r.json()).then((l) => l.find((t) => t.type === "page" && /localhost/.test(t.url)) || l.find((t) => t.type === "page")).catch(() => null); if (!page) await wait(500); }
  if (!page) throw new Error("No page in the app's WebView");
  ws = new WebSocket(page.webSocketDebuggerUrl); closed = false;
  await new Promise((r, j) => { const t = setTimeout(() => j(new Error("The app's page didn't answer the connection")), 15_000); ws.onopen = () => { clearTimeout(t); r(); }; ws.onerror = (e) => { clearTimeout(t); j(e); }; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails?.exception?.description?.split("\n")[0] || d.params.exceptionDetails?.text); };
  ws.onclose = () => { closed = true; for (const r of pending.values()) r({ lost: true }); pending.clear(); };
  await cdp("Runtime.enable");
  console.log(`connected to ${page.url}`);
}
const cdp = (method, params = {}, ms = 20_000) => new Promise((r) => { const n = ++id; const t = setTimeout(() => { pending.delete(n); r({ slow: true }); }, ms); pending.set(n, (d) => { clearTimeout(t); r(d); }); try { ws.send(JSON.stringify({ id: n, method, params })); } catch { clearTimeout(t); pending.delete(n); r({ lost: true }); } });
await connect();
// A slow answer is not a lost app: setting up a wallet does heavy password work, and an emulator without a GPU can take
// a minute. Wait while the connection is open; reconnect only if it really closed.
const ev = async (expression) => {
  for (let i = 0, slow = 0; i < 3; ) {
    const d = await cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, 60_000);
    if (d.slow && !closed && slow < 3) { slow++; console.log(`app busy, waiting (${slow})`); continue; }
    if (d.slow || d.lost) {
      i++; console.log(d.slow ? "app not answering, reconnecting" : "connection lost, reconnecting");
      if (i === 1) { crashLog("lost"); await shot(`lost-${Date.now() % 100000}`).catch(() => {}); try { console.log(`app running: ${adb("shell", "pidof", APP).trim() || "no"}`); } catch { console.log("app running: no"); } }
      try { ws.close(); } catch {} await wait(1500); await connect().catch((e) => console.log(e.message)); continue;
    }
    if (d.result?.exceptionDetails) throw new Error(d.result.exceptionDetails.exception?.description || "evaluate failed");
    return d.result?.result?.value;
  }
  crashLog("gave-up"); throw new Error("The app stopped answering");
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

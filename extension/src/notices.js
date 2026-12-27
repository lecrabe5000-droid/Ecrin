/* In-app notices (Astra's design): one slim pill with a diamond that shows what's happening.
   - A short message ("Contact saved") goes away by itself.
   - A transaction keeps one pill from "Sending" to its result: the words and the diamond change in place.
   - What arrives by itself (a transfer, a result) waits while you type, review or confirm something, then shows.
   - Hidden balances: no amounts, here and for screen readers too. */
const EDGE = "M13 2 24 15 13 28 2 15Z";
const GLYPH = {
  ok: `<path class="nt-ck" pathLength="100" d="M8.7 15.3l3.1 3.1 5.6-6.2"/>`,
  err: `<path d="M13 9.4v6.6"/><path d="M13 20.2h.01"/>`,
  warn: `<path d="M13 9.4v6.6"/><path d="M13 20.2h.01"/>`,
  info: `<path d="M13 14v6.2"/><path d="M13 9.9h.01"/>`,
  ready: `<path d="M13 10.4v4.9l3.1 1.9"/>`,
  run: "",
};
export const diamond = (k = "ok", cls = "") => `<svg class="nt-d d-${k} ${cls}" viewBox="0 0 26 30" aria-hidden="true"><path class="nt-e" d="${EDGE}"/><path class="nt-w" pathLength="100" d="${EDGE}"/><g class="nt-g">${GLYPH[k] || ""}</g></svg>`;
const X = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7 7 17"/></svg>`;
const EASE = "cubic-bezier(.2,.75,.2,1)", OUT = "cubic-bezier(.4,0,1,1)";
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

/** o: { hidden(), t(text), busy() → "" | "type" | "review" | "hold", home() → "" | "low" | "lowp" | "top", label(k) } */
export function createNotices(o) {
  let cur = null, el = null, timer = 0, tuck = 0, poll = 0, queue = [], host = null, live = null, mini = null;
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const anim = (n, frames, duration, easing = EASE) => { if (n?.animate && !still()) return n.animate(frames, { duration, easing }); };
  const title = (i) => o.t(o.hidden() && i.hid ? i.hid : i.title), detail = (i) => (o.hidden() && i.hid ? "" : o.t(i.detail || ""));

  function mount() {
    if (host?.isConnected) return host;
    host = document.createElement("div"); host.id = "ntf";
    live = document.createElement("div"); live.className = "vh"; live.setAttribute("role", "status"); live.setAttribute("aria-live", "polite"); host.append(live);
    (document.querySelector(".device") || document.body).append(host); return host;
  }
  /** Where it sits: over the title of a page, or on Home in the place of the withdrawal line, which comes back after. */
  function place() {
    if (!host) return;
    // you started reviewing or confirming something: what came by itself steps aside, and comes back after
    if (cur?.bg && el && !el.classList.contains("out") && /review|hold/.test(o.busy()) && !document.hidden) { const c = cur; queue.unshift(c); hideEl(); wake(); return; }
    const h = o.home();
    host.classList.toggle("low", h.startsWith("low")); host.classList.toggle("lowp", h === "lowp");
    const on = cur && el && !el.hidden && !el.classList.contains("out") ? h : "";
    if (document.documentElement.dataset.nt !== on) { if (on) document.documentElement.dataset.nt = on; else delete document.documentElement.dataset.nt; }
    drawMini();
  }
  function drawMini() {
    const held = queue.find((i) => i.bg), want = !!held && o.busy() === "review" && !document.querySelector("#panel .pane:last-child .phead > span:last-child > *");
    if (want === !!mini) return;
    if (!want) { mini.remove(); mini = null; return; }
    mini = document.createElement("button"); mini.className = "nt-mini"; mini.type = "button"; mini.setAttribute("aria-label", o.t("View notice")); mini.innerHTML = `${diamond("ok")}<i></i>`;
    mini.addEventListener("click", () => { const i = queue.findIndex((x) => x.bg); if (i >= 0) { const [n] = queue.splice(i, 1); put({ ...n, bg: false, dur: 4000 }); } }); // shown because you asked
    mount().append(mini); anim(mini, [{ opacity: 0, transform: "scale(.6)" }, { opacity: 1, transform: "none" }], 240);
  }

  function fill(i) {
    const run = i.kind === "run", more = queue.filter((q) => q.bg).length, d = detail(i);
    if (!el.querySelector(".nt-m")) el.innerHTML = `<button type="button" class="nt-m"><span class="nt-s"></span><span class="nt-t"></span><em></em></button><button type="button" class="nt-x">${X}</button>`;
    const s = el.querySelector(".nt-s"), was = s.firstElementChild;
    // The diamond stays the same one: its light stops running, then the check is drawn inside it.
    if (i.kind === "copy") s.innerHTML = i.logo || diamond("ok");
    else if (!was?.classList.contains("nt-d")) s.innerHTML = diamond(i.kind);
    else if (!was.classList.contains(`d-${i.kind}`)) { was.setAttribute("class", `nt-d d-${i.kind}`); was.querySelector(".nt-g").innerHTML = GLYPH[i.kind] || ""; }
    el.querySelector(".nt-t").innerHTML = `<b>${esc(title(i))}</b>${i.small ? `<small class="mono" data-notr>${esc(i.small)}</small>` : d ? `<small>${esc(d)}</small>` : ""}`;
    const em = el.querySelector("em"); em.innerHTML = i.kind === "copy" && i.logo ? diamond("ok") : more ? `+${more}` : ""; em.hidden = !em.innerHTML;
    const x = el.querySelector(".nt-x"); x.hidden = !i.x; x.setAttribute("aria-label", o.t("Dismiss"));
    el.className = `nt k-${i.kind}${i.kind === "copy" ? " two" : ""}${d ? " long" : ""}${i.x ? " hx" : ""}`; el.toggleAttribute("aria-busy", run);
    // one line whenever it fits; otherwise the words wrap, never cut
    if (!d && i.kind !== "copy") { const max = Number.parseFloat(getComputedStyle(el).maxWidth) || 320; if (el.offsetWidth >= max - 1 && el.querySelector(".nt-t").scrollWidth > el.querySelector(".nt-t").clientWidth + 1) el.classList.add("wrap"); }
  }
  const say = (i) => { const t = [title(i), i.small ? "" : detail(i)].filter(Boolean).join(". "); if (live && live.textContent !== t) live.textContent = t; };

  function put(i) {
    clearTimeout(timer); clearTimeout(tuck); mount();
    const swap = el?.isConnected && !el.classList.contains("out") && !el.hidden;
    const before = swap ? el.getBoundingClientRect() : null;
    cur = i;
    if (!swap) { if (el && !el.isConnected) el = null; if (el?.classList.contains("out") || !el) { el = document.createElement("div"); bind(el); host.append(el); } el.hidden = false; }
    fill(i); place();
    if (swap) {
      const a = el.getBoundingClientRect(), t = el.querySelector(".nt-t");
      if (Math.abs(a.width - before.width) > 1 || Math.abs(a.height - before.height) > 1) anim(el, [{ width: `${before.width}px`, height: `${before.height}px` }, { width: `${a.width}px`, height: `${a.height}px` }], 260);
      anim(t, [{ opacity: 0.4, transform: "translateY(3px)" }, { opacity: 1, transform: "none" }], 180);
    } else anim(el, [{ opacity: 0, transform: "translate(-50%, -9px) scale(.98)" }, { opacity: 1, transform: "translate(-50%, 0) scale(1)" }], 280);
    say(i);
    if (i.dur) timer = setTimeout(() => leave(i), i.dur);
    // Home with a withdrawal under way: its countdown and Cancel come back after a moment, the result shows when it's in
    else if (host.classList.contains("lowp")) tuck = setTimeout(() => { if (cur === i) hideEl(true); }, 4000);
    return () => leave(i);
  }
  function hideEl(keep) {
    const n = el; if (!n) return; clearTimeout(timer); clearTimeout(tuck);
    n.classList.add("out"); place(); const a = anim(n, [{ opacity: 1, transform: "translate(-50%, 0)" }, { opacity: 0, transform: "translate(-50%, -10px)" }], 220, OUT);
    if (a) { a.onfinish = () => n.remove(); setTimeout(() => n.remove(), 400); } else n.remove();
    el = null; if (!keep) cur = null;
  }
  function leave(i) {
    if (cur !== i) { queue = queue.filter((q) => q !== i); return; }
    const next = pick();
    if (next) { queue = queue.filter((q) => q !== next); return void put(next); } // the next one takes the same pill
    hideEl(); wake();
  }
  /** The next notice that may show now. What was put aside for a short message comes back first. */
  function pick() { const b = o.busy(); return queue.find((i) => !i.bg || !b); }
  function wake() {
    clearTimeout(poll); drawMini(); if (!queue.length) return;
    poll = setTimeout(() => { if (!cur || !el) { const n = pick(); if (n) { queue = queue.filter((q) => q !== n); put(n); } } wake(); }, 350);
  }
  function show(i) {
    if (i.key) { // the same transaction, further along
      const q = queue.findIndex((x) => x.key === i.key); if (q >= 0) { queue[q] = i; if (cur?.key !== i.key) { wake(); return () => leave(i); } queue.splice(q, 1); }
      if (cur?.key === i.key) { if (cur.kind === i.kind && cur.title === i.title && el) return () => leave(i); if (!o.busy()) return put(i); }
    }
    if (i.bg) {
      if (cur && !el) cur = null; // tucked away on Home
      if (o.busy() || (cur && cur.key !== i.key)) { if (cur?.key === i.key) hideEl(); queue.push(i); if (queue.length > 6) queue.shift(); if (cur && el) refresh(); wake(); return () => leave(i); }
      return put(i);
    }
    if (cur && !i.key && cur.kind === i.kind && cur.title === i.title && cur.detail === i.detail && el) { clearTimeout(timer); timer = setTimeout(() => leave(cur), i.dur); const c = cur; return () => leave(c); }
    if (cur?.bg) queue.unshift(cur); // a transaction steps aside for a moment, then comes back
    return put(i);
  }
  function refresh() { if (cur && el) { fill(cur); place(); } }
  function drop(key) { queue = queue.filter((q) => q.key !== key); if (cur?.key === key) { if (el) leave(cur); else cur = null; } }

  function bind(n) {
    let y0 = null, dy = 0, moved = false;
    n.addEventListener("pointerdown", (e) => { y0 = e.clientY; dy = 0; moved = false; });
    n.addEventListener("pointermove", (e) => { if (y0 == null) return; dy = Math.min(0, e.clientY - y0); if (dy < -6 && !moved) { moved = true; n.setPointerCapture?.(e.pointerId); } n.style.transform = `translate(-50%, ${dy}px)`; n.style.opacity = String(Math.max(0.3, 1 + dy / 90)); });
    const up = () => { if (y0 == null) return; y0 = null; n.style.transform = n.style.opacity = ""; if (dy < -22 && cur) { leave(cur); return; } if (dy) anim(n, [{ transform: `translate(-50%, ${dy}px)` }, { transform: "translate(-50%, 0)" }], 180); };
    n.addEventListener("pointerup", up); n.addEventListener("pointercancel", up);
    n.addEventListener("click", (e) => { e.stopPropagation(); if (moved || !cur) return; const i = cur; if (e.target.closest(".nt-x")) return leave(i); leave(i); i.tap?.(); });
  }
  return { show, refresh, place, drop, wake, get current() { return cur; }, get waiting() { return queue.length; } };
}

/** "Copied", in the button itself. One movement: the copy icon folds into a diamond as it slides to its new place, the
 *  check is drawn, and the word crosses over. The button keeps its size, and everything runs on the phone's graphics
 *  chip (only opacity and transform), so nothing stutters. If the screen redraws meanwhile, the button is just itself. */
export function copiedIn(b, { text = "", ms = 1500 } = {}) {
  const ic = b?.querySelector(":scope > svg"); if (!ic) return false;
  const old = b.querySelector(":scope > .cpx");
  const back = () => { b.classList.remove("cp-on"); b._cp = setTimeout(() => { b.querySelector(":scope > .cpx")?.remove(); b.classList.remove("cp"); }, 380); };
  clearTimeout(b._cp);
  if (old && b.classList.contains("cp-on")) { b._cp = setTimeout(back, ms); return true; } // tapped again: stays a little longer
  old?.remove();
  const lab = [...b.children].find((c) => c !== ic && c.tagName === "SPAN"), ov = document.createElement("span");
  ov.className = "cpx pre"; ov.setAttribute("aria-hidden", "true"); ov.innerHTML = `${diamond("ok")}${text && lab ? `<span>${esc(text)}</span>` : ""}`;
  b.classList.add("cp"); b.append(ov);
  const f = ic.getBoundingClientRect(), t = ov.firstElementChild.getBoundingClientRect(), dx = f.left + f.width / 2 - (t.left + t.width / 2);
  b.style.setProperty("--cpx", `${dx.toFixed(1)}px`); void b.offsetWidth; ov.classList.remove("pre"); void b.offsetWidth;
  b.classList.add("cp-on"); b._cp = setTimeout(back, ms); return true;
}

// Preview landing: a film of the Ecrin Safe that plays with the scroll (frames rendered by tools/seat3d),
// the page colour that changes behind it, and the words that come and go. Nothing plays by itself.
(() => {
  const N = 210, still = matchMedia("(prefers-reduced-motion: reduce)").matches, phone = matchMedia("(max-width: 860px)").matches;
  const pad = (i) => String(i).padStart(3, "0");
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const film = document.querySelector("[data-film]"), cv = document.querySelector("[data-canvas]"), g = cv.getContext("2d");
  const beats = [...document.querySelectorAll("[data-beat]")].map((el) => ({ el, r: el.dataset.beat.split(",").map(Number) }));
  const counts = [...document.querySelectorAll("[data-count]")].map((el) => ({ el, r: el.dataset.count.split(",").map(Number) }));
  const stage = document.querySelector(".stage"), giant = document.querySelector("[data-giant]"), prog = document.querySelector("[data-prog]"), root = document.documentElement;

  // ---- frames: the light set first (everything playable fast), then the sharp set, nearest the current frame first
  const lo = new Array(N), hi = new Array(N), xl = new Array(N);
  const load = (set, dir, i) => new Promise((res) => { const im = new Image(); im.decoding = "async"; im.onload = () => { set[i] = im; res(); if (Math.abs(i - Math.round(cur)) < 2) draw(true); }; im.onerror = res; im.src = `/preview/seat/${dir}/f-${pad(i)}.webp?v=12`; });
  const queue = async (set, dir, order, par = 6) => { let k = 0; await Promise.all(Array.from({ length: par }, async () => { while (k < order.length) await load(set, dir, order[k++]); })); };
  const around = (c) => Array.from({ length: N }, (_, i) => i).sort((a, b) => Math.abs(a - c) - Math.abs(b - c));
  // desktop: every sharp frame, nearest first. Phones (sharp screens): only the sharp frames around where you are,
  // fetched as you move, so the whole film never has to come down over mobile data
  const near = new Set();
  const nearby = (set = hi, dir = "hi") => { const c = Math.round(cur); for (let i = Math.max(0, c - 10); i <= Math.min(N - 1, c + 14); i++) if (!set[i] && !near.has(dir + i)) { near.add(dir + i); load(set, dir, i); } };
  // phones: every frame is kept compressed (small); only the frames near the playhead are decoded, off the main
  // thread, straight to the canvas's own size, and released as you move on. Holding the whole film decoded would
  // take around a gigabyte on a phone, and the browser would keep throwing frames out and decoding them mid-scroll.
  const PB = phone && typeof createImageBitmap === "function";
  const blobs = new Array(N), sharp = new Array(N), bmps = new Map(), busy = new Set();
  let lastDir = 1;
  const fetchBlob = (url) => fetch(url).then((r) => (r.ok ? r.blob() : null)).catch(() => null);
  async function bitmap(blob) { const w = cv.width || 512;
    try { return await createImageBitmap(blob, { resizeWidth: w, resizeHeight: w, resizeQuality: "high" }); } catch (e) { return createImageBitmap(blob); } }
  async function decodeInto(map, key, blob, tag) { const id = (map === bmps ? "f" : "l") + key; if (busy.has(id) || busy.size > 3) return; busy.add(id);
    try { const b = await bitmap(blob); b.tag = tag; b.w = cv.width; const old = map.get(key); map.set(key, b); if (old) old.close?.(); if (map === bmps && Math.abs(key - Math.round(cur)) < 2) draw(true); } catch (e) {}
    busy.delete(id); }
  // keep decoded: a few frames behind, more ahead in the direction of travel; the sharp version once it is in
  function keepNear() { const c = Math.round(cur), ahead = lastDir > 0, lo0 = Math.max(0, c - (ahead ? 4 : 12)), hi0 = Math.min(N - 1, c + (ahead ? 12 : 4));
    const order = []; for (let d = 0; d <= 12; d++) for (const i of [c + d * lastDir, c - d * lastDir]) if (i >= lo0 && i <= hi0 && !order.includes(i)) order.push(i);
    for (const i of order) { const src = sharp[i] || blobs[i], tag = sharp[i] ? "hi" : "lo", have = bmps.get(i); if (src && (!have || have.w !== cv.width || (tag === "hi" && have.tag !== "hi"))) decodeInto(bmps, i, src, tag); }
    for (const [i, b] of bmps) if (i < c - 16 || i > c + 16) { b.close?.(); bmps.delete(i); } }
  // big sharp desktop screens: the extra-sharp set too, around where you are (the whole set would be heavy)
  const wantXl = () => !phone && size * dpr > 1700;
  // phones: one download queue that always serves where you are first. Each free slot takes, in order: the light
  // frames around the playhead (more ahead in the direction of travel), then their sharp versions on sharp screens,
  // then the resting loop of the scene you're in, then the rest of the film. A fast scroll never waits behind
  // frames far away, and a loop never crowds out the film. A failed download is tried again a few seconds later.
  const jobs = new Set(), failed = new Map(), hiScreen = (devicePixelRatio || 1) > 1.5;
  let pumping = 0;
  const free = (id) => !jobs.has(id) && !((failed.get(id) || 0) > performance.now());
  function nextJob() {
    const c = Math.round(cur), dir = lastDir || 1;
    for (let d = 0; d <= 24; d++) for (const i of [c + d * dir, c - d * dir]) if (i >= 0 && i < N && (d <= 12 || i - c === d * dir) && blobs[i] === undefined && free("lo" + i)) return ["lo" + i, `/preview/seat/lo/f-${pad(i)}.webp?v=12`, (b) => { blobs[i] = b; }];
    if (hiScreen) for (let d = 0; d <= 12; d++) for (const i of [c + d * dir, c - d * dir]) if (i >= 0 && i < N && d <= (i - c === d * dir ? 12 : 6) && !sharp[i] && blobs[i] !== undefined && free("hi" + i)) return ["hi" + i, `/preview/seat/hi/f-${pad(i)}.webp?v=12`, (b) => { if (b) sharp[i] = b; }];
    const L = typeof LOOPS === "undefined" ? null : LOOPS.reduce((a, l) => (l.blobs && Math.abs(cur - l.at) < 40 && (!a || Math.abs(cur - l.at) < Math.abs(cur - a.at)) ? l : a), null);
    if (L) for (let k = 0; k < L.n; k++) if (L.blobs[k] === undefined && free(L.dir + k)) return [L.dir + k, `/preview/seat/${L.dir}/lo/f-${pad(k)}.webp?v=4`, (b) => { if (L.blobs[k] === undefined) { L.blobs[k] = b; L.got++; } }];
    for (let d = 0; d < N; d++) for (const i of [c + d * dir, c - d * dir]) if (i >= 0 && i < N && blobs[i] === undefined && free("lo" + i)) return ["lo" + i, `/preview/seat/lo/f-${pad(i)}.webp?v=12`, (b) => { blobs[i] = b; }];
    return null;
  }
  function pump() {
    while (pumping < 4) { const job = nextJob(); if (!job) return; const [id, url, done] = job; jobs.add(id); pumping++;
      fetchBlob(url).then((b) => { if (b) done(b); else failed.set(id, performance.now() + 3000); }).finally(() => { jobs.delete(id); pumping--; pump(); }); } }
  if (PB) setTimeout(pump, 0);
  else (async () => { await load(lo, "lo", 0);
    // desktop: the sharp frames of the opening scene come before the rest of the light set, so the first
    // thing anyone sees is sharp (the light set only covers fast scrubbing until the sharp one is in)
    if (!phone) { const c = Math.round(cur); await queue(hi, "hi", around(c).slice(0, 24), 6); }
    await queue(lo, "lo", around(0).slice(1));
    if (!phone) { queue(hi, "hi", around(Math.round(cur)).filter((i) => !hi[i]), 4);
      // the frames where each scene rests come first, so every scene lands sharp
      if (wantXl()) for (const { r } of beats) { const c = Math.round(Math.min(1, r[1] > 1 ? 1 : r[0] <= 0 ? 0 : (r[0] + r[1]) / 2) * (N - 1)); for (let i = Math.max(0, c - 1); i <= Math.min(N - 1, c + 1); i++) if (!near.has("xl" + i)) { near.add("xl" + i); load(xl, "xl", i); } }
      setInterval(() => { if (wantXl()) nearby(xl, "xl"); }, 400); } else if ((devicePixelRatio || 1) > 1.5) { nearby(); setInterval(() => nearby(), 400); } })();

  // ---- the page colour through the film (light → ice → Ecrin blue → night)
  // light → ice → Ecrin blue → warm amber night → graphite → night
  const STOPS = [[0, [238, 240, 245]], [0.1, [228, 234, 251]], [0.27, [228, 234, 251]], [0.31, [24, 44, 168]], [0.45, [24, 44, 168]], [0.5, [44, 26, 12]], [0.61, [44, 26, 12]], [0.65, [30, 33, 40]], [0.78, [30, 33, 40]], [0.82, [11, 13, 20]], [1, [11, 13, 20]]];
  // the studio light behind the tile, in each scene's own colour: [colour, strength]
  const SPOTS = [[0, [255, 255, 255, 0.95]], [0.1, [255, 255, 255, 0.85]], [0.27, [255, 255, 255, 0.85]], [0.31, [120, 150, 255, 0.62]], [0.45, [120, 150, 255, 0.62]], [0.5, [255, 168, 80, 0.32]], [0.61, [255, 168, 80, 0.32]], [0.65, [170, 182, 210, 0.22]], [0.78, [170, 182, 210, 0.22]], [0.82, [80, 110, 255, 0.22]], [1, [80, 110, 255, 0.22]]];
  const lerpStops = (L, p) => { for (let i = 1; i < L.length; i++) if (p <= L[i][0]) { const [a, ca] = L[i - 1], [b, cb] = L[i], k = (p - a) / Math.max(1e-6, b - a); return ca.map((v, j) => v + (cb[j] - v) * k); } return L[L.length - 1][1]; };
  const colourAt = (p) => lerpStops(STOPS, p).map(Math.round);
  const FR = document.documentElement.lang === "fr";
  const WORDS = FR ? [[0, "ECRIN"], [0.11, "PAUSE"], [0.29, "ANNULE"], [0.48, "NUIT"], [0.63, "VERROU"], [0.8, "TOUT"]] : [[0, "ECRIN"], [0.11, "WAIT"], [0.29, "CANCEL"], [0.48, "SLEEP"], [0.63, "LOCKED"], [0.8, "EVERY"]];
  let lastDark = null, lastWord = "", lastBg = "";
  const wash = document.querySelector(".wash");
  const paint = (p) => {
    // a change of scene: the new colour spreads out from the Safe in a soft circle (small shifts of tone just blend)
    let i = 1; while (i < STOPS.length - 1 && p > STOPS[i][0]) i++;
    const [a0, ca] = STOPS[i - 1], [b0, cb] = STOPS[i], gapC = Math.hypot(ca[0] - cb[0], ca[1] - cb[1], ca[2] - cb[2]);
    let base = colourAt(p), eff = base, R = 0;
    if (!still && gapC > 60 && p > a0 && p < b0) { const k0 = clamp((p - a0) / (b0 - a0)), k = k0 < 0.5 ? 4 * k0 ** 3 : 1 - Math.pow(-2 * k0 + 2, 3) / 2, W = innerWidth, H = stage.clientHeight || innerHeight;
      const far = Math.max(Math.hypot(objX, objY), Math.hypot(W - objX, objY), Math.hypot(objX, H - objY), Math.hypot(W - objX, H - objY)) + 140;
      R = k * far; base = ca; eff = R > Math.hypot(objX - logoC[0], objY - logoC[1]) + 70 ? cb : ca;
      put(wash, "background", `radial-gradient(circle at ${objX.toFixed(0)}px ${objY.toFixed(0)}px, rgb(${cb}) ${Math.max(0, R - 140).toFixed(0)}px, rgba(${cb},0) ${R.toFixed(0)}px)`); put(wash, "opacity", "1"); }
    else put(wash, "opacity", "0");
    const [r, gg, b] = eff, L = (0.2126 * r + 0.7152 * gg + 0.0722 * b) / 255, dark = L < 0.45;
    const bg = `rgb(${base.join(",")})`; if (bg !== lastBg) { lastBg = bg; root.style.background = bg; document.body.style.background = bg; }
    put(root, "--bg", `rgb(${eff.join(",")})`);
    const [sr, sg, sb, sa] = lerpStops(SPOTS, p); put(stage, "--spot", `${Math.round(sr)},${Math.round(sg)},${Math.round(sb)}`); put(stage, "--spotA", sa.toFixed(2));
    if (dark !== lastDark) { lastDark = dark; root.classList.toggle("dark", dark);
      root.style.setProperty("--ink", dark ? "#f4f1ea" : "#0b0d14"); root.style.setProperty("--soft", dark ? "rgba(244,241,234,.7)" : "rgba(11,13,20,.62)");
      root.style.setProperty("--line", dark ? "rgba(244,241,234,.22)" : "rgba(11,13,20,.12)"); root.style.setProperty("--giant", dark ? "rgba(255,255,255,.07)" : "rgba(11,13,20,.055)"); root.style.setProperty("--giantS", dark ? "rgba(255,255,255,.14)" : "rgba(11,13,20,.1)");
      root.style.color = dark ? "#f4f1ea" : "#0b0d14"; document.querySelector('meta[name="theme-color"]').content = bg; }
    const w = [...WORDS].reverse().find(([a]) => p >= a)[1]; if (w !== lastWord) { lastWord = w; roll(w); }
  };
  // the giant word changes letter by letter: the old one rolls away, the new one rolls in after it (downwards when
  // you scroll back)
  function roll(w) {
    const dir = lastDir >= 0 ? 1 : -1, now = [...giant.children].filter((e) => !e.classList.contains("out"));
    giant.querySelectorAll(".out").forEach((e) => e.remove()); if (!giant.children.length) giant.textContent = "";
    const nw = document.createElement("span"); nw.className = "gw"; for (const ch of w) { const l = document.createElement("i"); l.textContent = ch; nw.append(l); } giant.append(nw);
    if (still || !now.length || !nw.animate) { now.forEach((e) => e.remove()); return; }
    for (const o of now) { o.classList.add("out"); const ls = [...o.children];
      ls.forEach((l, i) => l.animate([{ translate: "0 0", opacity: 1 }, { translate: `0 ${-dir * 0.7}em`, opacity: 0 }], { duration: 460, delay: i * 26, easing: "cubic-bezier(.55,0,.8,.3)", fill: "forwards" }));
      setTimeout(() => o.remove(), 470 + ls.length * 26); }
    [...nw.children].forEach((l, i) => l.animate([{ translate: `0 ${dir * 0.7}em`, opacity: 0 }, { translate: "0 0", opacity: 1 }], { duration: 820, delay: 120 + i * 40, easing: "cubic-bezier(.16,1,.3,1)", fill: "backwards" }));
  }

  // ---- drawing: between two frames, blended, so slow scrolling stays smooth
  let cur = 0, target = 0, size = 0, dpr = 1, drawn = -1;
  // phones: each scene's 3D gets all the height its own words leave, centred in it, as big as that scene's
  // composition allows (the hero's loose coins sit well inside the frame; the coin rows reach its edges), and the
  // film glides between those placements as you scroll. The frame's soft transparent edges may tuck under the words.
  // where each resting scene actually sits in its square frame [left, top, right, bottom], measured from the frames'
  // transparency (with a little room for the resting loops' motion), in the beats' order
  const BOX = [[0.1, 0.165, 0.9, 0.74], [0.1, 0.27, 0.9, 0.67], [0.075, 0.3, 0.925, 0.65], [0.05, 0.06, 0.935, 0.84], [0.15, 0.12, 0.85, 0.8], [0.1, 0.21, 0.9, 0.79]];
  let fits = [];
  const fitAt = (p) => { if (!fits.length) return null; const qs = fits.map((f) => f.q); if (p <= qs[0]) return fits[0];
    for (let i = 1; i < fits.length; i++) if (p <= qs[i]) { const a = fits[i - 1], b = fits[i], k0 = (p - a.q) / (b.q - a.q), k = k0 * k0 * (3 - 2 * k0); return { s: a.s + (b.s - a.s) * k, cy: a.cy + (b.cy - a.cy) * k }; }
    return fits[fits.length - 1]; };
  // the scene (not the whole square) fills the room its words leave: kept 12 px from the screen's sides and clear
  // of the words, and centred in that room
  const phoneFit = () => { const navH = 64, h = stage.clientHeight || innerHeight;
    fits = beats.map(({ el, r }, i) => { const [x0, y0, x1, y1] = BOX[i] || [0.08, 0.08, 0.92, 0.92], avail = Math.max(200, h - navH - el.offsetHeight - 26);
      const q = i === 0 ? 0 : r[1] > 1 ? 1 : (r[0] + r[1]) / 2;
      const s = Math.max(240, Math.min((innerWidth / 2 - 12) / Math.max(0.5 - x0, x1 - 0.5), avail / (y1 - y0)));
      return { q, s, cy: navH + avail / 2 + (0.5 - (y0 + y1) / 2) * s }; });
    return Math.max(...fits.map((f) => f.s)); };
  // placed with transforms only (the GPU moves and scales it; nothing is laid out again)
  let giantShift = 0;
  const placePhone = (p) => { const f = fitAt(p); if (!f) return; put(cv, "translate", `-50% ${(f.cy - size / 2).toFixed(1)}px`); put(cv, "scale", (f.s / size).toFixed(4));
    giantShift = f.cy - innerWidth * 0.124; };
  const resize = () => { dpr = Math.min(phone ? 1.75 : 2, devicePixelRatio || 1); size = Math.round(phone ? phoneFit() : Math.min(innerHeight * 1.08, innerWidth * 0.68)); cv.style.setProperty("--cv", size + "px"); cv.width = cv.height = Math.round(size * dpr); measure(); memo.clear(); lastP = -1; if (phone) placePhone(scroll()); else deskFit(); measureFx(); drawn = -1; draw(true); };
  function pick(i) { if (PB) { const b = bmps.get(i); if (b) return b; for (let d = 1; d < 8; d++) { const x = bmps.get(i - d) || bmps.get(i + d); if (x) return x; } return null; }
    return (wantXl() && xl[i]) || hi[i] || lo[i]; }
  // layers are mixed exactly ("lighter" adds the weighted images, weights summing to 1): no thickened edges or ghost
  // halos where two frames overlap, as plain stacking would give
  function mixDraw(layers) {
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = PB ? "low" : "high"; g.clearRect(0, 0, cv.width, cv.height);
    let first = true;
    for (const [img, w] of layers) { if (!img || w < 0.004 || !img.width) continue; g.globalAlpha = Math.min(1, w); g.globalCompositeOperation = first ? "source-over" : "lighter"; g.drawImage(img, 0, 0, cv.width, cv.height); first = false; }
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }
  function draw(force) {
    const f = clamp(cur, 0, N - 1), i = Math.floor(f), k = f - i, key = Math.round(f * 40);
    if (!force && !live && key === drawn) return; drawn = key;
    const a = pick(i), b0 = pick(Math.min(N - 1, i + 1)), b = b0 === a ? null : b0; if (!a) { drawn = -1; return; }
    const fw = 1 - liveA, layers = b && k > 0.01 ? [[a, (1 - k) * fw], [b, k * fw]] : [[a, fw]];
    if (live && liveA > 0) { const t = ((performance.now() - liveStart) / 1000) * live.fps % live.n, j = Math.floor(t), kk = t - j;
      const fa = loopFrame(live, j), fb = loopFrame(live, (j + 1) % live.n);
      // a loop frame not decoded yet: show the film's own frame instead of nothing
      if (!fa) { layers[0][1] += liveA; } else layers.push([fa, (1 - kk) * liveA], [fb === fa ? null : fb, kk * liveA]); }
    mixDraw(layers);
  }

  // ---- resting loops: where a scene comes to rest, it stays alive (rendered loops that start on the resting frame
  // itself and repeat without a seam); fetched only as you come near, played only once complete
  const LOOPS = [[0, "hero"], [41, "delay"], [80, "cancel"], [117, "sleep"], [149, "lock"], [209, "every"]].map(([at, name]) => ({ at, dir: "loop-" + name, n: 108, fps: 24 })).map((L) => ({ ...L, frames: new Array(L.n), got: 0, asked: false }));
  let live = null, liveA = 0, liveStart = 0, idleSince = 0, lastTarget = -1, lastT = 0;
  const loopSet = () => (wantXl() ? "xl" : !phone || (devicePixelRatio || 1) > 1.5 ? "hi" : "lo");
  function ask(L) { if (L.asked) return; L.asked = true; const set = PB ? "lo" : loopSet();
    if (PB) { L.blobs = new Array(L.n); L.bm = new Map(); pump(); return; }
    for (let i = 0; i < L.n; i++) { const im = new Image(); im.decoding = "async"; im.onload = () => { L.frames[i] = im; L.got++; }; im.onerror = () => { L.got++; }; im.src = `/preview/seat/${L.dir}/${set}/f-${pad(i)}.webp?v=4`; } }
  // phones: the loop's next frames decoded just ahead of time, the played ones released; a frame not ready yet
  // holds the last one rather than stalling
  function loopFrame(L, j) { if (!PB) { for (let d = 0; d < L.n; d++) { const f = L.frames[(j - d + L.n) % L.n]; if (f) return f; } return null; } // not there yet: hold the latest frame
    for (let d = 0; d < 10; d++) { const k = (j + d) % L.n; if (!L.bm.has(k) && L.blobs[k]) decodeInto(L.bm, k, L.blobs[k], "lo"); }
    for (const [k, b] of L.bm) { const back = (j - k + L.n) % L.n; if (back > 2 && back < L.n - 10) { b.close?.(); L.bm.delete(k); } }
    for (let d = 0; d < 6; d++) { const b = L.bm.get((j - d + L.n) % L.n); if (b) return b; } return null; }
  function loops(now) {
    const dt = Math.min(100, now - (lastT || now)); lastT = now;
    if (Math.abs(target - lastTarget) > 0.001) { lastTarget = target; idleSince = now; }
    const L = still ? null : LOOPS.reduce((a, l) => (Math.abs(cur - l.at) < 40 && (!a || Math.abs(cur - l.at) < Math.abs(cur - a.at)) ? l : a), null); if (L) ask(L);
    // the next scenes' loops start downloading early, so a scene is alive the moment you reach it
    if (!still && !PB) for (const l of LOOPS) if (Math.abs(cur - l.at) < 90) ask(l);
    if (PB && L && L.got === L.n && !live) loopFrame(L, 0);
    // a loop may start once its first two seconds are in (the rest keeps arriving while it plays)
    const head = (l) => { if (PB) return l.got === l.n; let k = l.c || 0; while (k < l.n && l.frames[k]) k++; l.c = k; return k >= Math.min(l.n, 48); };
    const rest = L && head(L) && (!PB || L.bm.has(0)) && Math.abs(target - L.at) < 0.03 && Math.abs(cur - L.at) < 0.03 && now - idleSince > 140;
    // it starts on the resting frame itself, so it can come in at once; leaving, it fades back into the film
    if (rest && !live) { live = L; liveStart = now; liveA = 1; }
    if (live && !(rest && live === L)) { liveA -= dt / 240; if (liveA <= 0) { if (PB) { for (const b of live.bm.values()) b.close?.(); live.bm.clear(); } live = null; liveA = 0; draw(true); } }
  }

  // ---- the words: each beat fades and rises in its own stretch of the film
  const fade = (p, [a, b]) => { const e = 0.035; return clamp(Math.min((p - a) / e, (b - p) / e)); };
  // the film's position, measured once per resize (reading layout every frame, after writing styles, forces the
  // browser to lay the page out again each time)
  let filmTop = 0, filmSpan = 1;
  const outroEl = film.querySelector(".outro-m"); let outroH = 0;
  const measure = () => { outroH = outroEl ? outroEl.offsetHeight : 0; filmTop = film.offsetTop; filmSpan = Math.max(1, film.offsetHeight - outroH - (stage.clientHeight || innerHeight)); };
  // the ending, after the last scene: 0 → 1 over the extra stretch where the stage stays pinned
  const outroQ = () => (outroH ? clamp((scrollY - filmTop - filmSpan) / outroH) : 0);
  const scroll = () => clamp((scrollY - filmTop) / filmSpan);
  // style writes only when a value really changes
  const memo = new Map(), put = (el, prop, v) => { const k = el, m = memo.get(k) || {}; if (m[prop] === v) return; m[prop] = v; memo.set(k, m); if (prop[0] === "-") el.style.setProperty(prop, v); else if (prop === "textContent" || prop === "className") el[prop] = v; else el.style[prop] = v; };
  let lastP = -1, lastSY = -1, lastFT = 0;
  const frame = () => { try { step(); } catch (e) { console.warn(e); } requestAnimationFrame(frame); };
  const step = () => {
    const now = performance.now(), dt = Math.min(50, Math.max(1, now - (lastFT || now - 16.7))); lastFT = now;
    const sy = scrollY, p = scroll(), oq = outroQ(); target = p * (N - 1);
    if (target !== cur) lastDir = target > cur ? 1 : -1;
    if (PB) { keepNear(); pump(); }
    const tilting = tiltStep(dt);
    // still and nothing playing: nothing to do this frame
    if (p === lastP && sy === lastSY && cur === target && !live && !tilting && !(glider && glider.busy())) { loops(now); if (glider) glider.tick(); return; }
    lastP = p; lastSY = sy;
    // desktop: the smooth scroller already eases, so the film follows it exactly (one motion, not two layered);
    // phones: the same easing whatever the screen's refresh rate (60 or 120 Hz)
    cur += (target - cur) * (still || glider ? 1 : 1 - Math.pow(0.78, dt / 16.7)); if (Math.abs(target - cur) < 0.01) cur = target;
    loops(now); draw(false); place(p, oq); paint(p); renderBeats(p, oq); renderCounts(p); renderOutro(oq); renderRead();
    // the giant word drifts slowly within its scene, and a touch against the tilt (depth)
    const wStart = [...WORDS].reverse().find(([a]) => p >= a)[0]; put(giant, "--gy", (-(p - wStart) * 520 + (phone ? giantShift : 0)).toFixed(0)); put(giant, "--gx", (-tiltY * 2.2).toFixed(1));
    if (prog) put(prog, "scale", `1 ${p.toFixed(3)}`);
    if (glider) glider.tick();
  };

  // ---- smooth wheel on desktop, native scroll on phones
  let glider = null;
  if (!still && !phone && globalThis.Lenis && !/[?&]nolenis\b/.test(location.search)) { const lenis = new Lenis({ lerp: 0.12 }); const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    // one flick, one scene: each wheel gesture (or arrow key) plays the change to the next scene as one eased glide
    // and rests there. The trackpad's leftover momentum is swallowed, so a swipe never skips a scene. Past the last
    // scene the page scrolls freely into the reading section.
    const rests = [0, ...beats.slice(1).map(({ r }) => Math.min(1, r[1] > 1 ? 1 : (r[0] + r[1]) / 2))].map((q) => Math.round(q * (N - 1)) / (N - 1));
    const span = () => filmSpan, restY = (q) => film.offsetTop + q * span();
    const pNow = () => clamp((lenis.scroll - film.offsetTop) / span());
    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) * 0.5 + (0.5 - 0.5 * Math.cos(Math.PI * t)) * 0.5;
    let gliding = false, glideEnd = 0, lastWheel = 0, lastAbs = 0, armed = true, lastY = -1, movedAt = 0, held = false;
    const go = (q, dur = 1.1) => { gliding = true; lenis.scrollTo(restY(q), { duration: dur, easing: ease, lock: true, force: true, onComplete: () => { gliding = false; glideEnd = movedAt = performance.now(); } }); };
    const step = (dir) => { const p = pNow(), q = dir > 0 ? rests.find((x) => x > p + 0.004) : [...rests].reverse().find((x) => x < p - 0.004); if (q !== undefined) go(q); };
    const inFilm = (dir) => { const y = lenis.scroll, end = restY(1); return dir > 0 ? y < end - 2 : y <= end + 2; };
    addEventListener("wheel", (e) => {
      if (e.ctrlKey) return;
      const d = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : 0; if (!d) return;
      const now = performance.now(), a = Math.abs(d);
      // a new gesture: a pause in the wheel, or a fresh swipe much stronger than the fading momentum
      const fresh = now - lastWheel > 300 || (!gliding && a > 20 && a > lastAbs * 2);
      lastWheel = now; lastAbs = a; if (fresh) armed = true;
      // outside the film the page scrolls freely, except the leftover momentum of a swipe that just played a scene
      if (!inFilm(Math.sign(d)) && (armed || !(gliding || now - glideEnd < 900))) return;
      e.preventDefault(); e.stopPropagation();
      if (gliding || !armed || !inFilm(Math.sign(d))) return; armed = false; step(Math.sign(d));
    }, { capture: true, passive: false });
    addEventListener("keydown", (e) => {
      const t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key, dir = k === "ArrowDown" || k === "PageDown" || (k === " " && !e.shiftKey) ? 1 : k === "ArrowUp" || k === "PageUp" || (k === " " && e.shiftKey) ? -1 : 0;
      if (!dir || (k === " " && t && /^(BUTTON|A|SUMMARY)$/.test(t.tagName)) || !inFilm(dir)) return;
      e.preventDefault(); if (!gliding) step(dir);
    });
    addEventListener("mousedown", () => { held = true; }); addEventListener("mouseup", () => { held = false; movedAt = performance.now(); });
    // wherever the page comes to rest inside the film (the scrollbar, a link), it settles on the nearest scene
    glider = { busy: () => gliding || performance.now() - movedAt < 400, tick() { const now = performance.now(), y = lenis.scroll;
      if (Math.abs(y - lastY) > 0.5) { lastY = y; movedAt = now; return; }
      if (gliding || held || now - movedAt < 280 || now - lastWheel < 280) return;
      // stopped half way through the ending: back to the last scene, or on to where the Safe has landed
      if (y > restY(1) + 2) { const q = (y - restY(1)) / Math.max(1, outroH); if (q < 0.3) go(1, 0.9); else if (q < 0.72) { gliding = true; lenis.scrollTo(restY(1) + 0.72 * outroH, { duration: 0.9, easing: ease, lock: true, force: true, onComplete: () => { gliding = false; glideEnd = movedAt = performance.now(); } }); } return; }
      if (y >= restY(1) - 2) return;
      const p = pNow(), q = rests.reduce((b, x) => (Math.abs(x - p) < Math.abs(b - p) ? x : b), 0);
      if (Math.abs(q - p) * span() > 3) go(q, 0.8); } };
    document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener("click", (e) => { const t = document.querySelector(a.getAttribute("href")); if (!t) return; e.preventDefault();
      const i = beats.findIndex((x) => x.el === t); if (i >= 0) go(rests[i], 1.4); else lenis.scrollTo(t, { duration: 1.6 }); })); }
  // phones: the address bar sliding in and out changes the height; only a real change of width resizes the film
  let lastW = innerWidth, lastH = innerHeight;
  addEventListener("resize", () => { if (phone && innerWidth === lastW && Math.abs(innerHeight - lastH) < 160) return; lastW = innerWidth; lastH = innerHeight; resize(); });

  // phones: one flick, one scene, gently. Only once the page has come to rest by itself (finger lifted, momentum
  // over) does it glide the short way to the nearest scene; a touch stops the glide at once. Nothing ever fights a
  // scroll in motion, and the reading section below scrolls freely.
  if (phone && !still) { const rests = [0, ...beats.slice(1).map(({ r }) => Math.min(1, (r[0] + Math.min(1, r[1])) / 2 + (r[1] > 1 ? 0.08 : 0)))];
    let touching = false, tmr = 0;
    const settle = () => { if (touching) return; const y = scrollY, end = filmTop + filmSpan; let ty = null;
      if (y > end + 2) { const q = (y - end) / Math.max(1, outroH); if (q < 0.3) ty = end; else if (q < 0.72) ty = end + 0.72 * outroH; }
      else if (y >= filmTop - 2) { const p = (y - filmTop) / filmSpan, q = rests.reduce((b, x) => (Math.abs(x - p) < Math.abs(b - p) ? x : b), 0); ty = filmTop + q * filmSpan; }
      if (ty !== null && Math.abs(ty - y) > 2) scrollTo({ top: Math.round(ty), behavior: "smooth" }); };
    const arm = () => { clearTimeout(tmr); tmr = setTimeout(settle, 220); };
    addEventListener("touchstart", () => { touching = true; clearTimeout(tmr); }, { passive: true });
    for (const ev of ["touchend", "touchcancel"]) addEventListener(ev, () => { touching = false; arm(); }, { passive: true });
    addEventListener("scroll", () => { if (!touching) arm(); }, { passive: true }); }
  // the hero's live chip: a withdrawal counting down; Cancel shows what happens (the money stays), then it starts over
  const chip = document.querySelector("[data-live]");
  if (chip) { const text = chip.querySelector("[data-live-text]"), t0 = Date.now(), two = (n) => String(n).padStart(2, "0"); let paused = false;
    const show = () => { const b = text.querySelector("b"); if (paused || !b) return; const left = 86399 - (Math.floor((Date.now() - t0) / 1000) % 86400);
      b.textContent = `${two(Math.floor(left / 3600))}:${two(Math.floor(left / 60) % 60)}:${two(left % 60)}`; };
    show(); setInterval(show, 1000);
    chip.querySelector("[data-live-cancel]").addEventListener("click", (e) => { flyHome(e.currentTarget); paused = true; chip.classList.add("done"); text.textContent = FR ? "Annulé. L'argent reste." : "Cancelled. The money stays.";
      setTimeout(() => { text.innerHTML = FR ? "Sort de votre Safe dans <b></b>" : "Leaving your Safe in <b></b>"; chip.classList.remove("done"); paused = false; show(); }, 2600); }); }
  // the lock's date: a month from today, written the way people say it
  const ld = document.querySelector("[data-lockdate]"); if (ld) ld.textContent = new Date(Date.now() + 30 * 864e5).toLocaleDateString(FR ? "fr-CA" : "en-US", { month: "long", day: "numeric" });

  // ---- the words, like film titles: each heading's words rise out of a mask one after another and the lines
  // around them come in out of a soft blur. Leaving, everything carries on upwards in the same order; scrolling
  // back plays it all in reverse (each state is a pure function of the scroll, so it can never get out of step)
  const E = 0.05, ease3 = (t) => 1 - Math.pow(1 - t, 3);
  function splitWords(el) { for (const n of [...el.childNodes]) {
    if (n.nodeType === 3) { const frag = document.createDocumentFragment();
      for (const t of n.textContent.split(/(\s+)/)) { if (!t) continue; if (/^\s+$/.test(t)) { frag.append(t); continue; }
        const m = document.createElement("span"), w = document.createElement("span"); m.className = "wm"; w.className = "wi"; w.textContent = t; m.append(w); frag.append(m); }
      n.replaceWith(frag); }
    else if (n.nodeType === 1 && n.tagName !== "BR") splitWords(n); } }
  const partsOf = (el) => { const out = [];
    for (const c of el.children) { if (/^H[12]$/.test(c.tagName)) { c.setAttribute("aria-label", c.textContent.replace(/\s+/g, " ").trim()); splitWords(c); c.querySelectorAll(".wi").forEach((w) => out.push({ el: w, w: 1 })); }
      else if (getComputedStyle(c).display !== "none") out.push({ el: c, w: 0 }); }
    return out; };
  const showParts = (parts, k, dir) => { const n = parts.length, sg = Math.min(0.085, 0.5 / Math.max(1, n - 1)), span = 1 - (n - 1) * sg;
    parts.forEach((pt, i) => { const t = ease3(clamp((k - (dir > 0 ? i : n - 1 - i) * sg) / span)), u = 1 - t;
      if (pt.w) { put(pt.el, "translate", u < 0.001 ? "none" : `0 ${(u * dir * 118).toFixed(2)}%`); }
      else { put(pt.el, "opacity", t.toFixed(3)); put(pt.el, "translate", u < 0.001 ? "none" : `0 ${(u * dir * 20).toFixed(1)}px`); put(pt.el, "filter", u < 0.01 ? "none" : `blur(${(u * 9).toFixed(1)}px)`); } }); };
  for (const b of beats) b.parts = partsOf(b.el);
  function renderBeats(p, oq) {
    for (const b of beats) { const { el, r, parts } = b;
      const inK = r[0] <= 0 ? 1 : clamp((p - r[0]) / E), outK = r[1] > 1 ? clamp(1 - oq / 0.26) : clamp((r[1] - p) / E), vis = Math.min(inK, outK);
      put(el, "visibility", vis > 0 ? "visible" : "hidden"); put(el, "className", el.className.replace(/ ?\bon\b/g, "") + (vis > 0.5 ? " on" : ""));
      if (still) { put(el, "opacity", (vis * vis * (3 - 2 * vis)).toFixed(2)); continue; }
      put(el, "opacity", vis > 0 ? "1" : "0"); if (vis <= 0) continue;
      if (inK < 1) showParts(parts, inK, 1); else showParts(parts, outK, -1); } }

  // ---- numbers that roll like an odometer: each digit is a strip turning, the tens carried as the units pass 9
  const odo = counts.map(({ el, r }) => { const digits = String(Math.max(r[0], r[1])).length; el.innerHTML = "<span style=\"display:inline-block;font:inherit;letter-spacing:inherit;margin:0\">0</span>"; const dw = el.firstChild.getBoundingClientRect().width;
    el.textContent = ""; el.classList.add("odo"); el.setAttribute("aria-label", String(r[1])); const cols = [];
    for (let j = digits - 1; j >= 0; j--) { const c = document.createElement("span"), st = document.createElement("span"); c.className = "od"; st.className = "ods"; c.setAttribute("aria-hidden", "true");
      st.innerHTML = "01234567890".split("").map((d) => `<i>${d}</i>`).join(""); c.append(st); el.append(c); cols.push({ j, c, st }); }
    if (dw) el.style.setProperty("--dw", dw + "px"); return { r, cols }; });
  function renderCounts(p) { for (const { r, cols } of odo) { const [from, to, a, b] = r, k = clamp((p - a) / (b - a)), v = from + (to - from) * (still ? k : 1 - Math.pow(1 - k, 3));
    for (const { j, c, st } of cols) { const P = 10 ** j, whole = Math.floor(v / P + 1e-9) % 10, carry = j === 0 ? v - Math.floor(v + 1e-9) : Math.max(0, (v % P) - (P - 1)), pos = whole + carry;
      put(st, "translate", `0 ${(-pos * 100 / 11).toFixed(3)}%`); if (j > 0) { const show = clamp(v - (P - 1)); put(c, "--k", show.toFixed(3)); } } } }

  // ---- where the Safe sits. Desktop: beside each scene's words, never over them. For each scene's resting frames
  // (and its resting loop), the left and right edge of what is drawn in 24 bands from top to bottom, so the words
  // are cleared exactly where they share height with the object; if there isn't room, the object gets smaller.
  const BANDS = [[[-1,-1,-1,-1,0.329,0.329,0.338,0.246,0.229,0.233,0.242,0.125,0.117,0.121,0.238,0.238,0.242,0.446,-1,-1,-1,-1,-1,-1],[-1,-1,-1,-1,0.675,0.688,0.688,0.783,0.792,0.646,0.871,0.879,0.879,0.858,0.754,0.758,0.75,0.512,-1,-1,-1,-1,-1,-1]],[[-1,-1,-1,-1,-1,-1,0.333,0.217,0.196,0.196,0.112,0.112,0.183,0.183,0.212,0.321,-1,-1,-1,-1,-1,-1,-1,-1],[-1,-1,-1,-1,-1,-1,0.667,0.754,0.775,0.875,0.883,0.854,0.842,0.838,0.683,0.683,-1,-1,-1,-1,-1,-1,-1,-1]],[[-1,-1,-1,-1,-1,-1,-1,0.354,0.342,0.196,0.192,0.104,0.083,0.083,0.096,0.358,-1,-1,-1,-1,-1,-1,-1,-1],[-1,-1,-1,-1,-1,-1,-1,0.646,0.754,0.808,0.808,0.908,0.917,0.917,0.883,0.625,-1,-1,-1,-1,-1,-1,-1,-1]],[[-1,-1,-1,-1,0.662,0.629,0.342,0.321,0.321,0.321,0.321,0.325,0.325,0.325,0.325,0.333,0.104,0.067,0.067,0.071,0.175,-1,-1,-1],[-1,-1,-1,-1,0.775,0.808,0.817,0.817,0.804,0.754,0.683,0.683,0.679,0.679,0.679,0.675,0.912,0.933,0.933,0.929,0.704,-1,-1,-1]],[[-1,-1,0.462,0.433,0.433,0.25,0.25,0.25,0.262,0.171,0.162,0.167,0.179,0.246,0.212,0.212,0.217,0.371,0.371,0.383,-1,-1,-1,-1],[-1,-1,0.504,0.533,0.721,0.725,0.725,0.796,0.829,0.829,0.829,0.762,0.792,0.804,0.804,0.796,0.662,0.662,0.662,0.454,-1,-1,-1,-1]],[[-1,-1,-1,-1,-1,0.346,0.342,0.342,0.342,0.342,0.342,0.346,0.346,0.358,-1,0.75,0.117,0.112,0.112,0.221,-1,-1,-1,-1],[-1,-1,-1,-1,-1,0.662,0.667,0.662,0.662,0.662,0.662,0.662,0.662,0.658,-1,0.767,0.888,0.888,0.883,0.512,-1,-1,-1,-1]]];
  const NB = 24;
  let dfits = [], objX = innerWidth / 2, objY = innerHeight / 2, objS = 1, logoC = [30, 34];
  function deskFit() { const W = innerWidth, H = stage.clientHeight || innerHeight, navB = 78, edge = 24, gap = 36;
    dfits = beats.map(({ el, r }, i) => {
      const q = i === 0 ? 0 : r[1] > 1 ? 1 : (r[0] + r[1]) / 2, [L, R] = BANDS[i] || BANDS[0], t = el.getBoundingClientRect();
      const base = W * (i === 0 ? 0.21 : i === 2 ? 0 : i === BANDS.length - 1 ? 0.12 : 0.17);
      const rows = L.map((l, j) => (l < 0 ? null : { j, l, r: R[j] })).filter(Boolean), top = Math.min(...rows.map((x) => x.j)) / NB, bot = (Math.max(...rows.map((x) => x.j)) + 1) / NB;
      let last = null;
      for (let s = 1; s >= 0.6; s -= 0.02) { const z = size * s;
        if (el.classList.contains("b3")) { // the centred scene: its words sit below the object
          const dy = Math.min(0, t.top - gap * 0.6 - (H / 2 + (bot - 0.5) * z)); last = { q, cx: 0, dy, s }; if (H / 2 + dy + (top - 0.5) * z >= navB) return last; continue; }
        let need = -Infinity, right = -Infinity;
        for (const x of rows) { const y0 = H / 2 + (x.j / NB - 0.5) * z, y1 = y0 + z / NB; right = Math.max(right, x.r);
          if (y1 > t.top - 14 && y0 < t.bottom + 14) need = Math.max(need, t.right + gap - W / 2 - (x.l - 0.5) * z); }
        const cx = Math.max(base, need); last = { q, cx, dy: 0, s }; if (W / 2 + cx + (right - 0.5) * z <= W - edge) return last; }
      return last; });
    const ic = document.querySelector(".brand svg")?.getBoundingClientRect(); if (ic) logoC = [ic.left + ic.width / 2, ic.top + ic.height / 2]; }
  // between two scenes the object glides from one place to the next while neither scene's words are in the way
  const deskAt = (p) => { if (!dfits.length) return { cx: 0, dy: 0, s: 1 };
    for (let i = 0; i < dfits.length - 1; i++) { const a = beats[i].r[1] - E * 0.4, b = beats[i + 1].r[0] + E * 0.4;
      if (p <= a) return dfits[i];
      if (p < b) { const k0 = (p - a) / (b - a), k = k0 * k0 * k0 * (k0 * (k0 * 6 - 15) + 10), A = dfits[i], B = dfits[i + 1]; return { cx: A.cx + (B.cx - A.cx) * k, dy: A.dy + (B.dy - A.dy) * k, s: A.s + (B.s - A.s) * k }; } }
    return dfits[dfits.length - 1]; };
  // the Safe's own centre in the frames (the hero's and the last scene's), as a share of the square
  const SAFE_HERO = 0.44, SAFE_END = 0.4, SAFE_W = 0.32;
  function place(p, oq) {
    const W = innerWidth, H = stage.clientHeight || innerHeight;
    if (phone) { placePhone(p); const f = fitAt(p); objX = W / 2; objY = f ? f.cy : H / 2; objS = f ? f.s / size : 1; }
    else { const f = deskAt(p); objX = W / 2 + f.cx; objY = H / 2 + f.dy; objS = f.s;
      put(stage, "--cx", f.cx.toFixed(1) + "px"); put(cv, "translate", `-50% calc(-50% + ${f.dy.toFixed(1)}px)`); put(cv, "scale", f.s.toFixed(4)); }
    // the ending: the Safe shrinks and flies up into the logo in the top bar, and the logo takes it in
    let tf = "", op = 1;
    if (oq > 0 && size) {
      if (still) op = 1 - clamp(oq / 0.4);
      else { const f0 = clamp((oq - 0.06) / 0.52), f = f0 < 0.5 ? 4 * f0 ** 3 : 1 - Math.pow(-2 * f0 + 2, 3) / 2;
        const k = 1 + (Math.min(1, 26 / (SAFE_W * size * objS)) - 1) * f, px = objX, py = objY + (SAFE_END - 0.5) * size * objS;
        const dx = px + (logoC[0] - px) * f - objX - k * (px - objX), dy = py + (logoC[1] - py) * f - objY - k * (py - objY) - Math.sin(Math.PI * f) * 30;
        tf = `translate(${(dx / objS).toFixed(1)}px, ${(dy / objS).toFixed(1)}px) scale(${k.toFixed(4)}) `; op = 1 - clamp((f0 - 0.86) / 0.14); } }
    put(cv, "opacity", op.toFixed(3));
    if (Math.abs(tiltX) + Math.abs(tiltY) > 0.01) tf += `perspective(1400px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
    put(cv, "transform", tf || "none"); }

  // ---- the end of the film: the last scene's words leave upwards (above), the scene's light and giant word fade,
  // the logo takes the Safe in with a little pulse, and "Everything about Ecrin" rises in from below
  const studio = document.querySelector(".studio"), giantBox = document.querySelector(".giant"), brandIc = document.querySelector(".brand svg");
  function renderOutro(q) {
    put(giantBox, "opacity", (1 - clamp(q / 0.3)).toFixed(3)); put(studio, "opacity", (1 - clamp((q - 0.1) / 0.5)).toFixed(3));
    if (prog) put(prog.parentNode, "opacity", (1 - clamp(q / 0.2)).toFixed(3));
    if (brandIc) { const b = still ? 0 : clamp((q - 0.5) / 0.22), pulse = Math.sin(Math.PI * b); put(brandIc, "scale", (1 + 0.22 * pulse).toFixed(3)); put(brandIc, "filter", pulse > 0.01 ? `drop-shadow(0 0 ${(pulse * 14).toFixed(1)}px rgba(110,140,255,${(pulse * 0.9).toFixed(2)}))` : "none"); } }
  const rh = document.querySelector(".read-head"), rhParts = rh ? partsOf(rh) : []; let rhTop = 0, rhK = -1;
  function renderRead() { if (!rh || still) return; const H = innerHeight, top = rhTop - scrollY, k = clamp((H * 0.96 - top) / (H * 0.34)); if (k === rhK) return; rhK = k; showParts(rhParts, k, 1); }
  const measureFx = () => { if (rh) rhTop = rh.getBoundingClientRect().top + scrollY; };

  // ---- the Safe leans toward you: the mouse on a computer, the way you hold the phone on a phone
  let tiltX = 0, tiltY = 0, tgtX = 0, tgtY = 0;
  function tiltStep(dt) { if (still) return false; const k = 1 - Math.pow(0.9, dt / 16.7); tiltX += (tgtX - tiltX) * k; tiltY += (tgtY - tiltY) * k;
    if (Math.abs(tgtX - tiltX) + Math.abs(tgtY - tiltY) < 0.005) { tiltX = tgtX; tiltY = tgtY; return false; } return true; }
  if (!still) {
    if (!phone) { addEventListener("pointermove", (e) => { if (e.pointerType !== "mouse") return; tgtY = clamp((e.clientX - objX) / (innerWidth / 2), -1, 1) * 7; tgtX = -clamp((e.clientY - objY) / (innerHeight / 2), -1, 1) * 5; }, { passive: true });
      document.documentElement.addEventListener("mouseleave", () => { tgtX = tgtY = 0; }); }
    else { const DOE = globalThis.DeviceOrientationEvent; let b0 = null, g0 = null;
      // the phone's resting angle is followed slowly, so only the turn of the wrist tilts it, never the way you hold it
      const onOri = (e) => { if (e.beta == null || e.gamma == null) return; if (b0 === null) { b0 = e.beta; g0 = e.gamma; } b0 += (e.beta - b0) * 0.015; g0 += (e.gamma - g0) * 0.015;
        tgtY = clamp((e.gamma - g0) / 18, -1, 1) * 8; tgtX = clamp(-(e.beta - b0) / 18, -1, 1) * 6; };
      if (DOE && typeof DOE.requestPermission === "function") { // iPhone: motion needs a yes, asked on the first tap on the page itself
        const ask = (e) => { if (e.target.closest && e.target.closest("a,button,summary,input")) return;
          DOE.requestPermission().then((s) => { removeEventListener("touchend", ask); if (s === "granted") addEventListener("deviceorientation", onOri); }).catch(() => {}); };
        addEventListener("touchend", ask, { passive: true }); }
      else if (DOE) addEventListener("deviceorientation", onOri); } }

  // ---- Cancel on the hero's live chip: the coins that were leaving fly back into the Safe
  let logos = null; const getLogos = () => (logos ||= fetch("/preview/logos.json?v=1").then((r) => r.json()).catch(() => []));
  let logoList = []; if (!still) setTimeout(() => getLogos().then((l) => { logoList = Array.isArray(l) ? l : []; }), 2500);
  function flyHome(btn) {
    if (still || !document.body.animate) return; const a = btn.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    const bx = objX, by = objY + (SAFE_HERO - 0.5) * size * objS, n = 7, mine = logoList.slice(0, n), dur = 1400;
    for (let i = 0; i < n; i++) { const d = document.createElement("i"); d.className = "fly"; d.setAttribute("aria-hidden", "true"); if (mine[i]) d.innerHTML = mine[i][1]; document.body.append(d);
      const ang = (-160 + (i / (n - 1)) * 140) * Math.PI / 180, rr = 46 + (i % 3) * 16, mx = ax + Math.cos(ang) * rr, my = ay + Math.sin(ang) * rr - 26;
      // out of the button, then along a curve into the Safe (sampled, so the path bends while one easing runs it)
      const cx0 = (mx + bx) / 2 + (i - 3) * 22, cy0 = Math.min(my, by) - 90 - (i % 2) * 40, kf = [{ transform: `translate(${ax}px,${ay}px) translate(-50%,-50%) scale(.2)`, opacity: 0, offset: 0 }, { transform: `translate(${mx}px,${my}px) translate(-50%,-50%) scale(1)`, opacity: 1, offset: 0.26 }];
      for (let k = 1; k <= 12; k++) { const t = k / 12, x = (1 - t) ** 2 * mx + 2 * (1 - t) * t * cx0 + t * t * bx, y = (1 - t) ** 2 * my + 2 * (1 - t) * t * cy0 + t * t * by;
        kf.push({ transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${(1 - 0.72 * t * t).toFixed(3)})`, opacity: t > 0.86 ? (1 - (t - 0.86) / 0.14).toFixed(2) : 1, offset: 0.26 + 0.74 * t }); }
      d.animate(kf, { duration: dur, delay: i * 50, easing: "cubic-bezier(.4,0,.2,1)", fill: "both" }).onfinish = () => d.remove(); }
    setTimeout(() => { const pg = document.createElement("i"); pg.className = "ping"; pg.style.left = bx + "px"; pg.style.top = by + "px"; document.body.append(pg);
      pg.animate([{ scale: 0.25, opacity: 0.75 }, { scale: 2.6, opacity: 0 }], { duration: 900, easing: "cubic-bezier(.16,1,.3,1)" }).onfinish = () => pg.remove();
      cv.animate([{ filter: "brightness(1)" }, { filter: "brightness(1.16)", offset: 0.25 }, { filter: "brightness(1)" }], { duration: 900, easing: "ease-out" }); }, dur * 0.93 + (n - 1) * 50);
  }

  resize(); requestAnimationFrame(frame);

  // ---- read everything: the subjects and their chapters, kept in /preview/read.html
  const list = document.querySelector("[data-read]");
  if (list) fetch("/preview/read.html?v=1", { credentials: "omit" }).then((r) => r.text()).then((html) => {
    const doc = new DOMParser().parseFromString(html, "text/html"), arts = [...doc.querySelectorAll("article.subj")];
    if (!arts.length) return;
    list.innerHTML = arts.map((a, i) => {
      const title = a.querySelector("h3")?.textContent || "", line = a.dataset.line || "", body = a.querySelector(".chapters")?.innerHTML || "";
      return `<details class="r" id="learn-${a.id}"><summary><span class="n mono">${String(i + 1).padStart(2, "0")}</span><b>${title}</b><span class="line">${line}</span><i class="pm" aria-hidden="true"></i></summary><div class="body">${body}</div></details>`;
    }).join("");
    // an old link to a subject (/#subject) opens that subject here
    const hit = location.hash && document.getElementById("learn-" + location.hash.slice(1));
    if (hit) { hit.open = true; hit.scrollIntoView(); }
  }).catch(() => {});
})();

// Past the film, the top bar gets a frosted backing so the reading list never runs under the logo and button.
(() => {
  const nav = document.querySelector("[data-nav]"), read = document.querySelector(".read"); if (!nav || !read) return;
  let t = 0; const set = () => { t = 0; nav.classList.toggle("solid", read.getBoundingClientRect().top < nav.offsetHeight + 8); };
  addEventListener("scroll", () => { if (!t) t = requestAnimationFrame(set); }, { passive: true }); set();
})();

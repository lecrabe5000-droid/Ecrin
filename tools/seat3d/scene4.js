// "Self-custody, with a seatbelt": the scroll film for the preview landing, rendered offline into frames
// (tools/seat3d/render.cjs). Transparent background, so the page can change colour behind it section by section.
// The cast: the Ecrin mark as a solid glossy tile (a 3D app icon), real network coins, and a text band.
// window.seat.frame(t): t from 0 (top of the page) to 1 (end of the film). Returns a PNG data URL.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const Q = new URLSearchParams(location.search), S = Number(Q.get("s") || 1080);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(S, S); renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.0; // keeps Ecrin blue blue (ACES drifts it to purple)
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.append(renderer.domElement);

// ---- a bright, soft studio (what the gloss reflects) ----
const studio = new THREE.Scene(); studio.background = new THREE.Color(0x0c0f1a);
const soft = (w, h, x, y, z, ry, rx, k, tint = [1, 1, 1]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint[0] * k, tint[1] * k, tint[2] * k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); studio.add(m); };
{ const dome = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.24, 0.3), side: THREE.BackSide })); studio.add(dome); }
soft(14, 5, 0, 8, 1, 0, Math.PI / 2, 10);            // large top softbox
soft(2.4, 10, -8, 1, 3, Math.PI / 2, 0, 7);           // left strip: the long highlight on the tile's edge
soft(2.4, 10, 8, 1, 2, -Math.PI / 2, 0, 5, [0.75, 0.82, 1]);
soft(10, 4, 0, 1, 10, Math.PI, 0, 2.6);               // front fill
soft(8, 4, 0, 2, -9, 0, 0, 3, [0.45, 0.58, 1]);        // cool back light
const pmrem = new THREE.PMREMGenerator(renderer);
const scene = new THREE.Scene(); scene.environment = pmrem.fromScene(studio, 0.03).texture;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3, 8, 6); key.castShadow = true;
key.shadow.mapSize.set(4096, 4096); key.shadow.radius = 22; key.shadow.bias = -0.0005; Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(key);
const rimL = new THREE.DirectionalLight(0xa9bbff, 1.1); rimL.position.set(-5, 2, -4); scene.add(rimL);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.1 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -2.05; floor.receiveShadow = true; scene.add(floor);

// ---- the tile: Ecrin blue, deep gloss, the white Ecrin mark (diamond outline and gem) raised on its face ----
const blue = new THREE.MeshPhysicalMaterial({ color: 0x1f4bff, metalness: 0.15, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.75 });
const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, metalness: 0.15, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.1 });
const crystal = new THREE.MeshPhysicalMaterial({ color: 0xe9eeff, metalness: 0.25, roughness: 0.04, flatShading: true, clearcoat: 1, iridescence: 0.7, iridescenceIOR: 1.45, envMapIntensity: 2.4 });
const tile = new THREE.Group(); scene.add(tile);
const TW = 2.3, TD = 0.56;
{
  const body = new THREE.Mesh(new RoundedBoxGeometry(TW, TW, TD, 12, 0.58), blue); body.castShadow = body.receiveShadow = true; tile.add(body);
  // the Ecrin mark on its face, exactly the logo: a white diamond outline (rounded corners, like the logo's round line
  // joins), raised a little, with the white gem at its centre. Proportions from brand/logo.svg (30 units = the tile).
  const U = TW / 30, A = 7.7 * U, B = 9.09 * U, SW = 1.7 * U;
  const D = (A * B) / Math.hypot(A, B); // centre to each edge
  const kite = (t) => { const f = (D + t) / D; return [[0, B * f], [A * f, 0], [0, -B * f], [-A * f, 0]]; };
  const rounded = (pts, r, hole) => { // a polygon with round corners (quadratic curves through each corner)
    const sh = hole ? new THREE.Path() : new THREE.Shape(), n = pts.length, P = hole ? [...pts].reverse() : pts;
    const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    for (let i = 0; i < n; i++) { const c = P[i], prev = P[(i + n - 1) % n], next = P[(i + 1) % n];
      const la = Math.hypot(c[0] - prev[0], c[1] - prev[1]), lb = Math.hypot(next[0] - c[0], next[1] - c[1]);
      const a = lerp(c, prev, Math.min(0.45, r / la)), b = lerp(c, next, Math.min(0.45, r / lb));
      if (i === 0) sh.moveTo(...a); else sh.lineTo(...a); sh.quadraticCurveTo(c[0], c[1], ...b); }
    sh.closePath(); return sh; };
  const ring = rounded(kite(SW / 2), SW * 0.9); ring.holes.push(rounded(kite(-SW / 2), SW * 0.25, true));
  const white = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.05, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.1 });
  const line = new THREE.Mesh(new THREE.ExtrudeGeometry(ring, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.012, bevelSegments: 5, curveSegments: 24 }), white);
  line.position.z = TD / 2 - 0.006; line.castShadow = true; tile.add(line);
  // the gem: the logo's solid centre as a small cut stone (a kite girdle, a flat table, a short pavilion), in white
  const gemGeo = (() => {
    const r = 3.23 * U, k = 0.5, hT = 0.1, hP = 0.05, O = [[0, r * 1.18, 0], [r, 0, 0], [0, -r * 1.18, 0], [-r, 0, 0]], T = O.map(([x, y]) => [x * k, y * k, hT]), Bt = [0, 0, -hP], v = [];
    const tri = (a, b, c) => v.push(...a, ...b, ...c);
    for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; tri(O[i], O[n], T[i]); tri(O[n], T[n], T[i]); tri(O[n], O[i], Bt); }
    tri(T[0], T[1], T[2]); tri(T[0], T[2], T[3]);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g;
  })();
  const gemMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.1, roughness: 0.1, flatShading: true, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.18, iridescenceIOR: 1.35, envMapIntensity: 1.25, side: THREE.DoubleSide });
  const d = new THREE.Mesh(gemGeo, gemMat); d.position.z = TD / 2 + 0.02; d.castShadow = true; tile.add(d);
  tile.userData.diamond = d;
}

// ===================== THE MOMENT: one coin leaves the Safe, time holds it, Cancel brings it home =====================
// Restrained and exact: the blue Safe, one coin, a machined timer ring, hairlines of light. Every move means something.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const out = (x) => 1 - Math.pow(1 - x, 3);
const mix = (a, b, k) => a + (b - a) * k;
const kf = (t, keys) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const [a, va] = keys[i - 1], [b, vb] = keys[i]; return mix(va, vb, ease((t - a) / (b - a))); } return keys[keys.length - 1][1]; };
const LOGO_UP = Math.PI / 2;

// ---- coins: real networks, steel rims, their mark on both faces ----
const coinGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.085, 96, 1), rimGeo = new THREE.TorusGeometry(0.4, 0.028, 16, 96);
const steel = new THREE.MeshPhysicalMaterial({ color: 0xeef1f8, metalness: 1, roughness: 0.14 });
async function logoTexture(svg) { const img = new Image(); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); await img.decode();
  const c = document.createElement("canvas"); c.width = c.height = 1024; const g = c.getContext("2d"); g.beginPath(); g.arc(512, 512, 512, 0, Math.PI * 2); g.clip(); g.drawImage(img, 0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const makeCoin = async (svg) => { const face = new THREE.MeshBasicMaterial({ map: await logoTexture(svg), toneMapped: false, transparent: true });
  const g = new THREE.Group(), body = new THREE.Mesh(coinGeo, [steel.clone(), face, face]); body.castShadow = true; g.add(body);
  const r = new THREE.Mesh(rimGeo, steel.clone()); r.rotation.x = Math.PI / 2; g.add(r); g.traverse((m) => m.material && !Array.isArray(m.material) && (m.material.transparent = true)); scene.add(g); return g; };
let coin; const nets = [], lines = [];

// ---- the timer: a machined steel ring with 72 engraved ticks round the coin; the blue arc is the time left, its bright
// head is "now". Warm amber at night (the wait runs to the morning).
const timer = (() => { const g = new THREE.Group(), r = 0.72;
  g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 20, 200), new THREE.MeshPhysicalMaterial({ color: 0xe3e7ef, metalness: 1, roughness: 0.2, clearcoat: 1, transparent: true })));
  const tm = new THREE.MeshPhysicalMaterial({ color: 0x8e97aa, metalness: 0.9, roughness: 0.35, transparent: true });
  for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, big = i % 6 === 0, m = new THREE.Mesh(new THREE.BoxGeometry(big ? 0.014 : 0.009, big ? 0.08 : 0.04, 0.012), tm); m.position.set(Math.cos(a) * (r + 0.075), Math.sin(a) * (r + 0.075), 0); m.rotation.z = a - Math.PI / 2; g.add(m); }
  const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.03, 16, 4, 0.01), new THREE.MeshBasicMaterial({ color: 0x3f68ff, transparent: true, toneMapped: false })); arc.position.z = 0.03; g.add(arc);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false })); head.position.z = 0.04; g.add(head);
  g.userData = { arc, head, r, p: -1 }; g.visible = false; scene.add(g); return g; })();
function timeLeft(p, warm) { const u = timer.userData; p = clamp(p, 0.001, 1);
  if (Math.abs(p - u.p) > 0.001) { u.p = p; u.arc.geometry.dispose(); u.arc.geometry = new THREE.TorusGeometry(u.r, 0.03, 16, Math.max(4, Math.round(200 * p)), Math.PI * 2 * p); }
  // from 12 o'clock, clockwise: what is left of the delay
  u.arc.rotation.set(0, Math.PI, Math.PI / 2); const a = Math.PI / 2 - Math.PI * 2 * p; u.head.position.set(Math.cos(a) * u.r, Math.sin(a) * u.r, 0.04);
  u.arc.material.color.set(warm ? 0xffa94d : 0x3f68ff); }

// ---- the lock: a large steel bezel closes round the Safe and turns home; its blue index stops at 12
const bezel = (() => { const g = new THREE.Group(), r = 1.9;
  g.add(new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 24, 260), new THREE.MeshPhysicalMaterial({ color: 0xdde1ea, metalness: 1, roughness: 0.2, clearcoat: 1, transparent: true })));
  g.add(new THREE.Mesh(new THREE.TorusGeometry(r + 0.2, 0.01, 12, 260), new THREE.MeshPhysicalMaterial({ color: 0x9aa3b4, metalness: 1, roughness: 0.3, transparent: true })));
  const tm = new THREE.MeshPhysicalMaterial({ color: 0xe8ebf2, metalness: 1, roughness: 0.25, transparent: true });
  for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2, big = i % 10 === 0, m = new THREE.Mesh(new THREE.BoxGeometry(0.012, big ? 0.11 : 0.05, 0.014), tm); m.position.set(Math.cos(a) * (r + 0.11), Math.sin(a) * (r + 0.11), 0); m.rotation.z = a - Math.PI / 2; g.add(m); }
  const idx = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 3), new THREE.MeshPhysicalMaterial({ color: 0x2f5bff, emissive: 0x2f5bff, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.2, transparent: true }));
  idx.position.set(0, r + 0.33, 0); idx.rotation.z = Math.PI; g.add(idx);
  g.visible = false; scene.add(g); return g; })();
const fade = (g, o) => { g.visible = o > 0.01; g.userData.o = o; g.traverse((m) => { const ms = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []; for (const x of ms) if ("opacity" in x) x.opacity = o; }); };

const box = new THREE.Box3(), v3 = new THREE.Vector3();
function margin() { camera.updateMatrixWorld(); let worst = 1, who = "";
  const check = (obj, name) => { if (!obj || !obj.visible || (obj.userData.o ?? 1) < 0.06) return; box.setFromObject(obj); if (box.isEmpty()) return;
    for (let i = 0; i < 8; i++) { v3.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera);
      const m = 1 - Math.max(Math.abs(v3.x), Math.abs(v3.y)); if (m < worst) { worst = m; who = name; } } };
  check(tile, "tile"); check(coin, "coin"); check(timer, "timer"); check(bezel, "bezel"); nets.forEach((c, i) => check(c, "net " + i)); return { worst, who }; }

const Y0 = 0.28; // the Safe's height
// a network's place in the last scene's ring (k: 0 = still at the Safe, 1 = in place)
const ringAt = (i, k) => { const n = 13, a = Math.PI / 2 - (i / n) * Math.PI * 2, r = mix(1.2, 2.6, k); return [Math.cos(a) * r, Math.sin(a) * r * 0.9 + Y0, -0.3]; };
window.seat = {
  margin(t) { this.pose(t); return margin(); },
  // where the things that move are on screen at t (for spacing the frames by motion)
  pts(t) { this.pose(t); camera.updateMatrixWorld(); const out = [];
    const add = (obj) => { if (!obj || !obj.visible || (obj.userData.o ?? 1) < 0.06) { out.push(null, null, null, null, null, null, null, null); return; } box.setFromObject(obj);
      for (let i = 0; i < 8; i++) { v3.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera); out.push([v3.x / 2, v3.y / 2]); } };
    add(tile); add(coin); add(timer); add(bezel); nets.forEach(add); return out; },
  // the Safe's box in the square frame (shares of its side): for the page's hero landing and the ending into the logo
  safe(t) { this.pose(t); camera.updateMatrixWorld(); const d = tile.userData.diamond || tile; box.setFromObject(tile); let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (let i = 0; i < 8; i++) { v3.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(camera); const x = (v3.x + 1) / 2, y = (1 - v3.y) / 2; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0 }; },
  frame(t) { this.pose(t); renderer.render(scene, camera); return renderer.domElement.toDataURL("image/png"); },
  // a resting scene kept alive: zero at u = 0, back at u = 1 (seamless)
  rest(t, u) { this.pose(t); const P = Math.PI * 2, w = (ph) => Math.sin(P * (u + ph)) - Math.sin(P * ph);
    tile.position.y += 0.025 * w(0); tile.rotation.y += 0.03 * w(0.3);
    if (coin) { coin.position.y += 0.035 * w(0.15); coin.rotation.z += 0.04 * w(0.4); } if (timer.visible) timer.position.y += 0.035 * w(0.15);
    nets.forEach((c, i) => { c.position.y += 0.025 * w(i / 13); }); },
  restFrame(t, u) { this.rest(t, u); renderer.render(scene, camera); return renderer.domElement.toDataURL("image/png"); },
  restMargin(t, u) { this.rest(t, u); return margin(); },
  pose(t) {
    // the Safe: solid and calm; it turns a little toward what happens
    tile.rotation.set(kf(t, [[0, 0.08], [0.8, 0.06], [1, 0.02]]), kf(t, [[0, -0.42], [0.2, -0.3], [0.33, -0.1], [0.455, -0.06], [0.545, -0.3], [0.612, -0.3], [0.7, 0], [0.8, 0], [1, 0]]), 0);
    tile.position.set(0, Y0 + Math.sin(t * Math.PI * 4) * 0.02, 0); tile.userData.diamond.rotation.set(0, 0, 0);
    if (!coin) return;
    // the coin: out of the Safe's right side and held (hero, wait); home into the slot on the Safe's top (cancel);
    // out again, waiting for the morning (night); in the slot under the lock (lock); then gone into the ring of networks
    const OUT = [2.05, Y0 - 0.15, 0.55], SLOT = [0, Y0 + 1.15 - 0.02, 0];
    const home = ease(seg(t, 0.275, 0.365)) * (1 - ease(seg(t, 0.455, 0.545))) + ease(seg(t, 0.612, 0.7));
    const lead = kf(t, [[0, 0.82], [0.1, 1], [0.28, 1]]); // hero: on its way out (not quite at its stop yet)
    let p = OUT.map((v, k) => mix([1.1, Y0, 0.3][k], v, lead));
    const hk = clamp(home); p = p.map((v, k) => mix(v, SLOT[k], hk));
    // between the two it travels over the Safe's shoulder, never through it
    p[1] += Math.sin(Math.PI * hk) * 0.75; p[2] += Math.sin(Math.PI * hk) * 0.35;
    // the last scene: your coin takes its own place in the ring of networks (Ethereum's)
    const toRing = out(seg(t, 0.83, 0.93)); if (toRing > 0 && ringAt) { const q = ringAt(1, 1); p = p.map((v, k) => mix(v, q[k], toRing)); p[2] += Math.sin(Math.PI * toRing) * 0.6; }
    // leaving the slot for the night, it rises out of the slot and swings to the right
    coin.position.set(...p); const face = 1 - clamp(home) * 0.0;
    coin.rotation.set(Math.PI / 2, LOGO_UP, 0); coin.rotation.z = kf(t, [[0, -0.18], [0.12, -0.08], [0.28, 0], [1, 0]]) ;
    coin.scale.setScalar(kf(t, [[0, 1], [0.12, 1.1], [0.275, 1.1], [0.365, 0.95], [0.455, 0.95], [0.545, 1.05], [0.612, 1.05], [0.7, 0.95], [0.83, 0.95], [0.93, 0.62]]));

    // the timer round the coin: what's left of the delay; Cancel runs it out and it lets go
    const tIn = Math.max(1 - ease(seg(t, 0.27, 0.31)), ease(seg(t, 0.49, 0.54)) * (1 - ease(seg(t, 0.6, 0.64))));
    fade(timer, tIn);
    if (timer.visible) { timer.position.copy(coin.position); timer.position.z += 0.06; timer.scale.setScalar(coin.scale.x * mix(1.04, 1, tIn));
      const night = t > 0.45; timeLeft(night ? kf(t, [[0.49, 0.95], [0.56, 0.9], [0.62, 0.86]]) : kf(t, [[0, 0.985], [0.12, 0.96], [0.2, 0.62], [0.27, 0.6], [0.3, 0.02]]), night); }
    // the lock: the bezel closes round the Safe and turns home, the index stopping at 12
    const bIn = out(seg(t, 0.65, 0.71)), bv = ease(seg(t, 0.645, 0.675)) * (1 - ease(seg(t, 0.78, 0.82))); fade(bezel, bv);
    bezel.position.set(0, Y0, -0.1); bezel.scale.setScalar(mix(0.88, 0.85, bIn)); bezel.rotation.set(0, 0, kf(t, [[0.65, -1.3], [0.712, 0.04], [0.727, 0]]));
    // night: only the light changes
    const night = ease(seg(t, 0.455, 0.545)) * (1 - ease(seg(t, 0.6, 0.65)));
    key.intensity = mix(1.5, 0.7, night); key.color.setRGB(1, mix(1, 0.82, night), mix(1, 0.62, night)); rimL.intensity = mix(1.1, 0.5, night);
    // every network: the thirteen come into an exact ring round the Safe, each tied to it by a hairline of light
    nets.forEach((c, i) => { const k = out(seg(t, 0.82 + i * 0.006, 0.92 + i * 0.006));
      c.position.set(...ringAt(i, k)); c.rotation.set(Math.PI / 2, LOGO_UP, 0); c.scale.setScalar(0.62); fade(c, i === 1 ? 0 : k);
      const L = lines[i], p0 = new THREE.Vector3(0, Y0, -0.35), p1 = i === 1 ? coin.position.clone() : c.position.clone(); L.visible = k > 0.05; L.material.opacity = 0.35 * k * k;
      L.position.copy(p0.clone().add(p1).multiplyScalar(0.5)); L.scale.set(1, p0.distanceTo(p1), 1); L.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()); });
    // the camera: close on the held coin while it waits, back for the Safe and its lock, wide for every network
    const z = kf(t, [[0, 10.4], [0.12, 9.7], [0.255, 9.7], [0.34, 10.3], [0.455, 10.3], [0.545, 9.8], [0.57, 9.8], [0.628, 11.4], [0.79, 11.4], [0.88, 13.4], [1, 13.4]]);
    const lx = kf(t, [[0, 0.75], [0.12, 0.95], [0.265, 0.95], [0.355, 0], [0.455, 0], [0.545, 0.8], [0.612, 0.8], [0.7, 0], [1, 0]]);
    camera.position.set(lx * 0.6 + kf(t, [[0, 0.3], [0.3, 0]]), kf(t, [[0, 1.0], [0.6, 1.1], [1, 1.2]]), z); camera.lookAt(lx, kf(t, [[0, 0.25], [0.33, 0.4], [0.455, 0.4], [0.545, 0.25], [1, 0.2]]), 0);
  },
};
(async () => {
  const L = window.SEAT_LOGOS; coin = await makeCoin(L.find((x) => x[0] === "Ethereum")[1]);
  for (const [, svg] of L) { const c = await makeCoin(svg); c.visible = false; nets.push(c);
    const ln = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 1, 6), new THREE.MeshBasicMaterial({ color: 0x9fb4ff, transparent: true, depthWrite: false, toneMapped: false })); ln.visible = false; lines.push(ln); scene.add(ln); }
  window.seatReady = true;
})();

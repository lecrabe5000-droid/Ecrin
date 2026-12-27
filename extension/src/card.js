// The Safe card: its finishes (colours, designs, art), and the engraving that comes alive once when it opens.
// Art: public domain paintings and prints redrawn as banknote engravings. Originals: modelled in 3D for Ecrin, then engraved
// the same way (design/safe-card/README.md has the sources and the tools).
// t: text, s: soft text, l: engraved lines, w/i: the lines and status while money waits / while frozen, b: base colour (r,g,b).
const C = (name, g, t, s, l, w, i, b) => ({ name, set: "colour", g: `linear-gradient(135deg, ${g})`, t, s, l, w, i, b });
const D = (name, by, b, y, o = {}) => ({ name, by, set: "design", img: 1, b, y, t: "#fff", s: "#d5deef", w: "#ffdc9a", i: "#b9f0ff", ...o });
// An original: mo = how it moves, lift = how far the lines follow its shape, sp = space between lines, in/in2 = its two inks.
const O = (name, by, b, y, g2, ink, ink2, form) => D(name, by, b, y, { set: "form", art: 180, g2, form: { ink, ink2, sp: 2, ...form } });
// A painting kept as paint, in Ecrin's blue and gold: it comes a little closer once, with a pass of light, then rests.
const P = (name, by, b, y) => D(name, by, b, y, { set: "paint", pnt: 1 });
export const CARDS = {
  navy: C("Navy", "#1b3184, #0f1f5c 38%, #152a78 62%, #0a1746", "#fff", "#b3c3ee", "#9db6ff", "#efcf8e", "#aeeeff", "15,31,92"),
  black: C("Black", "#262a33, #0e1015 38%, #1b1e26 62%, #08090c", "#fff", "#b3b9c6", "#c3cad8", "#efcf8e", "#aeeeff", "14,16,21"),
  silver: C("Silver", "#f0f3f8, #cdd4de 38%, #e6eaf0 62%, #b9c1cd", "#0d1730", "#36405a", "#4f5d7a", "#6b4300", "#0b4a63", "214,220,230"),
  champagne: C("Champagne", "#efe1c4, #cdb58a 38%, #e4d2ad 62%, #bfa474", "#2a1f0a", "#463617", "#76592a", "#5c2f00", "#0b4350", "214,193,152"),
  emerald: C("Emerald", "#155a47, #0a3228 38%, #124a3a 62%, #061f19", "#fff", "#b2dacd", "#8fd8bd", "#f1d596", "#b9f0ff", "10,50,40"),
  burgundy: C("Burgundy", "#6a1f33, #38101b 38%, #561829 62%, #220910", "#fff", "#e6bec7", "#eda3b3", "#f6d596", "#b9f0ff", "56,16,27"),
  summit: D("Summit", "Mountain map lines", "14,26,24", 40),
  silk: D("Silk", "Flowing thread", "34,11,20", 44),
  orbit: D("Orbit", "Stars over one long night", "5,9,30", 22),
  astro: O("Astronaut", "Your diamond in the visor", "14,17,24", 44, ["#161a24", "#07090f"], "238,242,251", "243,200,120", { mo: 1, lift: 5, c: [278, 104, 52, 62] }),
  hour: O("Hourglass", "Time on your side", "18,13,34", 50, ["#1a1330", "#090614"], "228,220,255", "244,196,119", { mo: 2, lift: 7, c: [264, 106, 1, 1] }),
  door: O("Vault door", "The Safe itself", "11,20,20", 50, ["#101c1c", "#060c0d"], "223,233,230", "239,207,142", { mo: 3, lift: 7, c: [0, 0, 1, 1] }),
  king: O("King", "The piece you never lose", "28,9,14", 14, ["#2a0f16", "#0e0407"], "240,220,192", "244,196,119", { mo: 1, lift: 8, c: [262, 90, 34, 80] }),
  jelly: O("Jellyfish", "Adrift, unhurried", "5,17,37", 20, ["#081a33", "#030a18"], "191,230,255", "255,179,209", { mo: 5, lift: 6, c: [270, 72, 1, 1] }),
  moon: O("Moon", "Always the same side", "11,12,17", 50, ["#12141c", "#050609"], "243,236,220", "243,236,220", { mo: 6, lift: 7, sp: 1.85, c: [304, 112, 112, 112] }),
  torn: P("Torn Paper", "Benjamin Franklin, after Duplessis", "8,20,72", 30),
  crown: P("The Coronation", "Jacques-Louis David, 1807", "4,12,46", 46),
  hands: P("The Creation", "Michelangelo, inside Panini's St. Peter's", "5,13,51", 52),
  starry: P("Starry Night", "Vincent van Gogh, 1889", "6,18,78", 40),
  athens: P("The School of Athens", "Raphael, about 1511", "6,14,50", 62),
  mona: D("Mona Lisa", "Leonardo da Vinci, about 1503", "22,20,12", 32, { set: "art", live: [243, 72, "236,217,166", 0], art: 215, g2: ["#1d1a10", "#0c0b07"] }),
  pearl: D("The Pearl Earring", "Johannes Vermeer, about 1665", "11,19,39", 42, { set: "art", live: [258, 95, "233,226,207", 0.75], art: 215, g2: ["#0f1a33", "#070c1b"] }),
  gogh: D("Van Gogh", "Self-portrait, 1887", "9,32,37", 38, { set: "art", live: [258, 92, "255,217,160", 0.8], art: 215, g2: ["#0c2a30", "#06151a"] }),
  wave: D("The Great Wave", "Katsushika Hokusai, about 1831", "10,25,58", 64, { set: "art", live: [250, 120, "219,232,255", 0.35], art: 250, g2: ["#0c1f45", "#071129"] }),
  rhino: D("The Rhinoceros", "Albrecht Dürer, 1515", "228,221,205", 55, { set: "art", t: "#1b170e", s: "#443b2a", w: "#6b3d00", i: "#0b4a63" }),
};
export const CARD_SETS = [["colour", "Colours"], ["paint", "Paintings"], ["design", "Designs"], ["form", "Originals"], ["art", "Engraved art"]];
export const cardId = (id) => (Object.hasOwn(CARDS, id || "") ? id : "navy");
export const cardLight = (id) => ["silver", "champagne", "rhino"].includes(id);
// The phone wallet also opens from the root of the iPhone and Android apps, so its pictures need the full path.
const BASE = document.querySelector('link[href^="/wallet/wallet.css"]') ? "/wallet/cards/" : "cards/";
const src = (id, s = "") => `${BASE}${id}${s}.webp`;

/** Thirty lines around one diamond, fading as they leave it. Drawn once, reused by every colour. */
let engraved = null;
function lines() {
  if (engraved) return engraved;
  const out = Array.from({ length: 6 }, () => ""), f = (n) => n.toFixed(1);
  for (let i = 0; i < 30; i++) {
    const k = 0.16 + i * 0.052, a = 150 * k, b = 172 * k, P = [[290, 150 - b], [290 + a, 150], [290, 150 + b], [290 - a, 150]], q = 0.09;
    out[Math.floor(i / 5)] += P.map((p, j) => { const o = P[(j + 3) % 4], n = P[(j + 1) % 4], m = (z) => `${f(p[0] + (z[0] - p[0]) * q)} ${f(p[1] + (z[1] - p[1]) * q)}`; return `${j ? "L" : "M"}${m(o)}Q${f(p[0])} ${f(p[1])} ${m(n)}`; }).join("") + "Z";
  }
  return (engraved = out);
}
/** The card's face, to put first inside anything with the class "crd". `tone`: "wait" (gold) or "ice" while frozen. `at` keeps each copy's gradient its own. */
export function cardFace(id, at, { tone = "", small = false, tile = false } = {}) {
  const c = CARDS[id = cardId(id)];
  if (c.img) return `<span class="crd-art img" data-card="${id}" aria-hidden="true" style="background-image:${small && c.pnt ? `linear-gradient(90deg,rgba(${c.b},.92) 34%,rgba(${c.b},.66) 58%,rgba(${c.b},0) 88%),` : ""}url(${src(id)});background-color:rgb(${c.b})${small ? `;background-position:100% ${c.y}%` : ""}"></span>`;
  const col = tone === "wait" ? c.w : tone === "ice" ? c.i : c.l, g = `cg-${at}-${id}${tone && `-${tone}`}`; // its own name: two pages can hold the same card in different states
  return `<span class="crd-art" data-card="${id}" aria-hidden="true" style="background:${c.g}"><svg viewBox="${small ? "0 104 353 72" : "0 0 353 212"}" preserveAspectRatio="xMaxYMid slice" fill="none"><defs><linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="78" y1="0" x2="300" y2="0"><stop stop-color="${col}" stop-opacity="0"/><stop offset=".52" stop-color="${col}" stop-opacity="${tile ? 0.4 : 0.24}"/><stop offset="1" stop-color="${col}" stop-opacity="${tile ? 0.75 : 0.5}"/></linearGradient></defs>${lines().map((d, i) => `<path d="${d}" stroke="url(#${g})" opacity="${1 - i * 0.13}" style="stroke-width:${tile ? 1.5 : 0.6}px!important"/>`).join("")}</svg></span>`;
}
/** The card's own text colours, whatever the app's theme. */
export const cardVars = (id) => { const c = CARDS[cardId(id)]; return `--ci:${c.t};--cs:${c.s};--cw:${c.w};--cz:${c.i};--cb:${c.b}`; };

// ------------------------------------------------------------------ alive, once
// The lines draw the picture, light passes over it, and the head turns a little towards you, then it rests on the still
// picture. A few seconds, then the graphics work stops completely. Skipped with Reduce Motion or without WebGL.
const VS = "attribute vec2 p;varying vec2 u;void main(){u=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}";
// Paintings: x holds the light (left half) and the colours (right half). Originals: panels side by side, in this order:
// light, depth, outline, second ink, and for the vault door the door without its wheel (light, depth).
const FS = `precision highp float;varying vec2 u;uniform sampler2D x;uniform float t,turn,sweep,art,px,mx,sea,vh,tone,mo,np,sp,lift,tm,env;uniform vec2 dr;uniform vec4 c;uniform mat2 wm,wi;uniform vec3 g0,g1,lc,lc2;
vec2 at(vec2 p){float v=(p.x-(353.-art))/art;return vec2(clamp(v,.003,.997)*.5,clamp(p.y/212.,.002,.998));}
float L(vec2 p){return texture2D(x,at(p)).r;}
float N(vec2 p,float k){float v=(p.x-(353.-art))/art;return texture2D(x,vec2((clamp(v,.004,.996)+k)/np,clamp(p.y/212.,.003,.997))).r;}
float ln(float ph,float s,float th){return clamp((th-abs(fract(ph/s)-.5)*2.)*s*px/1.9+.5,0.,1.);}
void main(){vec2 p=vec2(u.x*353.,106.+(u.y-.5)*vh);vec2 q=p;vec3 bg=mix(g0,g1,(u.x+p.y/212.)*.5);
float dw=26.*(1.-t)*sin(p.x/46.+3.*t),gr=.25+.75*t;float l,ink;vec3 col;
if(mo>.5){float k=0.,w=0.;vec2 r=(p-c.xy)/c.zw;
if(mo<1.5){float d=exp(-dot(r,r));q.x-=turn*4.6*d;q.y-=turn*.6*d*sin(r.x);}
else if(mo<2.5){float a=turn*.05;vec2 v=p-c.xy;q=c.xy+vec2(v.x*cos(a)+v.y*sin(a),v.y*cos(a)-v.x*sin(a));}
else if(mo<3.5){vec2 v=wi*(p-c.xy);if(dot(v,v)<1.3){float a=turn*1.05;vec2 z=c.xy+wm*vec2(v.x*cos(a)+v.y*sin(a),v.y*cos(a)-v.x*sin(a));if(dot(v,v)<1.21&&N(z,3.)>.5){q=z;}else k=4.;}}
else if(mo<5.5){float y=p.y-c.y,b=smoothstep(10.,130.,y);q.y+=env*2.6*sin(tm*1.5);q.x-=env*(6.5*b*sin(tm*1.5-y*.045)+.7*sin(tm*.9));q.x=c.x+(q.x-c.x)*(1.+env*.045*sin(tm*3.)*(1.-smoothstep(0.,40.,y)));}
else{float z2=1.-dot(r,r);if(z2>0.){float a=-.2*turn*turn,z=sqrt(z2);q.x=c.x+(r.x*cos(a)+z*sin(a))*c.z;}}
bool in1=p.x>353.-art&&q.x>353.-art+1.;l=N(q,k);float D=dr.x+dr.y*N(q,k+1.);float m=in1?N(mo>5.5?p:q,2.):0.;float s=k>3.?0.:N(q,3.);w=s;
if(mo>1.5&&mo<2.5)l*=1.-env*w*.55*smoothstep(.2,.9,sin(q.y*.9-tm*13.+sin(q.x*2.1)*2.));
if(m<.02)D=0.;float ph=p.y+lift*D+dw;
ink=max(ln(ph,sp,clamp(.04+.95*l,0.,1.)*gr),.9*ln(p.y*.5+p.x*.866+lift*D*.6,sp,clamp((l-.58)*1.9,0.,.8)*gr));
ink*=m*(.36+.64*clamp(l*1.3,0.,1.));col=mix(lc,lc2,w);}
else{vec2 r=(p-c.xy)/vec2(42.,62.);float d=exp(-dot(r,r));
if(sea>.5){float k=smoothstep(110.,350.,p.x);q.y-=turn*3.2*k*sin(p.x/34.+turn*1.6);q.x-=turn*1.6*k;}
else{q.x-=turn*(5.2*d-1.3);q.y-=turn*.8*d*sin((p.x-c.x)/42.);}
l=L(q);float b=(l*2.+L(q+vec2(3.4,0.))+L(q-vec2(3.4,0.))+L(q+vec2(0.,3.4))+L(q-vec2(0.,3.4))+L(q+vec2(2.4,2.4))+L(q-vec2(2.4,2.4))+L(q+vec2(2.4,-2.4))+L(q+vec2(-2.4,2.4)))/10.;
float w=p.x-353.*.72;float ph=p.y+.055*3.*w*w/353.*2.2+6.*b+dw;
float f=clamp((p.x-(353.-art))/(art*mx),0.,1.);f=f*f*(3.-2.*f);
ink=max(ln(ph,1.95,clamp(.05+.92*l,0.,1.)*gr),.9*ln(p.y*.5+p.x*.866+3.6*b,1.95,clamp((l-.58)*1.9,0.,.8)*gr))*f*(.34+.66*clamp(l*1.32,0.,1.));
vec3 s=texture2D(x,at(q)+vec2(.5,0.)).rgb;float m=max(max(s.r,s.g),max(s.b,.12));col=mix(lc,clamp(s/m*.92+.08,0.,1.),tone);}
float z=(p.x+p.y*.5-sweep)/46.;float h=exp(-z*z);ink=clamp(ink*(1.+.18*h),0.,1.);col=clamp(col+.16*h,0.,1.);
gl_FragColor=vec4(mix(bg,col,ink),1.);}`;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const rgb = (v) => v.split(",").map((n) => n / 255);
/** From the renderer: panels in the picture (n), depth range (d), and the vault wheel's centre and plane on the card (w). */
const FORM = /*FORM*/{ astro: {n: 4, d: [-3.641, 4.701]}, hour: {n: 4, d: [-3.958, 5.554]}, door: {n: 6, d: [-0.517, 1.811], w: [[305.86, 98.92], [41.99, -0.0, -3.36, -45.24]]}, king: {n: 4, d: [-3.884, 5.37]}, jelly: {n: 4, d: [-3.924, 5.527]}, moon: {n: 4, d: [0.203, 1.644]} }/*END*/;
const pics = {};
const pic = (id) => (pics[id] ||= new Promise((ok, no) => { const i = new Image(); i.onload = () => (i.decode ? i.decode().then(() => ok(i), () => ok(i)) : ok(i)); i.onerror = () => { delete pics[id]; no(); }; i.src = src(id, "-src"); }));
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const DUR = 4.7;
const moves = (c) => !!(c.live || c.form);
export const isLive = (id) => { const c = CARDS[cardId(id)]; return moves(c) || !!c.pnt; };
let near = null; // the painting that is moving now: { id, el, t0 }
function drift(el) {
  const at = performance.now() - near.t0, o = { duration: 5200, easing: "cubic-bezier(.45, .05, .35, 1)" };
  near.el = el; near.an = [el.animate([{ transform: "scale(1)" }, { transform: "scale(1.07)", offset: 0.46 }, { transform: "scale(1)" }], o)]; el.style.transformOrigin = "74% 42%";
  const sh = el.parentElement.querySelector(".crd-sheen"); if (sh) near.an.push(sh.animate([{ opacity: 0, transform: "translate3d(-90%,0,0)" }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.85 }, { opacity: 0, transform: "translate3d(90%,0,0)" }], { duration: 1700, delay: 350, easing: "cubic-bezier(.35, .05, .25, 1)" }));
  for (const a of near.an) a.currentTime = at;
}
const rest = () => { const n = near; near = null; n?.an?.forEach((a) => a.cancel()); };
// One small drawing surface, prepared in the background and kept: opening the Safe then only has to draw.
let kit = null, run = null;
function drop() { const k = kit; kit = null; if (k) try { k.gl.getExtension("WEBGL_lose_context")?.loseContext(); } catch (_) {} }
function prepare(id, img) {
  if (kit?.id === id && !kit.gl.isContextLost()) return kit;
  const c = CARDS[id];
  if (!kit || kit.gl.isContextLost()) {
    drop(); const cv = document.createElement("canvas"); cv.className = "crd-cv"; cv.setAttribute("aria-hidden", "true"); cv.width = 1059; cv.height = 624;
    const gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }); if (!gl) return null;
    cv.addEventListener("webglcontextlost", () => { if (kit?.cv === cv) kit = null; if (run?.cv === cv) { run.show(); stop(); } });
    const pr = gl.createProgram(); for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const sh = gl.createShader(k); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(pr, sh); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(pr, "p"); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(at);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const loc = {}; kit = { cv, gl, U: (n) => (loc[n] ??= gl.getUniformLocation(pr, n)) };
  }
  const { gl, U } = kit, sea = id === "wave"; kit.id = id;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
  gl.uniform1f(U("art"), c.art); gl.uniform1f(U("mo"), c.form?.mo || 0);
  if (c.form) {
    const o = c.form, G = FORM[id]; gl.uniform4f(U("c"), ...(G.w ? [...G.w[0], 1, 1] : o.c)); gl.uniform1f(U("np"), G.n); gl.uniform1f(U("sp"), o.sp); gl.uniform1f(U("lift"), o.lift); gl.uniform2f(U("dr"), ...G.d); gl.uniform3fv(U("lc"), rgb(o.ink)); gl.uniform3fv(U("lc2"), rgb(o.ink2));
    if (G.w) { const [a, b, d, e] = G.w[1], q = a * e - b * d; gl.uniformMatrix2fv(U("wm"), false, [a, b, d, e]); gl.uniformMatrix2fv(U("wi"), false, [e / q, -b / q, -d / q, a / q]); }
  } else { gl.uniform1f(U("mx"), sea ? 0.95 : 0.42); gl.uniform1f(U("sea"), sea ? 1 : 0); gl.uniform4f(U("c"), c.live[0], c.live[1], 1, 1); gl.uniform1f(U("tone"), c.live[3]); gl.uniform3fv(U("lc"), rgb(c.live[2])); }
  gl.uniform3fv(U("g0"), hex(c.g2[0])); gl.uniform3fv(U("g1"), hex(c.g2[1]));
  gl.uniform1f(U("px"), 3); gl.uniform1f(U("vh"), 208); gl.drawArrays(gl.TRIANGLES, 0, 3); // a first, unseen drawing: the phone does its slow setup now
  return kit;
}
/** The still picture of a card, drawn by the same code that brings it to life (design/safe-card/tools/stills.mjs). */
export function stillOf(id, img) { const k = prepare(id, img), { cv, gl, U } = k; gl.viewport(0, 0, (cv.width = 1059), (cv.height = 636)); for (const [n, v] of [["px", 3], ["vh", 212], ["t", 1], ["turn", 0], ["env", 0], ["sweep", -999]]) gl.uniform1f(U(n), v); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv.toDataURL("image/png"); }
/** Has everything ready before the card is opened. */
export function warmCard(id) {
  const c = CARDS[id = cardId(id)]; if (!c.img) return; new Image().src = src(id);
  if (moves(c) && !still()) pic(id).then((img) => (globalThis.requestIdleCallback || setTimeout)(() => { if (!run && !document.hidden) try { prepare(id, img); } catch (_) {} })).catch(() => {});
}
function stop() { const r = run; run = null; if (!r) return; cancelAnimationFrame(r.raf); r.cv?.classList.remove("on"); r.cv?.remove(); }
/** Puts the running card back after its page was redrawn (or stops it when that card is gone). */
export function keepCard(root) {
  if (near) { const e = root?.querySelector(`.crd-live > .crd-art[data-card="${near.id}"]`); if (!e || performance.now() - near.t0 > 5200) rest(); else if (near.an && e !== near.el) drift(e); }
  if (!run) return;
  const el = root?.querySelector(`.crd-live > .crd-art[data-card="${run.id}"]`);
  if (!el) return stop(); if (run.el !== el) { run.el = el; if (run.cv) el.append(run.cv); el.classList.toggle("hush", run.hush); }
}
/** Plays the card once. `delay`: ms before it starts (the page is still sliding in): the picture is already there and
 *  comes alive. Just picked (no delay): its lines draw it first. */
export async function playCard(root, id, delay = 0) {
  stop(); rest(); const c = CARDS[id = cardId(id)], el = root?.querySelector(`.crd-live > .crd-art[data-card="${id}"]`); if (c.pnt && el?.animate && !still() && !document.hidden) {
    const me = (near = { id, t0: performance.now() + delay }); if (delay) await new Promise((r) => setTimeout(r, delay));
    const e = near === me && root.querySelector(`.crd-live > .crd-art[data-card="${id}"]`); if (e) drift(e); return;
  }
  if (!moves(c) || !el || still() || document.hidden) return;
  const me = (run = { id, el, cv: null, raf: 0, hush: !delay, t: 0 }), t0 = performance.now(), on = () => run === me;
  me.show = () => { me.hush = false; me.el.classList.remove("hush"); }; if (me.hush) el.classList.add("hush");
  const late = setTimeout(() => { if (on() && !me.t) me.show(); }, delay + 500); // slow to load: the still picture shows meanwhile
  try {
    const img = await pic(id); if (!on()) return clearTimeout(late);
    const wait = delay - (performance.now() - t0); if (wait > 0) await new Promise((r) => setTimeout(r, wait)); if (!on()) return clearTimeout(late);
    const w = me.el.clientWidth, h = me.el.clientHeight, k = prepare(id, img); if (!w || !h || !k) throw 0;
    const { cv, gl, U } = k, dpr = Math.min(3, devicePixelRatio || 1), W = Math.round(w * dpr), H = Math.round(h * dpr); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    gl.viewport(0, 0, W, H); gl.uniform1f(U("px"), W / 353); gl.uniform1f(U("vh"), (353 * h) / w); // framed exactly like the still picture
    const draws = me.hush; let prev = 0, slow = 0, n = 0; me.cv = cv; me.t = performance.now(); clearTimeout(late);
    const end = () => { me.show(); cv.classList.remove("on"); me.raf = 0; setTimeout(() => { if (on()) stop(); }, 380); }; // fades into the still picture
    const frame = (now) => {
      if (!on()) return; if (document.hidden) { me.show(); return stop(); }
      if (prev && now - prev > 45) slow++; prev = now; if (++n === 24 && slow > 11) return end(); // this phone can't keep it smooth: rest on the picture
      const s = Math.max(0, (now - me.t) / 1000) + (draws ? 0 : 0.7), a = Math.min(1, s / 1.1), tl = Math.max(0, s - 0.9), span = DUR - 1.1;
      gl.uniform1f(U("t"), draws ? 1 - (1 - a) ** 3 : 1); gl.uniform1f(U("turn"), tl >= span ? 0 : Math.sin((tl / span) * 2 * Math.PI) * Math.min(1, tl / 0.5)); gl.uniform1f(U("tm"), tl); gl.uniform1f(U("env"), Math.max(0, Math.min(1, tl / 0.6, (span - tl) / 0.6))); gl.uniform1f(U("sweep"), (-0.3 + 1.9 * ((s - 0.7) / 1.5)) * 353);
      gl.drawArrays(gl.TRIANGLES, 0, 3); if (n === 1) { me.el.append(cv); cv.classList.add("on"); }
      if (s > DUR) return end(); me.raf = requestAnimationFrame(frame);
    };
    me.raf = requestAnimationFrame(frame);
  } catch (_) { clearTimeout(late); if (on()) { me.show(); stop(); } }
}

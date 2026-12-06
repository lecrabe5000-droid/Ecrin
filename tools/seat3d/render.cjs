// Renders the preview landing's scroll film (tools/seat3d/scene.js) into transparent WebP frames:
//   app/preview/seat/xl/f-000.webp …  (2400 px, sharp desktop screens)
//   app/preview/seat/hi/f-000.webp …  (1600 px, desktop)
//   app/preview/seat/lo/f-000.webp …  (800 px, phones and the first load)
// Run from extension/:  NODE_PATH=$PWD/node_modules:/opt/node-tools/node_modules node ../tools/seat3d/render.cjs
//   TEST="0,0.3,0.6,0.9"  renders just those moments as PNGs into tools/seat3d/.build, to look at.
const { chromium } = require('playwright');
const esbuild = require('esbuild');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const root = path.join(__dirname, '..', '..'), tmp = path.join(__dirname, '.build'), N = Number(process.env.N || 150), S = Number(process.env.S || 3600), OUT = Number(process.env.OUT || 2400); // rendered large, shrunk: crisper edges
fs.mkdirSync(tmp, { recursive: true });
(async () => {
  await esbuild.build({ entryPoints: [path.join(__dirname, process.env.SCENE || 'scene.js')], bundle: true, format: 'esm', outfile: path.join(tmp, 'scene.js'), absWorkingDir: path.join(root, 'extension'), nodePaths: [path.join(root, 'extension/node_modules')], logLevel: 'warning' });
  const code = fs.readFileSync(path.join(tmp, 'scene.js'), 'utf8').replace(/<\/script/g, '<\\/script');
  const font = 'data:font/woff2;base64,' + fs.readFileSync(path.join(root, 'app/fonts/inter-tight-latin-800-normal.woff2')).toString('base64');
  const logos = fs.readFileSync(path.join(root, 'app/preview/logos.json'), 'utf8').replace(/<\/script/g, '<\\/script');
  fs.writeFileSync(path.join(tmp, 'index.html'), `<!doctype html><html><body style="margin:0;background:transparent"><script>window.SEAT_FONT=${JSON.stringify(font)};window.SEAT_LOGOS=${logos};</script><script type="module">` + code + '</script></body></html>');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: S, height: S } });
  p.on('pageerror', (e) => console.log('pageerror', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await p.goto('file://' + path.join(tmp, 'index.html') + `?s=${S}${process.env.UP ? '&up=' + process.env.UP : ''}${process.env.RD ? '&rd=' + process.env.RD : ''}`); await p.waitForFunction(() => window.seatReady, null, { timeout: 90000 });
  const shot = async (t, file) => { const url = await p.evaluate((x) => window.seat.frame(x), t); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); };
  // Nothing may touch the edge of the frame: every coin, the band and the tile keep a margin in all frames.
  // TIMES: a JSON list of each frame's film time (frames spaced by how much moves), else evenly spaced
  const TT = process.env.TIMES ? JSON.parse(fs.readFileSync(process.env.TIMES, 'utf8')) : null; if (TT && TT.length !== N) throw new Error('TIMES has ' + TT.length + ' entries, N is ' + N); const tAt = (i) => (TT ? TT[i] : i / (N - 1));
  const MIN = Number(process.env.MARGIN || 0.08); let worst = { worst: 1 }; const bad = [];
  for (let i = 0; i < N; i++) { const m = await p.evaluate((x) => window.seat.margin(x), tAt(i)); if (m.worst < worst.worst) worst = { ...m, i }; if (process.env.CHECK && m.worst < MIN) bad.push(`${i}:${m.who}:${(m.worst * 100).toFixed(0)}`); }
  if (process.env.CHECK) console.log('under the margin:', bad.join(' ') || 'none');
  console.log(`closest to the edge: ${worst.who} at frame ${worst.i} (margin ${(worst.worst * 100).toFixed(1)}%)`);
  if (process.env.DUMP) { const ts = process.env.DUMP === 'all' ? [...Array(N).keys()].map(tAt) : process.env.DUMP.split(',').map(Number); const out = [];
    for (const t of ts) out.push(await p.evaluate((x) => window.seat.dump(x), t)); fs.writeFileSync(process.env.DUMP_OUT || path.join(tmp, 'dump.json'), JSON.stringify({ logos: await p.evaluate(() => window.seat.logos()), frames: out })); console.log('dumped', out.length); await b.close(); return; }
  if (process.env.MOTION) { const M = Number(process.env.MOTION), res = []; let prev = await p.evaluate((x) => window.seat.pts(x), 0);
    for (let i = 1; i <= M; i++) { const cur = await p.evaluate((x) => window.seat.pts(x), i / M); let d = 0; for (let k = 0; k < cur.length; k++) if (cur[k] && prev[k]) d = Math.max(d, Math.hypot(cur[k][0] - prev[k][0], cur[k][1] - prev[k][1])); res.push(+d.toFixed(5)); prev = cur; }
    fs.writeFileSync(path.join(tmp, 'motion.json'), JSON.stringify(res)); console.log('motion written'); await b.close(); return; }
  if (process.env.SAFE) { for (const t of process.env.SAFE.split(',').map(Number)) console.log('safe', t, JSON.stringify(await p.evaluate((x) => window.seat.safe(x), t))); await b.close(); return; }
  if (process.env.CHECK) { await b.close(); return; }
  if (worst.worst < MIN) { console.error(`refused: ${worst.who} comes within ${(worst.worst * 100).toFixed(1)}% of the edge (need ${MIN * 100}%)`); process.exitCode = 1; await b.close(); return; }
  if (process.env.TEST) {
    for (const t of process.env.TEST.split(',').map(Number)) await shot(t, path.join(tmp, `test-${t}.png`));
    // REST="t:u,t:u": stills of a resting loop, to look at
    for (const x of (process.env.REST || '').split(',').filter(Boolean)) { const [t, u] = x.split(':').map(Number); const url = await p.evaluate(([t, u]) => window.seat.restFrame(t, u), [t, u]); fs.writeFileSync(path.join(tmp, `rest-${t.toFixed(3)}-${u}.png`), Buffer.from(url.split(',')[1], 'base64')); }
    console.log('test frames in', tmp); await b.close(); return;
  }
  // resting loops (name:frame:count): the scene at that film frame, kept alive; frame 0 is the film frame itself
  const LOOPS = (process.env.LOOPS ?? 'cancel:80:108').split(',').filter(Boolean).map((x) => { const [name, at, n] = x.split(':'); return { name, t: tAt(Number(at)), n: Number(n) }; });
  for (const L of LOOPS) for (let i = 0; i < L.n; i++) { const m = await p.evaluate(([t, u]) => window.seat.restMargin(t, u), [L.t, i / L.n]); if (m.worst < MIN) { console.error(`refused: loop ${L.name} frame ${i}: ${m.who} within ${(m.worst * 100).toFixed(1)}% of the edge`); process.exitCode = 1; await b.close(); return; } }
  const t0 = Date.now();
  if (process.env.FILM !== '0') {
    const pngs = path.join(tmp, 'png'); fs.rmSync(pngs, { recursive: true, force: true }); fs.mkdirSync(pngs);
    for (let i = 0; i < N; i++) { await shot(tAt(i), path.join(pngs, `f-${String(i).padStart(3, '0')}.png`)); if (i % 25 === 0) console.log(`frame ${i}/${N} · ${Math.round((Date.now() - t0) / 1000)} s`); }
    execFileSync('python3', [path.join(__dirname, 'encode.py'), pngs, path.join(root, 'app/preview/' + (process.env.DEST || 'seat') + ''), String(OUT)], { stdio: 'inherit' });
  }
  for (const L of LOOPS) {
    const dir = path.join(tmp, 'loop-' + L.name); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    for (let i = 0; i < L.n; i++) { const url = await p.evaluate(([t, u]) => window.seat.restFrame(t, u), [L.t, i / L.n]); fs.writeFileSync(path.join(dir, `f-${String(i).padStart(3, '0')}.png`), Buffer.from(url.split(',')[1], 'base64')); }
    console.log(`loop ${L.name}: ${L.n} frames · ${Math.round((Date.now() - t0) / 1000)} s`);
    execFileSync('python3', [path.join(__dirname, 'encode.py'), dir, path.join(root, 'app/preview/' + (process.env.DEST || 'seat') + '/loop-' + L.name), String(OUT)], { stdio: 'inherit' });
  }
  await b.close();
  if (process.env.FILM === '0') return;
  const kb = (d) => Math.round(fs.readdirSync(d).reduce((s, f) => s + fs.statSync(path.join(d, f)).size, 0) / 1024);
  console.log(`rendered ${N} frames · xl ${kb(path.join(root, 'app/preview/' + (process.env.DEST || 'seat') + '/xl'))} KB · hi ${kb(path.join(root, 'app/preview/' + (process.env.DEST || 'seat') + '/hi'))} KB · lo ${kb(path.join(root, 'app/preview/' + (process.env.DEST || 'seat') + '/lo'))} KB`);
})();

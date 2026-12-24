// Draws the still picture of every card that moves, with the very shader that moves it, so the two always match.
//   node stills.mjs [id ...]      (needs playwright; writes extension/cards/<id>.webp; frames: MOVE=1 node stills.mjs)
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
const here = import.meta.dirname, ext = path.join(here, "../../../extension"), req = createRequire(path.join(ext, "package.json")), { build } = req("esbuild"), { chromium } = createRequire("/")("playwright");
const out = await build({ stdin: { contents: `import * as C from "./card.js"; globalThis.C = C;`, resolveDir: path.join(ext, "src") }, bundle: true, write: false, format: "iife" });
const b = await chromium.launch(), p = await b.newPage(); await p.setContent("<body></body>"); await p.addScriptTag({ content: out.outputFiles[0].text });
p.on("console", (m) => /error/i.test(m.type()) && console.log(m.text()));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : await p.evaluate(() => Object.keys(C.CARDS).filter(C.isLive));
fs.mkdirSync(path.join(here, "out"), { recursive: true });
for (const id of ids) {
  const src = `data:image/webp;base64,${fs.readFileSync(path.join(ext, `cards/${id}-src.webp`)).toString("base64")}`;
  const png = await p.evaluate(async ({ id, src }) => { const i = new Image(); i.src = src; await i.decode(); return C.stillOf(id, i); }, { id, src });
  const f = path.join(here, `out/${id}.png`); fs.writeFileSync(f, Buffer.from(png.split(",")[1], "base64"));
  execFileSync("python3", ["-c", "import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2],quality=int(sys.argv[3]),method=6)", f, path.join(ext, `cards/${id}.webp`), "80"]); console.log(id, fs.statSync(path.join(ext, `cards/${id}.webp`)).size);
}
await b.close();

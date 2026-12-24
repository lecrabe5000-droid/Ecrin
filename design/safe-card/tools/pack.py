"""Models each original in 3D (originals.py) and writes what card.js needs to engrave and move it:
<id>-src.webp, panels side by side (light, depth, outline, second ink; the vault door adds itself without its wheel),
and forms.json (panel count, depth range, the wheel's place). Then stills.mjs draws the still pictures.
   SC=2 python3 pack.py astro hour ...   (needs numpy, scipy, Pillow)"""
import sys, json, os
os.environ["SC"] = "2"
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt
import originals as o
S, W, H, ART = o.S, o.W, o.H, 180
got = {}
o.engrave = lambda L, depth, mask, bg, ink, ink2=None, sel=None, **k: got.update(L=L, D=depth, M=mask, S=np.zeros_like(L) if sel is None else sel) or np.zeros((H, W, 3))
NAME = {"door": "vault", "king": "king", "hour": "hour", "astro": "astro", "jelly": "jelly", "moon": "moon"}
def one(k):
    o.make(NAME[k]); g = dict(got); P = [g["L"], g["D"], g["M"], g["S"]]; w = None
    if k == "door":
        full = o.vault
        def bare(p):
            q = o.rot(o.rot(p, 1, -.42), 0, .18); d, m = full(p); r = np.hypot(q[..., 0], q[..., 1]); a = np.arctan2(q[..., 1], q[..., 0]); z = q[..., 2]
            d = o.cyl(q, 1.75, .28) - .05; d = np.maximum(d, -o.tor(q, (0, 0, .34), 1.42, .05)); d = np.maximum(d, -o.tor(q, (0, 0, .34), 1.0, .035)); m = np.zeros(d.shape, int)
            b = (a + np.pi) % (np.pi / 8) - np.pi / 16; bo = np.sqrt((r * np.cos(b) - 1.58) ** 2 + (r * np.sin(b)) ** 2 + (z - .33) ** 2) - .085; m = np.where(bo < d, 1, m); d = np.minimum(d, bo)
            ri = o.cyl(q - np.array([0, 0, .36]), .9, .06) - .02; m = np.where(ri < d, 2, m); return np.minimum(d, ri), m
        o.vault = bare; o.make("vault"); o.vault = full; P += [got["L"], got["D"]]
        inv = lambda v: o.rot(o.rot(np.array(v, float), 0, -.18), 1, .42); cx, cy, sc = 290, 106, 58
        c, ex, ey = inv([0, 0, .86]), inv([1, 0, 0]), inv([0, 1, 0]); sc /= 1 + .05 * (6 - c[2])  # the view narrows a little with distance
        w = [[cx + sc * c[0], cy - sc * c[1]], [sc * ex[0], -sc * ex[1], sc * ey[0], -sc * ey[1]]]
    m = (g["M"] > .5) & (g["D"] > -4); lo = min(float(P[i][m].min()) for i in (1, 5) if i < len(P)); hi = max(float(P[i][m].max()) for i in (1, 5) if i < len(P))
    near = edt(~m, return_distances=False, return_indices=True)  # past the outline, keep the nearest depth, so edges stay crisp
    for i in (1, 5):
        if i < len(P): P[i] = (P[i][tuple(near)] - lo) / (hi - lo)
    for i in (0, 4):
        if i < len(P): P[i] = P[i][tuple(near)]
    x0 = (353 - ART) * S; im = np.concatenate([np.clip(p[:, x0:], 0, 1) for p in P], 1)
    lost = float((g["M"][:, :x0] > .5).sum()); Image.fromarray((im * 255).round().astype("uint8")).convert("RGB").save(f"out/{k}-src.webp", quality=93, method=6)
    json.dump({"n": len(P), "d": [round(lo, 3), round(hi - lo, 3)], **({"w": [[round(v, 2) for v in a] for a in w]} if w else {})}, open(f"out/{k}.json", "w")); print(k, im.shape, "cut off:", lost, os.path.getsize(f"out/{k}-src.webp"))
os.makedirs("out", exist_ok=True)
for k in sys.argv[1:]: one(k)

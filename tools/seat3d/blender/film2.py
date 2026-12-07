# The Ecrin film in ten scenes, rendered for real (Blender Cycles): the Safe, your coin, and light that means a rule
# (blue: your time, amber: the night, white: your lock, red: someone who isn't you).
# Usage: python film2.py <logos dir> <out dir> <size> <samples> <times> [mode]   (env FROM/TO: only frames FROM..TO-1)
#   times: comma separated film times (0..1), or a JSON file with a list of times (every frame of the film)
#   mode: "frames" (default) renders them; "rest:T:N" renders N frames of the resting loop at T; "probe" prints
#   where things are on screen for each time (frame spacing and margins) without rendering
# Transparent background (the page paints its own colour behind it); soft shadows land on an invisible shadow catcher.
import bpy, bmesh, json, math, sys, os
from mathutils import Matrix, Vector

logo_dir, out_dir, SIZE, SAMPLES, TIMES = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
MODE = sys.argv[6] if len(sys.argv) > 6 else "frames"
TS = json.load(open(TIMES)) if TIMES.endswith(".json") else [float(x) for x in TIMES.split(",")]
LOGOS = ["Bitcoin", "Ethereum", "Solana", "Base", "Arbitrum", "Optimism", "Polygon", "BNB Chain", "Avalanche", "Sui", "HyperEVM", "Tron", "XRP Ledger"]
os.makedirs(out_dir, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = "CYCLES"; S.cycles.device = "CPU"; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True
S.cycles.denoiser = "OPENIMAGEDENOISE"; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = 0.01
S.cycles.max_bounces = 8; S.cycles.glossy_bounces = 4; S.cycles.transmission_bounces = 4; S.cycles.caustics_reflective = False; S.cycles.caustics_refractive = False
S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = SIZE; S.render.resolution_percentage = 100
S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_mode = "RGBA"
S.view_settings.view_transform = "Standard"; S.view_settings.look = "None"; S.view_settings.exposure = 0.0
S.render.threads_mode = "AUTO"
if hasattr(S.render, "compositor_device"): S.render.compositor_device = "CPU"

# three.js (y up, z toward the viewer) to Blender (z up, -y toward the viewer)
C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
def mat3(e):  # three's column-major elements
    return Matrix(((e[0], e[4], e[8], e[12]), (e[1], e[5], e[9], e[13]), (e[2], e[6], e[10], e[14]), (e[3], e[7], e[11], e[15])))
def place(obj, e): obj.matrix_world = C @ mat3(e) @ C.transposed()
def tb(x, y, z): return Vector((x, -z, y))  # a three-space point in Blender

def srgb(h):
    def lin(c): c /= 255; return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin((h >> 16) & 255), lin((h >> 8) & 255), lin(h & 255), 1)

# ---------- materials ----------
# STYLE=min (default): the minimal look: a slimmer Safe in soft satin blue, finer lines, a hairline dial and lock ring
MIN = os.environ.get("STYLE", "min") == "min"
def principled(name, color, metal=0.0, rough=0.3, coat=0.0, coat_rough=0.03, emit=None, emit_attr=None, emit_k=1.0, aniso=0.0, image=None, bump_img=None, alpha_attr=True):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    b = N["Principled BSDF"]; b.inputs["Base Color"].default_value = srgb(color) if isinstance(color, int) else color
    b.inputs["Metallic"].default_value = metal; b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = coat_rough
    if aniso: b.inputs["Anisotropic"].default_value = aniso
    if image:
        tx = N.new("ShaderNodeTexImage"); tx.image = bpy.data.images.load(image); tx.interpolation = "Cubic"; L.new(tx.outputs["Color"], b.inputs["Base Color"])
        if bump_img:
            bw = N.new("ShaderNodeRGBToBW"); bp = N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.35; bp.inputs["Distance"].default_value = 0.004
            L.new(tx.outputs["Color"], bw.inputs["Color"]); L.new(bw.outputs["Val"], bp.inputs["Height"]); L.new(bp.outputs["Normal"], b.inputs["Normal"]); L.new(bp.outputs["Normal"], b.inputs["Coat Normal"])
    if emit is not None:
        b.inputs["Emission Color"].default_value = srgb(emit)
        if emit_attr:
            at = N.new("ShaderNodeAttribute"); at.attribute_type = "OBJECT"; at.attribute_name = emit_attr
            mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = emit_k
            L.new(at.outputs["Fac"], mu.inputs[0]); L.new(mu.outputs[0], b.inputs["Emission Strength"])
        else: b.inputs["Emission Strength"].default_value = emit_k
    if alpha_attr:  # fades: the object's "op" property
        at = N.new("ShaderNodeAttribute"); at.attribute_type = "OBJECT"; at.attribute_name = "op"; L.new(at.outputs["Fac"], b.inputs["Alpha"])
    return m

def emission(name, color, attr="op", k=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    for n in list(N): N.remove(n)
    o = N.new("ShaderNodeOutputMaterial"); e = N.new("ShaderNodeEmission"); e.inputs["Color"].default_value = srgb(color)
    at = N.new("ShaderNodeAttribute"); at.attribute_type = "OBJECT"; at.attribute_name = attr
    mu = N.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; mu.inputs[1].default_value = k
    L.new(at.outputs["Fac"], mu.inputs[0]); L.new(mu.outputs[0], e.inputs["Strength"])
    tr = N.new("ShaderNodeBsdfTransparent"); mx = N.new("ShaderNodeMixShader"); op = N.new("ShaderNodeAttribute"); op.attribute_type = "OBJECT"; op.attribute_name = "op"
    L.new(op.outputs["Fac"], mx.inputs["Fac"]); L.new(tr.outputs[0], mx.inputs[1]); L.new(e.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs["Surface"])
    return m

BLUE = principled("ecrin blue", 0x2148EE, metal=0.04, rough=0.44, coat=0.3, coat_rough=0.2) if MIN else principled("ecrin blue", 0x1F45F0, metal=0.18, rough=0.36, coat=0.7, coat_rough=0.09)
WHITE = principled("mark", 0xFFFFFF, metal=0.0, rough=0.18, coat=1.0, coat_rough=0.04)
GEM = principled("gem", 0xFFFFFF, metal=0.0, rough=0.06, coat=1.0, coat_rough=0.02, emit=0x7F9BFF, emit_attr="glow", emit_k=1.2)
SEAM = principled("seam", 0x081556, metal=0.0, rough=0.6, emit=0x8FA8FF, emit_attr="glow", emit_k=9.0)
STEEL = principled("steel", 0xE9ECF2, metal=1.0, rough=0.16, aniso=0.0)
STEEL_SATIN = principled("satin steel", 0xC9CED8, metal=1.0, rough=0.34, aniso=0.5)
TICK = principled("ticks", 0x6E7686, metal=1.0, rough=0.4)

def obj_from(mesh, name, mat=None, parent=None, smooth=True):
    o = bpy.data.objects.new(name, mesh); S.collection.objects.link(o)
    if mat: o.data.materials.append(mat)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if parent: o.parent = parent
    o["op"] = 1.0; o["glow"] = 0.0
    return o

def empty(name):
    e = bpy.data.objects.new(name, None); S.collection.objects.link(e); return e

def ring_mesh(name, outer, inner):  # a flat ring between two closed polylines with the same number of points (XZ plane)
    me = bpy.data.meshes.new(name); bm = bmesh.new(); n = len(outer)
    vo = [bm.verts.new((x, 0, z)) for x, z in outer]; vi = [bm.verts.new((x, 0, z)) for x, z in inner]
    for i in range(n): j = (i + 1) % n; bm.faces.new((vo[i], vo[j], vi[j], vi[i]))
    bm.to_mesh(me); bm.free(); return me

def rounded(pts, r, seg=14):  # polygon with quadratic round corners, sampled
    out = []; n = len(pts)
    for i in range(n):
        c, p, q = pts[i], pts[(i - 1) % n], pts[(i + 1) % n]
        la, lb = math.dist(c, p), math.dist(q, c)
        a = [c[k] + (p[k] - c[k]) * min(0.45, r / la) for k in (0, 1)]; b = [c[k] + (q[k] - c[k]) * min(0.45, r / lb) for k in (0, 1)]
        for s in range(seg + 1):
            t = s / seg; out.append(tuple((1 - t) ** 2 * a[k] + 2 * (1 - t) * t * c[k] + t * t * b[k] for k in (0, 1)))
    return out

def rrect(w, r, seg=14):
    h = w / 2; return rounded([(-h, -h), (h, -h), (h, h), (-h, h)], r, seg)

def resample(poly, n):  # n points evenly along a closed polyline
    L = [0.0]
    for i in range(len(poly)): L.append(L[-1] + math.dist(poly[i], poly[(i + 1) % len(poly)]))
    tot = L[-1]; out = []; j = 0
    for k in range(n):
        d = tot * k / n
        while L[j + 1] < d: j += 1
        a, b = poly[j], poly[(j + 1) % len(poly)]; f = (d - L[j]) / max(1e-9, L[j + 1] - L[j]); out.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
    return out

# ---------- the Safe ----------
TW, TD = (2.3, 0.6) if MIN else (2.3, 1.05)
tile = empty("tile")
bpy.ops.mesh.primitive_cube_add(size=1); body = bpy.context.object; body.name = "body"; body.scale = (TW, TD, TW); bpy.ops.object.transform_apply(scale=True)
bv = body.modifiers.new("bevel", "BEVEL"); bv.width = 0.22 if MIN else 0.3; bv.segments = 16 if MIN else 12; bv.limit_method = "NONE"; bv.harden_normals = False
body.data.materials.append(BLUE); body.parent = tile; body["op"] = 1.0
# the door seam (a groove round the face) and the slot (a cut along the crest)
seam_out, seam_in = resample(rrect(1.66, 0.29), 240), resample(rrect(1.62, 0.27), 240)
cut = obj_from(ring_mesh("seamcut", seam_out, seam_in), "seamcut"); sd = cut.modifiers.new("s", "SOLIDIFY"); sd.thickness = 0.06; sd.offset = 0
cut.location = (0, -TD / 2, 0); cut.display_type = "WIRE"; cut.hide_render = True
bpy.ops.mesh.primitive_cube_add(size=1); slotcut = bpy.context.object; slotcut.scale = (1.02, 0.17, 0.5); slotcut.location = (0, 0, TW / 2); slotcut.hide_render = True
bpy.ops.object.transform_apply(scale=True)
sbv = slotcut.modifiers.new("b", "BEVEL"); sbv.width = 0.03; sbv.segments = 4
for c in (slotcut,):  # the face stays clean: only the slot is cut (no door seam)
    bo = body.modifiers.new("cut " + c.name, "BOOLEAN"); bo.object = c; bo.operation = "DIFFERENCE"; bo.solver = "EXACT"
    c.parent = tile
# the light inside: a glowing strip at the bottom of the seam groove and inside the slot
glow_seam = obj_from(ring_mesh("seamglow", resample(rrect(1.655, 0.285), 240), resample(rrect(1.625, 0.275), 240)), "seamglow", SEAM, tile); glow_seam.location = (0, -TD / 2 + 0.022, 0); bpy.data.objects.remove(glow_seam, do_unlink=True); bpy.data.objects.remove(cut, do_unlink=True)
bpy.ops.mesh.primitive_plane_add(size=1); sl = bpy.context.object; sl.scale = (1.0, 0.15, 1); sl.location = (0, 0, TW / 2 - 0.16); bpy.ops.object.transform_apply(scale=True)
sl.data.materials.append(SEAM); sl.parent = tile; sl["op"] = 1.0; sl["glow"] = 0.0
# a light inside the slot, so the glow really lights the coin and the room above
bpy.ops.object.light_add(type="AREA"); slot_light = bpy.context.object; slot_light.data.shape = "RECTANGLE"; slot_light.data.size = 0.9; slot_light.data.size_y = 0.12
slot_light.data.color = (0.55, 0.65, 1.0); slot_light.location = (0, 0, TW / 2 - 0.05); slot_light.rotation_euler = (math.pi, 0, 0); slot_light.parent = tile
# the mark: the white diamond outline raised on the face, and the gem
U = TW / 30; A, B, SW = 7.7 * U, 9.09 * U, (1.15 if MIN else 1.7) * U; Dk = A * B / math.hypot(A, B)
def kite(t): f = (Dk + t) / Dk; return [(0, B * f), (A * f, 0), (0, -B * f), (-A * f, 0)]
mo, mi = resample(rounded(kite(SW / 2), SW * 0.9), 400), resample(rounded(kite(-SW / 2), SW * 0.25), 400)
mark = obj_from(ring_mesh("mark", mo, mi), "mark", WHITE, tile)
ms = mark.modifiers.new("s", "SOLIDIFY"); ms.thickness = 0.035 if MIN else 0.06; ms.offset = 0
mb = mark.modifiers.new("b", "BEVEL"); mb.width = 0.014; mb.segments = 5; mb.limit_method = "ANGLE"
mark.location = (0, -TD / 2 - 0.026, 0)
def gem_mesh():
    r, k, hT, hP = 3.23 * U, 0.5, 0.1, 0.05
    O = [(0, r * 1.18, 0), (r, 0, 0), (0, -r * 1.18, 0), (-r, 0, 0)]; T = [(x * k, y * k, hT) for x, y, _ in O]; Bt = (0, 0, -hP)
    V = []; F = []
    def tri(a, b, c): i = len(V); V.extend([tb(*a), tb(*b), tb(*c)]); F.append((i, i + 1, i + 2))
    for i in range(4): n = (i + 1) % 4; tri(O[i], O[n], T[i]); tri(O[n], T[n], T[i]); tri(O[n], O[i], Bt)
    tri(T[0], T[1], T[2]); tri(T[0], T[2], T[3])
    me = bpy.data.meshes.new("gem"); me.from_pydata([tuple(v) for v in V], [], F); me.update(); return me
gem = obj_from(gem_mesh(), "gem", GEM, tile, smooth=False); gem.location = tb(0, 0, TD / 2 + 0.03)

# ---------- coins ----------
CR, CT = (0.42, 0.075) if MIN else (0.42, 0.12)
def coin_obj(name, logo):
    root = empty("coin " + name)
    bpy.ops.mesh.primitive_cylinder_add(vertices=300, radius=CR, depth=CT); e = bpy.context.object; e.name = name + " edge"
    for v in e.data.vertices:  # reeded edge
        a = math.atan2(v.co.y, v.co.x); k = 1 + 0.008 * math.cos(a * 150); v.co.x *= k; v.co.y *= k
    eb = e.modifiers.new("b", "BEVEL"); eb.width = 0.012; eb.segments = 4; eb.limit_method = "ANGLE"
    e.data.materials.append(STEEL); e.parent = root; e["op"] = 1.0
    for p in e.data.polygons: p.use_smooth = True
    face_mat = principled("face " + name, 0xFFFFFF, metal=0.0, rough=0.4, coat=0.35, coat_rough=0.08, image=logo, bump_img=True)
    for sg in (1, -1):
        bpy.ops.mesh.primitive_circle_add(vertices=200, radius=CR - 0.04, fill_type="NGON"); f = bpy.context.object; f.name = name + " face"
        f.location = (0, 0, sg * (CT / 2 + 0.002)); f.data.materials.append(face_mat); f.parent = root; f["op"] = 1.0
        me = f.data; uv = me.uv_layers[0] if len(me.uv_layers) else me.uv_layers.new()
        for li, l in enumerate(me.loops):
            co = me.vertices[l.vertex_index].co; u, v = co.x / (2 * (CR - 0.04)) + 0.5, co.y / (2 * (CR - 0.04)) + 0.5
            uv.data[li].uv = (u, v) if sg > 0 else (1 - u, v)
        f.rotation_euler = (0, 0, -math.pi / 2 if sg > 0 else math.pi / 2)
        bpy.ops.mesh.primitive_torus_add(major_radius=CR - 0.025, minor_radius=0.02, major_segments=160, minor_segments=14); t = bpy.context.object
        t.location = (0, 0, sg * (CT / 2 - 0.004)); t.data.materials.append(STEEL); t.parent = root; t["op"] = 1.0
        for p in t.data.polygons: p.use_smooth = True
    return root
LOGO = {n: os.path.join(logo_dir, n.replace(" ", "_") + ".png") for n in LOGOS}

def set_op(root, o):
    root.hide_render = o < 0.01
    for c in [root] + list(root.children_recursive): c["op"] = o; c.hide_render = o < 0.01

# coin geometry is built in Blender-local = three-local mapped (axis along z = three's y)
coin = coin_obj("eth", LOGO["Ethereum"])
nets = [coin_obj("net%d" % i, LOGO[n]) for i, n in enumerate(LOGOS)]
coinB = coin_obj("sol", LOGO["Solana"])

# ---------- the timer: a machined steel dial, engraved ticks, the time left as light ----------
timer = empty("timer")
def torus(R, r, mat, parent, segs=200):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=segs, minor_segments=16); t = bpy.context.object
    t.rotation_euler = (math.pi / 2, 0, 0); t.data.materials.append(mat); t.parent = parent; t["op"] = 1.0
    for p in t.data.polygons: p.use_smooth = True
    return t
TR = 0.72
RING_MIN = MIN  # minimal dial: one fine satin hairline, twelve small marks, no wide steel plate
torus(TR, 0.011 if RING_MIN else 0.022, STEEL_SATIN if RING_MIN else STEEL, timer)
if RING_MIN:
    for i in range(12):
        a = i / 12 * math.tau
        bpy.ops.mesh.primitive_cube_add(size=1); k = bpy.context.object; k.scale = (0.008, 0.008, 0.035)
        rr = TR + 0.07; k.location = (math.sin(a) * rr, -0.005, math.cos(a) * rr); k.rotation_euler = (0, a, 0); k.data.materials.append(TICK); k.parent = timer; k["op"] = 1.0
if not RING_MIN:
  pl = obj_from(ring_mesh("plate", [(math.cos(a) * (TR + 0.15), math.sin(a) * (TR + 0.15)) for a in [i / 200 * math.tau for i in range(200)]], [(math.cos(a) * (TR - 0.06), math.sin(a) * (TR - 0.06)) for a in [i / 200 * math.tau for i in range(200)]]), "plate", STEEL_SATIN, timer)
  pls = pl.modifiers.new("s", "SOLIDIFY"); pls.thickness = 0.03; pls.offset = 0; pl.location = (0, 0.03, 0)
  for i in range(72):
    a = i / 72 * math.tau; big = i % 6 == 0
    bpy.ops.mesh.primitive_cube_add(size=1); k = bpy.context.object; k.scale = (0.014 if big else 0.009, 0.012, 0.08 if big else 0.04)
    rr = TR + 0.075; k.location = (math.sin(a) * rr, -0.005, math.cos(a) * rr); k.rotation_euler = (0, a, 0); k.data.materials.append(TICK); k.parent = timer; k["op"] = 1.0
ARC_BLUE = emission("arc blue", 0x3F68FF, "op", 2.6); ARC_AMBER = emission("arc amber", 0xFFA94D, "op", 2.6); HEAD = emission("head", 0xFFFFFF, "op", 4.0)
arc_curve = bpy.data.curves.new("arc", "CURVE"); arc_curve.dimensions = "3D"; arc_curve.bevel_depth = 0.018 if MIN else 0.03; arc_curve.bevel_resolution = 6
arc = bpy.data.objects.new("arc", arc_curve); S.collection.objects.link(arc); arc.parent = timer; arc["op"] = 1.0; arc_curve.materials.append(ARC_BLUE)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.035 if MIN else 0.05, segments=24, ring_count=12); head = bpy.context.object; head.data.materials.append(HEAD); head.parent = timer; head["op"] = 1.0
# scene 9: the limit you set on a calm day (a steel stop on the dial) and what tried to go past it (a faint arc)
ghost_curve = bpy.data.curves.new("ghost", "CURVE"); ghost_curve.dimensions = "3D"; ghost_curve.bevel_depth = 0.02; ghost_curve.bevel_resolution = 6
ghost = bpy.data.objects.new("ghost", ghost_curve); S.collection.objects.link(ghost); ghost.parent = timer; ghost["op"] = 1.0
ghost_curve.materials.append(emission("ghost", 0x3F68FF, "op", 2.0))
stop = empty("stop"); stop.parent = timer
bpy.ops.mesh.primitive_cube_add(size=1); _sp = bpy.context.object; _sp.scale = (0.06, 0.08, 0.36); bpy.ops.object.transform_apply(scale=True)
_spb = _sp.modifiers.new("b", "BEVEL"); _spb.width = 0.015; _spb.segments = 4; _sp.data.materials.append(principled("stop", 0x1A1F2B, metal=0.9, rough=0.3, coat=0.6)); _sp.parent = stop; _sp["op"] = 1.0
for _p in _sp.data.polygons: _p.use_smooth = True
# scene 7: a small steel notch at the top of the dial, where the amber time runs out: morning
bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.06, depth=0.13); morning = bpy.context.object; morning.location = (0, -0.01, TR + 0.25); morning.rotation_euler = (0, math.pi, 0)
morning.data.materials.append(principled("morning", 0xFFB15C, metal=0.4, rough=0.25, emit=0xFFA94D, emit_k=1.6)); morning.parent = timer; morning["op"] = 1.0
def arc_pts(a0, a1, n, r=TR, y=-0.03):
    return [(math.sin(a0 + (a1 - a0) * i / (n - 1)) * r, y, math.cos(a0 + (a1 - a0) * i / (n - 1)) * r, 1) for i in range(n)]
def time_left(p, warm):
    arc_curve.splines.clear(); n = max(4, int(240 * p)); sp = arc_curve.splines.new("POLY"); sp.points.add(n - 1)
    for i in range(n):
        a = math.tau * p * i / (n - 1); sp.points[i].co = (math.sin(a) * TR, -0.03, math.cos(a) * TR, 1)
    a = math.tau * p; head.location = (math.sin(a) * TR, -0.04, math.cos(a) * TR)
    arc_curve.materials[0] = ARC_AMBER if warm else ARC_BLUE

# ---------- the lock bezel (heavy machined ring with teeth) ----------
bezel = empty("bezel"); BR = 1.9
torus(BR, 0.014 if MIN else 0.06, STEEL_SATIN if MIN else STEEL, bezel, 320)
if not MIN: torus(BR + 0.2, 0.012, STEEL_SATIN, bezel, 320)
for i in range(12 if MIN else 120):
    a = i / (12 if MIN else 120) * math.tau; big = MIN or i % 10 == 0
    bpy.ops.mesh.primitive_cube_add(size=1); k = bpy.context.object; k.scale = (0.008, 0.01, 0.045) if MIN else (0.014, 0.02, 0.11 if big else 0.05)
    rr = BR + 0.11; k.location = (math.sin(a) * rr, 0, math.cos(a) * rr); k.rotation_euler = (0, a, 0); k.data.materials.append(STEEL); k.parent = bezel; k["op"] = 1.0
bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=0.07, depth=0.16); idx = bpy.context.object; idx.location = (0, 0, BR + 0.33); idx.rotation_euler = (0, math.pi, 0)
idx.data.materials.append(principled("index", 0x2F5BFF, metal=0.3, rough=0.2, emit=0x2F5BFF, emit_k=2.0)); idx.parent = bezel; idx["op"] = 1.0

# ---------- the studio: soft boxes, a light that sweeps at each change of scene ----------
def area(name, size, size_y, loc, target, energy, color=(1, 1, 1)):
    bpy.ops.object.light_add(type="AREA", location=loc); l = bpy.context.object; l.name = name; l.data.shape = "RECTANGLE"; l.data.size = size; l.data.size_y = size_y
    l.data.energy = energy; l.data.color = color
    d = (Vector(target) - Vector(loc)); l.rotation_euler = d.to_track_quat("-Z", "Y").to_euler(); return l
key = area("key", 3.6, 2.6, tb(1.2, 9, 3.5), tb(0, 0.3, 0), 700)
fill = area("fill", 8, 3, tb(0, 1.5, 11), tb(0, 0.3, 0), 160)
stripL = area("strip L", 1.0, 9, tb(-7, 1, 2.5), tb(0, 0.3, 0), 420)
stripR = area("strip R", 1.0, 9, tb(7, 1, 1.5), tb(0, 0.3, 0), 260, (0.78, 0.85, 1))
back = area("back", 7, 3, tb(0, 3, -8), tb(0, 0.3, 0), 320, (0.5, 0.62, 1))
sweepL = area("sweep", 0.5, 14, tb(-30, 1, 7), tb(0, 0.3, 0), 0)
for l in (fill, stripL, stripR, back, sweepL): l.data.use_shadow = False  # only the key casts the shadow on the floor
# the room the gloss reflects: dark below, a soft bright ceiling above (so every face falls off from light to deep blue)
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True; WN = world.node_tree.nodes; WL = world.node_tree.links
bg = WN["Background"]; bg.inputs["Strength"].default_value = 1.0
tc = WN.new("ShaderNodeTexCoord"); sep = WN.new("ShaderNodeSeparateXYZ"); ramp = WN.new("ShaderNodeValToRGB")
WL.new(tc.outputs["Generated"], sep.inputs[0]); WL.new(sep.outputs["Z"], ramp.inputs["Fac"]); WL.new(ramp.outputs["Color"], bg.inputs["Color"])
cr = ramp.color_ramp; cr.elements[0].position = 0.42; cr.elements[0].color = (0.012, 0.013, 0.018, 1); cr.elements[1].position = 0.75; cr.elements[1].color = (0.55, 0.58, 0.66, 1)
e = cr.elements.new(0.52); e.color = (0.09, 0.1, 0.13, 1)
# the floor: only its shadow is kept
bpy.ops.mesh.primitive_plane_add(size=60, location=tb(0, -2.05, 0)); floor = bpy.context.object; floor.is_shadow_catcher = True
floor.data.materials.append(principled("floor", 0xFFFFFF, rough=1.0, alpha_attr=False))
floor.visible_diffuse = False; floor.visible_glossy = False; floor.visible_transmission = False  # only its shadow, no light bounced from it

# light that glows: a soft bloom, kept in the transparency so it shows on any page colour
S.compositing_node_group = cg = bpy.data.node_groups.new("comp", "CompositorNodeTree"); CN = cg.nodes; CL = cg.links
cg.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
rl = CN.new("CompositorNodeRLayers"); gl = CN.new("CompositorNodeGlare"); gl.inputs["Type"].default_value = "Bloom"; gl.inputs["Quality"].default_value = "High"
gl.inputs["Threshold"].default_value = 0.8; gl.inputs["Strength"].default_value = 0.7; gl.inputs["Size"].default_value = 0.7
CL.new(rl.outputs["Image"], gl.inputs["Image"])
si, sg_ = CN.new("CompositorNodeSeparateColor"), CN.new("CompositorNodeSeparateColor"); CL.new(rl.outputs["Image"], si.inputs[0]); CL.new(gl.outputs["Glare"], sg_.inputs[0])
cc = CN.new("CompositorNodeCombineColor")
for ch in ("Red", "Green", "Blue"):
    ad = CN.new("ShaderNodeMath"); ad.operation = "ADD"; CL.new(si.outputs[ch], ad.inputs[0]); CL.new(sg_.outputs[ch], ad.inputs[1]); CL.new(ad.outputs[0], cc.inputs[ch])
# the floor shadow, lighter: split the shadow out of the transparency (the shadow catcher pass) and keep SHADOW_K of it
SHADOW_K = 0.5
S.view_layers[0].cycles.use_pass_shadow_catcher = True
def M(op, a, b=None, clamp=False):
    n = CN.new("ShaderNodeMath"); n.operation = op; n.use_clamp = clamp
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: CL.new(v, n.inputs[i])
    return n.outputs[0]
scb = CN.new("CompositorNodeRGBToBW"); CL.new(rl.outputs["Shadow Catcher"], scb.inputs[0])
sh = M("SUBTRACT", 1.0, scb.outputs[0], True); A0 = si.outputs["Alpha"]
objA = M("DIVIDE", M("SUBTRACT", A0, sh, True), M("MAXIMUM", M("SUBTRACT", 1.0, sh), 0.0001), True)
A1 = M("ADD", objA, M("MULTIPLY", M("MULTIPLY", M("SUBTRACT", 1.0, objA), sh), SHADOW_K), True)
bw = CN.new("CompositorNodeRGBToBW"); CL.new(gl.outputs["Glare"], bw.inputs[0])
CL.new(M("MAXIMUM", A1, bw.outputs[0], True), cc.inputs["Alpha"])
go = CN.new("NodeGroupOutput"); CL.new(cc.outputs[0], go.inputs[0])

cam_data = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cam_data); S.collection.objects.link(cam); S.camera = cam
cam_data.sensor_fit = "VERTICAL"; cam_data.clip_start = 0.1; cam_data.clip_end = 200


# ======================= new cast for the ten scenes =======================
from mathutils import Euler
RED = emission("red", 0xFF3B4D, "op", 6.0)
RAIL = emission("rail", 0x4A73FF, "op", 3.2)
RAIL_DIM = principled("rail dim", 0x9AA6C4, metal=0.6, rough=0.35)
WARM = emission("guardian", 0xE8EEFF, "op", 9.0)
GLASS = bpy.data.materials.new("glass"); GLASS.use_nodes = True
_b = GLASS.node_tree.nodes["Principled BSDF"]; _b.inputs["Base Color"].default_value = (0.92, 0.94, 1, 1); _b.inputs["Roughness"].default_value = 0.32
_b.inputs["Transmission Weight"].default_value = 1.0; _b.inputs["IOR"].default_value = 1.45; _b.inputs["Coat Weight"].default_value = 0.4
_at = GLASS.node_tree.nodes.new("ShaderNodeAttribute"); _at.attribute_type = "OBJECT"; _at.attribute_name = "op"; GLASS.node_tree.links.new(_at.outputs["Fac"], _b.inputs["Alpha"])
DOT = emission("dot", 0x3F68FF, "op", 5.0); BAR = principled("bar", 0x5B6478, rough=0.5)

def tube_curve(name, mat, depth):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = depth; cu.bevel_resolution = 6; cu.use_fill_caps = True
    o = bpy.data.objects.new(name, cu); S.collection.objects.link(o); cu.materials.append(mat); o["op"] = 1.0; return o
def set_curve(o, pts3):  # points in three-space
    cu = o.data; cu.splines.clear(); sp = cu.splines.new("POLY"); sp.points.add(len(pts3) - 1)
    for i, p in enumerate(pts3): v = tb(*p); sp.points[i].co = (v.x, v.y, v.z, 1)

# 03 alerts: a frosted glass card (a notification), and signal rings going out from the Safe
card = empty("card")
bpy.ops.mesh.primitive_cube_add(size=1); cb = bpy.context.object; cb.scale = (1.5, 0.05, 0.62); bpy.ops.object.transform_apply(scale=True)
cbv = cb.modifiers.new("b", "BEVEL"); cbv.width = 0.12; cbv.segments = 8; cb.data.materials.append(GLASS); cb.parent = card; cb["op"] = 1.0
for p in cb.data.polygons: p.use_smooth = True
bpy.ops.mesh.primitive_cube_add(size=1); d0 = bpy.context.object; d0.scale = (0.3, 0.06, 0.3); bpy.ops.object.transform_apply(scale=True)
_dv = d0.modifiers.new("b", "BEVEL"); _dv.width = 0.07; _dv.segments = 6; d0.location = (-0.5, -0.05, 0.0); d0.data.materials.append(BLUE); d0.parent = card; d0["op"] = 1.0
for p in d0.data.polygons: p.use_smooth = True
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.035, segments=16, ring_count=8); d1 = bpy.context.object; d1.location = (0.58, -0.05, 0.14); d1.data.materials.append(DOT); d1.parent = card; d1["op"] = 1.0
for i, (w, z) in enumerate([(0.66, 0.1), (0.44, -0.1)]):
    bpy.ops.mesh.primitive_cube_add(size=1); br = bpy.context.object; br.scale = (w, 0.01, 0.055); br.location = (-0.26 + w / 2, -0.035, z); br.data.materials.append(BAR); br.parent = card; br["op"] = 1.0
rings = []
def arc_tube(name, R, rt, a0, a1, nu=140, nv=8):  # a thin tube along part of a circle (XY plane), with closed ends
    vs, fs = [], []
    for i in range(nu + 1):
        a = a0 + (a1 - a0) * i / nu; c, d = math.cos(a), math.sin(a)
        for j in range(nv): b = math.tau * j / nv; vs.append(((R + rt * math.cos(b)) * c, (R + rt * math.cos(b)) * d, rt * math.sin(b)))
    for i in range(nu):
        for j in range(nv): fs.append((i * nv + j, i * nv + (j + 1) % nv, (i + 1) * nv + (j + 1) % nv, (i + 1) * nv + j))
    fs.append(tuple(range(nv - 1, -1, -1))); fs.append(tuple(nu * nv + j for j in range(nv)))
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.update()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
for i in range(2):
    # radar arcs that open to the right, away from the Safe: a full circle around the coin would cut through the Safe
    r = arc_tube("sig%d" % i, 1.0, 0.012, -math.radians(62), math.radians(62))
    r.data.materials.append(RAIL); r["op"] = 1.0; rings.append(r)   # in Blender's XY plane; turned to face the camera below

# 05 the thief: a red line that reaches in, held at the first of seven gates (rules only loosen slowly: 7 days)
gates = []
for i in range(7):
    g = empty("gate%d" % i)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.3, minor_radius=0.028, major_segments=96, minor_segments=12); r = bpy.context.object
    r.rotation_euler = (math.pi / 2, 0, 0.9); r.data.materials.append(STEEL); r.parent = g; r["op"] = 1.0
    for p in r.data.polygons: p.use_smooth = True
    gates.append(g)
thread = tube_curve("thread", RED, 0.026); thread.hide_render = True
REDGLASS = principled("red key", 0xE0283C, metal=0.6, rough=0.22, coat=1.0, emit=0xFF3B4D, emit_k=0.6)
rkey = empty("red key")
def _part(op, mat, **kw):
    getattr(bpy.ops.mesh, op)(**kw); o = bpy.context.object; o.data.materials.append(mat); o.parent = rkey; o["op"] = 1.0
    for p_ in o.data.polygons: p_.use_smooth = True
    return o
_b1 = _part("primitive_torus_add", REDGLASS, major_radius=0.2, minor_radius=0.05, major_segments=64, minor_segments=14); _b1.rotation_euler = (math.pi / 2, 0, 0); _b1.location = (0, 0, 0.62)
_s1 = _part("primitive_cylinder_add", REDGLASS, radius=0.04, depth=0.75, vertices=32); _s1.location = (0, 0, 0.05)
for _i, (_z, _h) in enumerate([(-0.18, 0.12), (-0.05, 0.08), (0.08, 0.1)]):
    _t = _part("primitive_cube_add", REDGLASS, size=1); _t.scale = (0.12, 0.05, 0.05 if _i != 1 else 0.06); _t.location = (0.08, 0, _z)
days = []   # seven arcs round the Safe: the change waits seven days
DAY_DIM = principled("day", 0xB8C0D0, metal=1.0, rough=0.3)
for i in range(7):
    o = tube_curve("day%d" % i, DAY_DIM, 0.022); days.append(o)
dayfill = tube_curve("dayfill", RED, 0.03)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, segments=24, ring_count=12); rhead = bpy.context.object; rhead.data.materials.append(RED); rhead["op"] = 1.0

# 06 trusted: a rail of light to an address you trusted, a fill that stops at your daily limit
rail = tube_curve("rail", RAIL_DIM, 0.016); railfill = tube_curve("railfill", RAIL, 0.03)
marker = empty("marker")
torus(0.3, 0.03, STEEL, marker, 120)
bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.24, depth=0.02); md = bpy.context.object; md.rotation_euler = (math.pi / 2, 0, 0); md.data.materials.append(principled('marker face', 0xDCE4FF, metal=0.0, rough=0.4)); md.hide_render = True; md.parent = marker; md["op"] = 1.0
limit = empty("limit"); bpy.ops.mesh.primitive_cube_add(size=1); lm = bpy.context.object; lm.scale = (0.03, 0.03, 0.42); lm.data.materials.append(WARM); lm.parent = limit; lm["op"] = 1.0

# 09 the guardian: a small light with a steel halo; its beam reaches only a withdrawal you already asked for
guard = empty("guardian")
# a steel medallion, made like the coins, with an Ecrin-blue shield on its face
bpy.ops.mesh.primitive_cylinder_add(vertices=200, radius=0.31, depth=0.07); gd = bpy.context.object; gd.rotation_euler = (math.pi / 2, 0, 0)
_gb = gd.modifiers.new("b", "BEVEL"); _gb.width = 0.01; _gb.segments = 3; _gb.limit_method = "ANGLE"
gd.data.materials.append(principled("guardian face", 0x2B303B, metal=1.0, rough=0.38, aniso=0.4)); gd.parent = guard; gd["op"] = 1.0
for p in gd.data.polygons: p.use_smooth = True
torus(0.31, 0.022, STEEL, guard, 160)
def _shield(n=28):  # a heater shield in the XZ plane: a gently arched top, straight sides, then curving in to the point
    W2, TOPZ, SIDEZ, TIP = 0.165, 0.17, 0.0, -0.22
    top = [(-W2 + 2 * W2 * j / n, TOPZ + 0.02 * math.cos(math.pi * (-W2 + 2 * W2 * j / n) / (2 * W2))) for j in range(n + 1)]
    right = [(W2, TOPZ - (TOPZ - SIDEZ) * j / 6) for j in range(1, 7)]
    curve = [(W2 * (1 - (j / n) ** 1.9), SIDEZ + (TIP - SIDEZ) * j / n) for j in range(1, n + 1)]
    pts = top + right + curve
    pts += [(-x, z) for x, z in reversed(curve[:-1])] + [(-W2, z) for x, z in reversed(right)]
    return pts
_me = bpy.data.meshes.new("shield"); _bm = bmesh.new(); _vs = [_bm.verts.new((x, 0, z)) for x, z in _shield()]; _f = _bm.faces.new(_vs); bmesh.ops.triangulate(_bm, faces=[_f], quad_method="BEAUTY", ngon_method="BEAUTY"); _bm.to_mesh(_me); _bm.free()
gsh = bpy.data.objects.new("shield", _me); S.collection.objects.link(gsh); gsh.location = (0, -0.062, 0.0)
_so = gsh.modifiers.new("s", "SOLIDIFY"); _so.thickness = 0.04; _so.offset = 0.0
gsh.data.materials.append(principled("shield", 0x2A52FF, metal=0.15, rough=0.3, coat=0.8, coat_rough=0.06, emit=0x3F68FF, emit_k=0.9)); gsh.parent = guard; gsh["op"] = 1.0
beam = tube_curve("beam", RAIL, 0.007)

for l in (fill, stripL, stripR, back, sweepL): pass

# ======================= the timeline =======================
def clamp(x, a=0.0, b=1.0): return min(b, max(a, x))
def seg(t, a, b): return clamp((t - a) / (b - a))
def ease(x): return 4 * x ** 3 if x < 0.5 else 1 - (-2 * x + 2) ** 3 / 2
def out(x): return 1 - (1 - x) ** 3
def mix(a, b, k): return a + (b - a) * k
def vmix(a, b, k): return [mix(a[i], b[i], k) for i in range(3)]
def kf(t, keys):
    if t <= keys[0][0]: return keys[0][1]
    for i in range(1, len(keys)):
        if t <= keys[i][0]:
            (a, va), (b, vb) = keys[i - 1], keys[i]; k = ease((t - a) / (b - a))
            return [mix(x, y, k) for x, y in zip(va, vb)] if isinstance(va, (list, tuple)) else mix(va, vb, k)
    return keys[-1][1]

# the ten resting moments (the page's scenes rest exactly here)
R_ = [0, 0.115, 0.215, 0.32, 0.425, 0.53, 0.635, 0.74, 0.845, 1.0]
def W(i): return (R_[i] + 0.035, R_[i + 1] - 0.03)   # the change from scene i to scene i+1
def go(t, i): a, b = W(i); return ease(seg(t, a, b))
Y0 = 0.28; TOP = Y0 + TW / 2
OUT = [2.05, Y0 - 0.15, 0.55]; ABOVE = [0, TOP + 0.95, 0.05]; IN = [0, TOP - 0.66, 0]
MARK = [3.0, Y0 - 0.55, 0.2]

def M3(pos, rx=0.0, ry=0.0, rz=0.0, s=1.0):  # a three-space transform
    return Matrix.Translation(Vector(pos)) @ Euler((rx, ry, rz), "ZYX").to_matrix().to_4x4() @ Matrix.Scale(s, 4)  # three's XYZ order
def put(obj, m3): obj.matrix_world = C @ m3 @ C.transposed()
def coin_m(p, spin=0.0, s=1.0, tilt=0.0):  # a coin facing the viewer, logo upright, turned "spin" round the vertical
    return Matrix.Translation(Vector(p)) @ Matrix.Rotation(spin, 4, "Y") @ M3((0, 0, 0), math.pi / 2, math.pi / 2, tilt, s)

def home_path(hk, spin0=0.0):  # from the dial (OUT) over the shoulder into the slot (hk 0..1)
    la, lb = clamp(hk / 0.7), clamp((hk - 0.7) / 0.3)
    p = vmix(OUT, ABOVE, la); p[1] += math.sin(math.pi * la) * 0.5; p[2] += math.sin(math.pi * la) * 0.4
    p = vmix(p, IN, lb * lb); return p, spin0 + math.tau * ease(la)

orbitA = 0.0
def ringAt(i, k):
    n = 13; a = orbitA + 0.9 - (1 / n) * math.tau + (i / n) * math.tau; r = mix(1.1, 2.55, k)
    return [math.sin(a) * r, Y0 + 0.05 - math.cos(a) * r, 0.9 * (1 - k) * math.cos(a)]

def pose(t, u=None):
    """Everything at film time t. u (0..1) is the phase of a resting loop (seamless), or None in the film."""
    global orbitA
    ph = lambda w: 0.0 if u is None else math.sin(math.tau * (u + w)) - math.sin(math.tau * w)
    st = {}
    # ---- the Safe: it turns a little toward what happens
    ry = kf(t, [[0, -0.42], [R_[1], -0.3], [R_[2], -0.26], [R_[3], -0.34], [R_[4], -0.12], [R_[5], -0.18], [R_[6], -0.3], [R_[7], 0.0], [R_[8], -0.3], [0.93, 0.0], [1, 0.0]])
    rx = kf(t, [[0, 0.08], [0.8, 0.06], [1, 0.02]])
    put(tile, M3((0, Y0 + 0.025 * ph(0), 0), rx, ry + 0.03 * ph(0.3)))
    # ---- your coin (ETH): out on the dial / home in the slot / out again ...
    #   S1-S3 out (dial); S3->S4 home; S5,S6 inside; S6->S7 out (night); S7->S8 home; S8->S9 out (guardian); S9->S10 to its ring place
    lead = kf(t, [[0, 0.82], [R_[1], 1.0]])
    pOut = vmix([1.1, Y0, 0.3], OUT, lead)
    hk = go(t, 2) * (1 - go(t, 5)) + go(t, 6) * (1 - go(t, 7))
    p, spin = home_path(hk)
    if hk < 1e-4: p = pOut[:]
    xl = seg(t, W(5)[0] + 0.01, R_[6] - 0.004)   # 07: it starts to leave, fast, then it's held and settles back
    if 0 < xl < 1:
        b = math.sin(0.5 * math.pi * xl / 0.4) if xl < 0.4 else 1 - ease((xl - 0.4) / 0.6)
        p = [p[0] + 0.5 * b, p[1] + 0.06 * b, p[2] + 0.3 * b]
    toRing = out(seg(t, 0.885, 0.955)); orbitA = -0.9 * ease(seg(t, 0.88, 1))
    if toRing > 0: q = ringAt(1, 1); p = vmix(p, q, toRing); p[2] += math.sin(math.pi * toRing) * 0.2; spin += math.tau * ease(toRing)
    p[1] += 0.035 * ph(0.15)
    cs = kf(t, [[0, 1.0], [R_[1], 1.1], [R_[2], 1.05], [R_[3], 0.95], [R_[6], 0.95], [R_[6] + 0.001, 1.0], [R_[8], 1.05], [0.955, 0.78]])
    put(coin, coin_m(p, spin, cs, kf(t, [[0, -0.18], [R_[1], -0.08], [R_[2], 0.0]]) + 0.04 * ph(0.4)))
    inside = hk > 0.999 and toRing <= 0; set_op(coin, 0 if inside else 1)
    st["coin"] = p
    # ---- the dial round the coin: what is left of the delay (blue), the night (amber), the guardian's release (white)
    dial_on = max(1 - ease(seg(t, W(2)[0], W(2)[0] + 0.015)), ease(seg(t, W(5)[1] + 0.008, W(5)[1] + 0.024)) * (1 - ease(seg(t, W(6)[0], W(6)[0] + 0.015))),
                  ease(seg(t, W(7)[0] + 0.03, W(7)[0] + 0.06)) * (1 - ease(seg(t, W(8)[0], W(8)[0] + 0.04))))
    set_op(timer, dial_on)
    if dial_on > 0.01:
        put(timer, Matrix.Translation(Vector((p[0], p[1], p[2] + 0.06))) @ Matrix.Scale(cs, 4))
        if t < R_[5]: time_left(kf(t, [[0, 0.985], [0.06, 0.96], [R_[1], 0.62], [R_[2], 0.5], [W(2)[0] + 0.01, 0.5], [W(2)[0] + 0.03, 0.02]]), False)
        elif t < R_[7]: time_left(max(0.004, 0.9 * out(seg(t, W(5)[1] + 0.004, R_[6]))) if t <= R_[6] else kf(t, [[R_[6], 0.9], [W(6)[0], 0.86]]), True)  # the night fills in as you arrive
        else:  # 09: you set the stop on a calm day; a send tries to go past it and halts there
            sa = 0.55 * out(seg(t, W(7)[1] - 0.01, W(7)[1] + 0.012)); tgt = 0.86 * ease(seg(t, W(7)[1] + 0.014, R_[8] - 0.004))
            time_left(max(0.004, min(tgt, sa) - 0.012 * math.sin(math.pi * clamp((tgt - sa) / 0.12))), False)
            a = math.tau * max(sa, 0.002); stop.location = (math.sin(a) * TR, -0.05, math.cos(a) * TR); stop.rotation_euler = (0, a, 0)
            gk = clamp((tgt - sa) / 0.05) if sa > 0.01 else 0
            ghost_curve.splines.clear()
            if gk > 0:
                a0, a1 = math.tau * (sa + 0.02), math.tau * max(tgt, sa + 0.03); nd = max(1, int((a1 - a0) / 0.13))  # dashed: the part that didn't go
                for d in range(nd):
                    da, db = a0 + (a1 - a0) * d / nd, a0 + (a1 - a0) * (d + 0.55) / nd
                    g = ghost_curve.splines.new("POLY"); pts = arc_pts(da, db, 8, TR - 0.12, -0.03); g.points.add(len(pts) - 1)
                    for i, c in enumerate(pts): g.points[i].co = c
    in9 = R_[7] <= t; set_op(stop, dial_on if in9 and t > W(7)[1] - 0.012 else 0)
    ghost["op"] = 0.55 * dial_on if in9 else 0; ghost.hide_render = ghost["op"] < 0.01
    morning["op"] = dial_on if R_[5] < t < R_[7] else 0; morning.hide_render = morning["op"] < 0.01
    # ---- the Safe answers when the coin is home: light along the seam and through the slot
    homeNow = hk * (1 - toRing); flash = math.sin(math.pi * seg(homeNow, 0.78, 1.0))
    G = clamp((homeNow - 0.85) / 0.15) + 0.7 * flash
    for o in (sl, gem): o["glow"] = G
    slot_light.data.energy = 30 * G; slot_light.hide_render = G < 0.01
    # ---- 03 alerts: the card rises beside the coin; rings go out from the Safe (they keep going in the resting loop)
    a3 = go(t, 1) * (1 - ease(seg(t, W(2)[0], W(2)[0] + 0.015)))
    set_op(card, a3)
    put(card, M3([1.55, Y0 + 1.75 - 0.3 * (1 - a3) + 0.03 * ph(0.5), 1.0], 0.05, -0.28, 0.0, 1.05))
    base = (t - R_[2]) * 9 if u is None else u
    for i, r in enumerate(rings):
        k = (base + i * 0.5) % 1.0; rr = 1.45 + 1.25 * k
        r["op"] = a3 * (1 - k) ** 1.5 * 0.85; r.hide_render = r["op"] < 0.01
        r.matrix_world = C @ M3((p[0], p[1], p[2] - 0.05)) @ C.transposed() @ Matrix.Rotation(math.pi / 2, 4, "X") @ Matrix.Scale(rr * 0.62, 4)
    # ---- 05 the thief: in during scene 5, held at the first gate, gone when you cancel
    a5 = go(t, 3) * (1 - go(t, 4))
    for g in gates: set_op(g, 0)
    DR = 1.95; gap = 0.07
    def arc(a0, a1, n=40): return [[math.sin(a0 + (a1 - a0) * j / n) * DR, Y0 + math.cos(a0 + (a1 - a0) * j / n) * DR, -0.1] for j in range(n + 1)]
    for i, o in enumerate(days):
        di = clamp(a5 * 8 - i * 0.5); set_op(o, a5 * di); a0 = i / 7 * math.tau + gap; set_curve(o, arc(a0, a0 + (math.tau / 7 - 2 * gap) * max(0.02, di)))
    # the first day fills slowly (it keeps filling in the resting loop's calm: no, it holds)
    dk = 0.15 + 0.55 * ease(seg(t, W(3)[0] + 0.04, R_[4])); set_op(dayfill, a5); set_curve(dayfill, arc(gap, gap + (math.tau / 7 - 2 * gap) * dk, 30))
    # the stolen key: it comes down into the slot, and turns; it works, and still nothing leaves
    kin = out(seg(t, W(3)[0] + 0.005, W(3)[0] + 0.045)); kturn = ease(seg(t, W(3)[0] + 0.045, R_[4] - 0.01))
    set_op(rkey, a5); put(rkey, M3([0.0, TOP + 0.22 + 1.6 * (1 - kin) + 0.02 * ph(0.2), 0.0], 0, -kturn * 0.62, 0, 1.0))
    set_op(thread, 0); set_op(rhead, 0)
    # ---- 06 trusted: a second coin leaves along the rail at once, the fill stops at the daily limit
    a6 = ease(seg(t, W(4)[0] + 0.015, W(4)[0] + 0.035)) * (1 - ease(seg(t, W(5)[0], W(5)[0] + 0.015)))
    set_op(rail, a6); set_op(railfill, a6); set_op(marker, a6); set_op(limit, a6)
    r0 = [1.25, Y0 - 0.55, 0.2]
    set_curve(rail, [r0, [MARK[0] - 0.45, MARK[1], MARK[2]]]); g0 = [r0[0], r0[1] - 0.32, r0[2]]; g1 = [MARK[0] - 0.45, MARK[1] - 0.32, MARK[2]]
    fillk = 0.62 * ease(seg(t, W(4)[0] + 0.02, R_[5] - 0.01)); set_curve(railfill, [g0, vmix(g0, g1, max(0.001, fillk))])
    put(marker, M3(MARK, 0, 0, 0, 1.75)); put(limit, M3(vmix(g0, g1, 0.8)))
    sendk = out(seg(t, W(4)[0] + 0.03, R_[5] - 0.012))
    pb = vmix(ABOVE, [MARK[0], MARK[1], MARK[2] + 0.02], sendk) if sendk > 0 else ABOVE[:]
    pb[1] += math.sin(math.pi * sendk) * 0.5
    set_op(coinB, a6 * clamp(sendk * 4)); put(coinB, coin_m([pb[0], pb[1] + 0.03 * ph(0.6), pb[2]], math.tau * sendk, 0.78))
    # ---- 08 the lock
    bIn = out(seg(t, W(6)[0] + 0.02, W(6)[0] + 0.07)); bv = ease(seg(t, W(6)[0] + 0.02, W(6)[0] + 0.045)) * (1 - ease(seg(t, W(7)[0], W(7)[0] + 0.018)))
    set_op(bezel, bv); put(bezel, M3([0, Y0, -0.1], 0, 0, kf(t, [[W(6)[0] + 0.02, -1.3], [W(6)[0] + 0.07, 0.04], [W(6)[0] + 0.085, 0.0]]), mix(0.9, 0.86, bIn)))
    # ---- 09 the guardian: a light comes near; its beam reaches only the withdrawal you asked for
    a9 = 0.0
    set_op(guard, a9)
    gp = [-1.9 + 0.04 * ph(0.1), Y0 + 1.75 + 0.05 * ph(0.35), 1.2]
    gin = out(seg(t, W(7)[0] + 0.01, R_[8] - 0.01)); put(guard, M3(vmix([gp[0] + 0.3, gp[1] + 0.45, gp[2]], gp, gin), 0, 0.25, 0, max(0.01, 1.3 * gin)))
    bk = ease(seg(t, R_[8] - 0.025, R_[8] - 0.005)); set_op(beam, 0); pe = vmix(gp, [p[0], p[1], p[2] + 0.1], bk)
    mid = vmix(gp, pe, 0.5); mid[1] += 1.1 * bk; mid[2] += 0.5
    g0_ = Vector(gp); d_ = Vector(vmix(gp, mid, 0.5)) - g0_; d_.z = 0; d_ = d_.normalized() * 0.43 if d_.length > 1e-6 else d_
    gs = [gp[0] + d_.x, gp[1] + d_.y, gp[2] - 0.02]
    set_curve(beam, [vmix(vmix(gs, mid, j / 24), vmix(mid, pe, j / 24), j / 24) for j in range(25)])
    floor.location = tb(0, -2.05 - 4 * ease(seg(t, 0.88, 0.93)), 0)  # the ending's ring goes below the floor: let it sink away
    # ---- 10 every network: the thirteen come into orbit, your coin takes its own place
    for i, c in enumerate(nets):
        k = out(seg(t, 0.885 + i * 0.006, 0.955 + i * 0.006)); q = ringAt(i, k); q[1] += 0.025 * ph(i / 13)
        put(c, coin_m(q, 0, 0.78)); set_op(c, 0 if i == 1 else k)
    # ---- the light: night is warm and low; a highlight sweeps across the Safe at each change of scene
    night = ease(seg(t, W(5)[0], W(5)[1])) * (1 - ease(seg(t, W(6)[0], W(6)[1])))
    key.data.energy = 700 * (1 - 0.5 * night); key.data.color = (1, 1 - 0.18 * night, 1 - 0.38 * night)
    stripL.data.energy = 420 * (1 - 0.45 * night); stripR.data.energy = 260 * (1 - 0.45 * night)
    sw = next(((t - a) / (b - a) for a, b in (W(i) for i in range(9)) if a <= t <= b), None)
    sweepL.data.energy = 0 if sw is None else 220 * math.sin(math.pi * sw); sweepL.location = tb(mix(-9, 9, sw or 0), 1, 7)
    d = Vector(tb(0, 0.3, 0)) - sweepL.location; sweepL.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    # ---- the camera
    cams = [  # [x, y, z] of the camera, [x, y] it looks at, per resting scene
        ([0.75 * 0.6 + 0.3, 1.0, 10.4], [0.75, 0.25]), ([0.95 * 0.6, 1.0, 9.7], [0.95, 0.4]), ([1.2 * 0.6, 1.3, 11.4], [1.2, 0.7]),
        ([0, 4.6, 10.3], [0, 0.4]), ([0.0, 2.2, 12.6], [0.0, 0.55]), ([1.15, 1.7, 12.4], [1.3, 0.0]),
        ([0.8 * 0.6, 1.1, 9.8], [0.8, 0.25]), ([0, 2.6, 11.4], [0, 0.2]), ([0.8, 1.0, 10.8], [1.0, 0.3]), ([0, 1.2, 14.0], [0, 0.2])]
    keys_p = [[R_[i], cams[i][0]] for i in range(10)]; keys_l = [[R_[i], cams[i][1]] for i in range(10)]
    def ckf(keys):  # hold each scene's camera, move in the change window
        for i in range(9):
            a, b = W(i)
            if t <= a: return keys[i][1] if t >= R_[i] or i == 0 else keys[i][1]
            if t < b: k = ease((t - a) / (b - a)); return [mix(x, y, k) for x, y in zip(keys[i][1], keys[i + 1][1])]
        return keys[9][1]
    cp, cl = ckf(keys_p), ckf(keys_l)
    z = (Vector(cp) - Vector((cl[0], cl[1], 0))).normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x)
    m = Matrix(((x.x, y.x, z.x, cp[0]), (x.y, y.y, z.y, cp[1]), (x.z, y.z, z.z, cp[2]), (0, 0, 0, 1)))
    cam.matrix_world = C @ m; cam_data.angle = math.radians(30)
    # depth of field: the ending's far coins go soft
    cam_data.dof.use_dof = True; cam_data.dof.focus_distance = (Vector(cp) - Vector((0, Y0, 0))).length; cam_data.dof.aperture_fstop = mix(8.0, 4.0, ease(seg(t, 0.9, 1.0)))
    return st

# ---- where things are on screen (for margins and for spacing the frames by motion)
from bpy_extras.object_utils import world_to_camera_view
PROBE = [tile, coin, coinB, timer, card, bezel, marker, guard] + gates + nets
def probe():
    bpy.context.view_layer.update(); out_ = []
    for o in PROBE:
        objs = [o] + list(o.children_recursive); vis = [x for x in objs if x.type in ("MESH", "CURVE") and not x.hide_render and x.get("op", 1) > 0.06]
        if not vis: out_.append(None); continue
        xs, ys = [], []
        for x in vis:
            for c in x.bound_box:
                v = world_to_camera_view(S, cam, x.matrix_world @ Vector(c)); xs.append(v.x); ys.append(v.y)
        out_.append([min(xs), min(ys), max(xs), max(ys)])
    return out_

if MODE == "rings":  # which film frames show the signal arcs (to re-render only those)
    hit = []
    for i, t in enumerate(TS): pose(t); hit += [i] if any(not r.hide_render for r in rings) else []
    print("RINGS", hit)
elif MODE == "probe":
    res = []
    for t in TS: pose(t); res.append(probe())
    json.dump(res, open(os.path.join(out_dir, "probe.json"), "w")); print("probed", len(TS))
elif MODE.startswith("intro:"):  # the page's opening: the first scene while the time left draws in round the dial
    Nn = int(MODE.split(":")[1]); p1 = None
    for k in range(Nn):
        fp = os.path.join(out_dir, "f-%03d.png" % k)
        if os.environ.get("SKIP") and os.path.exists(fp) and os.path.getsize(fp) > 0: continue
        pose(0.0); e = k / (Nn - 1)  # even steps; the page eases the playback
        time_left(max(0.004, 0.985 * e), False); S.render.filepath = fp; bpy.ops.render.render(write_still=True); print("rendered", k, flush=True)
elif MODE.startswith("rest:"):
    _, T, Nn = MODE.split(":"); T, Nn = float(T), int(Nn)
    for k in range(Nn):
        pose(T, k / Nn); S.render.filepath = os.path.join(out_dir, "f-%03d.png" % k); bpy.ops.render.render(write_still=True); print("rendered", k, flush=True)
else:
    lo, hi = int(os.environ.get("FROM", 0)), int(os.environ.get("TO", len(TS)))  # a slice of the film (parallel renders)
    for i, t in enumerate(TS):
        if not lo <= i < hi: continue
        fp = os.path.join(out_dir, ("f-%03d.png" % i) if TIMES.endswith(".json") else ("t-%s.png" % ("%g" % t)))
        if os.environ.get("SKIP") and os.path.exists(fp) and os.path.getsize(fp) > 0: continue
        pose(t); S.render.filepath = fp
        bpy.ops.render.render(write_still=True); print("rendered", t, flush=True)

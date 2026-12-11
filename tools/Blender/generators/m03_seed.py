"""3월 설렘 - 빛나는 씨앗 1개 + 새싹 (Shape Key 3단계).

Used by: works/m03.js (design-works m03.md). Sits on top of the center furrow ridge.
Objects:
  m03_seed   root, egg-shaped seed (material m03_seed_glow - emissive pulse at runtime)
  m03_sprout child, origin = seed top (SPROUT_PIVOT). Basis = closed bud. Shape Keys
             (absolute shapes, runtime crossfades so influences sum to 1):
               stage1 = two seed leaves open
               stage2 = stem and seed leaves grow, true leaves bud
               stage3 = true leaf pair opens on top
Origin: seed bottom center (z 0). Front = -Y (Three.js +Z). Seed leaves spread along X
(sideways to the viewer), true leaves at yaw 60/240 deg so both pairs read from the front.
Sizes are exaggerated (seed 0.42 m tall) so it reads from the FIELD camera (~12 m).
Batch 7 c4 ②: seed = smooth UV sphere 16 x 10 (icosphere has no vertex line for a seam) with a crisp
shell seam crease down the front/back (plane x 0), bbox remapped to the old 0.3043 x 0.32 x 0.416 so stages keep their numbers;
leaves = 12-point outline (base, tip, 5 a side) folded along the midrib (vein), drooping tip,
single sheet (material is double-sided). 98 -> 146 sprout tris (9월 x420, 12월 x240 instances).
No vertex colour on purpose (ao off): m04/m09/m12 copy the sprout geometry without the colour
attribute but reuse its material - with COLOR_0 they would draw black (src/loader.js note).
Morph normals exported (open leaves light from their own shape, not the closed bud's).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m03_seed
"""
import math

import bmesh
from mathutils import Vector

from common import geo
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import SPROUT, mat
from common.shading import mark_sharp, smooth_by_angle

SEED_GLOW = "#FFE2A8"        # warm seed (local color, palette.py not used - see m03_ridge.py)
SEED_R = 0.16
SEED_STRETCH = 1.3
SPROUT_PIVOT = (0.0, 0.0, 0.36)
SEED_DIMS = (0.3043, 0.32, 0.416)   # bbox of the batch-6 seed - stages size the hover seed by it (m03 SEED_H)
SEED_U, SEED_V = 16, 10            # UV sphere segments (288 tris, smooth)
SEAM_D = 0.032                      # seam crease depth (m, before the bbox fit)

STEM_RINGS = 6
STEM_SEG = 6
STEM_R = 0.028

# per shape: stem height, bend, seed-leaf (node frac, length, width, lift deg),
#            true-leaf (length, width, lift deg)
SHAPES = {
    "basis":  dict(h=0.04, bend=0.0,  cot=(1.0, 0.03, 0.02, 75), tru=(0.008, 0.006, 80)),
    "stage1": dict(h=0.28, bend=0.02, cot=(1.0, 0.26, 0.2, 30), tru=(0.008, 0.006, 80)),
    "stage2": dict(h=0.6, bend=0.04, cot=(0.82, 0.36, 0.27, 20), tru=(0.08, 0.06, 62)),
    "stage3": dict(h=1.0, bend=0.06, cot=(0.58, 0.4, 0.3, 14), tru=(0.44, 0.34, 34)),
}


def stem_point(s, t):
    """Point on the stem centerline at fraction t (build space)."""
    return Vector((s["bend"] * math.sin(math.pi * t), 0.0, SPROUT_PIVOT[2] - 0.02 + s["h"] * t))


LEAF_ST = (0.14, 0.3, 0.46, 0.63, 0.81)     # stations along the leaf (fraction of length)
LEAF_W = (0.62, 0.92, 1.0, 0.86, 0.52)      # outline half-width profile (x width/2)
LEAF_FOLD = 0.42                            # edge lift / half-width -> V fold along the midrib (vein)
LEAF_VERTS = 2 + 3 * len(LEAF_ST)           # base, tip, (left, mid, right) per station


def leaf(base, yaw_deg, length, width, lift_deg, thick=0.02):
    """Leaf sheet: base, tip, then (left edge, midrib, right edge) per station. The midrib sits
    lower than the edges (fold) - reads as the vein; the tip droops along the length."""
    yaw, lift = math.radians(yaw_deg), math.radians(lift_deg)
    d = Vector((math.cos(yaw) * math.cos(lift), math.sin(yaw) * math.cos(lift), math.sin(lift)))
    side = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
    n = d.cross(side).normalized()
    if n.z < 0:
        n = -n
    droop = Vector((0, 0, length * 0.18))       # same tip droop as before
    pts = [base, base + d * length - droop]
    for u, wk in zip(LEAF_ST, LEAF_W):
        mid = base + d * length * u - droop * (u * u)
        hw = width / 2 * wk
        lift_edge = n * hw * LEAF_FOLD
        pts += [mid + side * hw + lift_edge, mid, mid - side * hw + lift_edge]
    return pts


def sprout_coords(s):
    pts = []
    for i in range(STEM_RINGS):
        t = i / (STEM_RINGS - 1)
        c = stem_point(s, t)
        r = STEM_R * (1.0 - 0.35 * t) * min(1.0, s["h"] / 0.2 + 0.3)
        for k in range(STEM_SEG):
            a = 2 * math.pi * k / STEM_SEG
            pts.append(c + Vector((math.cos(a) * r, math.sin(a) * r, 0.0)))
    top = stem_point(s, 1.0)
    pts.append(top + Vector((0, 0, 0.01)))
    node_frac, cl, cw, clift = s["cot"]
    node = stem_point(s, node_frac)
    pts += leaf(node, 0, cl, cw, clift) + leaf(node, 180, cl, cw, clift)
    tl, tw, tlift = s["tru"]
    pts += leaf(top, 60, tl, tw, tlift) + leaf(top, 240, tl, tw, tlift)
    return pts


def build_sprout_mesh(bm, coords):
    v = [bm.verts.new(c) for c in coords]
    for i in range(STEM_RINGS - 1):
        for k in range(STEM_SEG):
            a, b = i * STEM_SEG + k, i * STEM_SEG + (k + 1) % STEM_SEG
            bm.faces.new((v[a], v[b], v[b + STEM_SEG], v[a + STEM_SEG]))
    tip = STEM_RINGS * STEM_SEG
    last = (STEM_RINGS - 1) * STEM_SEG
    for k in range(STEM_SEG):
        bm.faces.new((v[last + k], v[last + (k + 1) % STEM_SEG], v[tip]))
    nst = len(LEAF_ST)
    for li in range(4):
        o = tip + 1 + li * LEAF_VERTS
        lb, lt = v[o], v[o + 1]
        row = [(v[o + 2 + 3 * k], v[o + 3 + 3 * k], v[o + 4 + 3 * k]) for k in range(nst)]
        L0, M0, R0 = row[0]
        bm.faces.new((lb, M0, L0))
        bm.faces.new((lb, R0, M0))
        for (La, Ma, Ra), (Lb, Mb, Rb) in zip(row, row[1:]):
            bm.faces.new((La, Ma, Mb, Lb))
            bm.faces.new((Ma, Ra, Rb, Mb))
        Ln, Mn, Rn = row[-1]
        bm.faces.new((Ln, Mn, lt))
        bm.faces.new((Mn, Rn, lt))


def midrib_pairs():
    """Vertex index pairs along each leaf midrib (base - mids - tip) of the sprout mesh."""
    tip = STEM_RINGS * STEM_SEG
    nst = len(LEAF_ST)
    pairs = []
    for li in range(4):
        o = tip + 1 + li * LEAF_VERTS
        chain = [o] + [o + 3 + 3 * k for k in range(nst)] + [o + 1]
        pairs += list(zip(chain, chain[1:]))
    return pairs


def shade_sprout(obj):
    """Round stem (65 deg - the 6-sided stem reads smooth) + a crisp fold on every leaf midrib (vein)."""
    return smooth_by_angle(obj, 65.0) + mark_sharp(obj, midrib_pairs())


def shade_seed(obj):
    """Smooth shell + a crisp seam: the meridian edges in the plane x 0 sharp."""
    co = obj.data.vertices
    seam = [e.vertices for e in obj.data.edges if abs(co[e.vertices[0]].co.x) < 1e-5 and abs(co[e.vertices[1]].co.x) < 1e-5]
    return smooth_by_angle(obj, 40.0) + mark_sharp(obj, seam)


def _fit_box(verts, dims):
    """Remap verts to bbox `dims`, centered on x/y, bottom at z 0 (keeps the old seed size)."""
    lo = [min(v.co[a] for v in verts) for a in range(3)]
    hi = [max(v.co[a] for v in verts) for a in range(3)]
    for v in verts:
        for a in range(3):
            t = (v.co[a] - lo[a]) / (hi[a] - lo[a])
            v.co[a] = t * dims[a] - (dims[a] / 2 if a < 2 else 0.0)


def build():
    bm = bmesh.new()
    # UV sphere: one meridian lies exactly in the plane x 0 -> the shell seam is a clean line
    vs = geo.add_uv_sphere(bm, SEED_R, (0.0, 0.0, 0.0), u_segments=SEED_U, v_segments=SEED_V)
    for p in vs:
        p.co.z = p.co.z * SEED_STRETCH + SEED_R * SEED_STRETCH
        p.co.x *= 1.0 - 0.12 * max(0.0, p.co.z / (SEED_R * SEED_STRETCH * 2) - 0.5)
        if abs(p.co.x) < 1e-6:   # seam meridian (front and back): pushed in -> V crease, fading at the poles
            h = p.co.z / (SEED_R * SEED_STRETCH * 2)
            p.co.y -= math.copysign(SEAM_D * math.sin(math.pi * min(1.0, max(0.0, h))) ** 0.7, p.co.y)
    _fit_box(vs, SEED_DIMS)
    seed = finalize_single(bm, "m03_seed", [mat("m03_seed_glow", SEED_GLOW)], sort_verts=False)

    coords = {k: sprout_coords(s) for k, s in SHAPES.items()}
    bm2 = bmesh.new()
    build_sprout_mesh(bm2, coords["basis"])
    sprout = finalize_child(bm2, "m03_sprout", [mat("m03_sprout", SPROUT)], seed, pivot=SPROUT_PIVOT,
                            sort_verts=False)   # shape keys + midrib_pairs() address verts by index
    n = len(sprout.data.vertices)
    if n != len(coords["basis"]):
        raise ValueError(f"m03_sprout: vertex count changed {len(coords['basis'])} -> {n}")
    sprout.shape_key_add(name="Basis", from_mix=False)
    pivot = Vector(SPROUT_PIVOT)
    for name in ("stage1", "stage2", "stage3"):
        kb = sprout.shape_key_add(name=name, from_mix=False)
        for i, c in enumerate(coords[name]):
            kb.data[i].co = c - pivot
    print(f"[validate] m03_sprout: {n} verts, shape keys stage1..3")
    return seed


run_generator("m03_seed", build, expected_dims=SEED_DIMS, dim_tolerance=0.002, max_tris=1500,
              export_names=["m03_seed", "m03_sprout"], smooth_overrides={"m03_sprout": shade_sprout, "m03_seed": shade_seed},
              ao=False, morph_normals=True, required_nodes=["m03_seed", "m03_sprout"],
              required_materials=["m03_seed_glow", "m03_sprout"], max_materials=2,
              shape_keys={"m03_sprout": 3})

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

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m03_seed
"""
import math

import bmesh
from mathutils import Vector

from common import geo
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import SPROUT, mat

SEED_GLOW = "#FFE2A8"        # warm seed (local color, palette.py not used - see m03_ridge.py)
SEED_R = 0.16
SEED_STRETCH = 1.3
SPROUT_PIVOT = (0.0, 0.0, 0.36)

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


def leaf(base, yaw_deg, length, width, lift_deg, thick=0.02):
    yaw, lift = math.radians(yaw_deg), math.radians(lift_deg)
    d = Vector((math.cos(yaw) * math.cos(lift), math.sin(yaw) * math.cos(lift), math.sin(lift)))
    side = Vector((-math.sin(yaw), math.cos(yaw), 0.0))
    n = d.cross(side).normalized()
    if n.z < 0:
        n = -n
    tip = base + d * length - Vector((0, 0, length * 0.18))   # tip droops a little
    mid = base + d * length * 0.45
    t = max(thick * min(1.0, length / 0.2), 0.002)
    return [base, tip, mid + side * width / 2, mid - side * width / 2, mid + n * t, mid - n * t]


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
    for li in range(4):
        o = tip + 1 + li * 6
        base, tp, le, ri, up, dn = (v[o + j] for j in range(6))
        for a, b in ((base, le), (le, tp), (tp, ri), (ri, base)):
            bm.faces.new((a, b, up))
            bm.faces.new((b, a, dn))


def build():
    bm = bmesh.new()
    vs = geo.add_sphere(bm, SEED_R, (0.0, 0.0, 0.0), subdivisions=2)
    for p in vs:
        p.co.z = p.co.z * SEED_STRETCH + SEED_R * SEED_STRETCH
        p.co.x *= 1.0 - 0.12 * max(0.0, p.co.z / (SEED_R * SEED_STRETCH * 2) - 0.5)
    seed = finalize_single(bm, "m03_seed", [mat("m03_seed_glow", SEED_GLOW)])

    coords = {k: sprout_coords(s) for k, s in SHAPES.items()}
    bm2 = bmesh.new()
    build_sprout_mesh(bm2, coords["basis"])
    sprout = finalize_child(bm2, "m03_sprout", [mat("m03_sprout", SPROUT)], seed, pivot=SPROUT_PIVOT)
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


run_generator("m03_seed", build, expected_dims=None, sane_dims=(0.3, 0.5), max_tris=1500,
              export_names=["m03_seed", "m03_sprout"])

"""6월 열의 - 해바라기 한 포기 (배치 2 재기획, design-works m06.md).

Used by: works/m06.js - background field (InstancedMesh, 400~600 stalks, Poisson Disk) and the two hero
flowers (same glb, scaled up). Seeds are NOT in the model: the runtime fills the disk with phyllotaxis
instances (hero) or paints a spiral texture on a disk face (background).
Objects:
  m06_sunflower        root = stalk: stem (slight bend) + 4 leaves. Origin = ground under the stem (z 0).
                       Stem top = (0, 0, STEM_H) - the head pivot.
  m06_sunflower_head   child, origin = disk center at the stem top. Disk plane = Blender XZ facing -Y
                       (= Three.js +Z, toward the viewer). Back dish (green), empty receptacle (dark brown,
                       front face at y = -DISK_T), two rings of petals (yellow, cupped slightly forward).
                       Runtime puts the seed face at local z = DISK_T + a little (Three.js).
Materials: m06_stem, m06_leaf, m06_back, m06_disk, m06_petal (Principled only, local colors below).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m06_sunflower
"""
import math
import random

import bmesh
from mathutils import Vector

from common import geo, materials
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import mat

# local colors (tools/Blender/common is frozen in batch 2 -> reported for merge)
STEM = "#5E7F35"
LEAF = "#4E7A2E"
BACK = "#6A8A36"
DISK = "#3E2A1A"
PETAL = "#F2B21C"

STEM_H = 2.2         # stem top = head pivot (m)
DISK_R = 0.26        # receptacle radius (hero: runtime scales to 1.5 m)
DISK_T = 0.035       # receptacle thickness in front of the pivot
PETAL_IN = 0.22
PETAL_OUT = 0.52
PETALS = 18


def leaf(bm, base, yaw, length, width, droop, idx):
    """Flat pointed leaf from `base` outward along yaw, drooping at the tip."""
    d = Vector((math.cos(yaw), math.sin(yaw), 0.0))
    s = Vector((-d.y, d.x, 0.0))
    b = Vector(base)
    up = Vector((0, 0, 1))
    pts = [(0.0, 0.0, 0.0), (0.3, 0.42, 0.10), (0.62, 0.5, 0.05), (1.0, 0.0, -droop)]
    mid = [bm.verts.new(b + d * (length * t) + up * (length * z)) for t, _, z in pts]
    left = [bm.verts.new(b + d * (length * t) + s * (width * w) + up * (length * z)) for t, w, z in pts[1:3]]
    right = [bm.verts.new(b + d * (length * t) - s * (width * w) + up * (length * z)) for t, w, z in pts[1:3]]
    faces = [
        (mid[0], left[0], mid[1]), (mid[1], left[0], left[1]), (mid[1], left[1], mid[2]), (mid[2], left[1], mid[3]),
        (mid[0], mid[1], right[0]), (mid[1], right[1], right[0]), (mid[1], mid[2], right[1]), (mid[2], mid[3], right[1]),
    ]
    for f in faces:
        bm.faces.new(f).material_index = idx


def build_stalk(rnd):
    bm = bmesh.new()
    # stem: 3 segments with a slight bend (sways at runtime as a whole)
    pts = [Vector((0, 0, 0)), Vector((0.03, 0.0, 0.8)), Vector((0.05, -0.02, 1.6)), Vector((0.0, 0.0, STEM_H))]
    radii = [0.05, 0.042, 0.036, 0.03]
    for a, b, ra, rb in zip(pts, pts[1:], radii, radii[1:]):
        v = geo.add_cylinder_between(bm, ra, rb, a, b, segments=6, cap_ends=False)
        materials.set_material_index(v, 0)
    for i, (z, length) in enumerate(((0.55, 0.42), (0.95, 0.4), (1.35, 0.34), (1.7, 0.28))):
        yaw = i * 2.2 + rnd.uniform(-0.25, 0.25) + 0.5
        leaf(bm, (0.0, 0.0, z), yaw, length, length * 0.55, 0.18, 1)
    return bm


def build_head():
    bm = bmesh.new()
    c = Vector((0.0, 0.0, STEM_H))
    # back dish: cone from the disk rim back to the stem neck (+Y = behind)
    v = geo.add_cylinder_between(bm, DISK_R * 1.02, 0.05, c + Vector((0, -DISK_T * 0.5, 0)), c + Vector((0, 0.16, 0)),
                                 segments=16, cap_ends=False)
    materials.set_material_index(v, 0)
    # receptacle (empty disk), front face at y = -DISK_T
    v = geo.add_cylinder_between(bm, DISK_R, DISK_R * 0.96, c + Vector((0, -DISK_T * 0.5 + 0.004, 0)),
                                 c + Vector((0, -DISK_T, 0)), segments=16, cap_ends=True)
    materials.set_material_index(v, 1)
    # petals: two rings, cupped forward (-Y)
    for ring, (r_in, r_out, w, cup, phase, y0) in enumerate((
        (PETAL_IN, PETAL_OUT, 0.085, 0.08, 0.0, -0.012),
        (PETAL_IN * 0.95, PETAL_OUT * 0.9, 0.08, 0.05, math.pi / PETALS, 0.006),
    )):
        for k in range(PETALS):
            a = 2 * math.pi * k / PETALS + phase
            d = Vector((math.cos(a), 0.0, math.sin(a)))
            s = Vector((-math.sin(a), 0.0, math.cos(a)))
            fwd = Vector((0.0, -1.0, 0.0))
            p0 = c + d * r_in + fwd * (-y0)
            pm = c + d * (r_in + (r_out - r_in) * 0.45) + fwd * (cup * 0.4 - y0)
            p1 = c + d * r_out + fwd * (cup - y0)
            verts = [bm.verts.new(p0 - s * w * 0.5), bm.verts.new(pm - s * w), bm.verts.new(p1),
                     bm.verts.new(pm + s * w), bm.verts.new(p0 + s * w * 0.5)]
            for f in ((verts[0], verts[1], verts[3], verts[4]), (verts[1], verts[2], verts[3])):
                bm.faces.new(f).material_index = 2
    return bm


def build():
    rnd = random.Random(61)
    root = finalize_single(build_stalk(rnd), "m06_sunflower", [mat("m06_stem", STEM), mat("m06_leaf", LEAF)])
    finalize_child(build_head(), "m06_sunflower_head",
                   [mat("m06_back", BACK), mat("m06_disk", DISK), mat("m06_petal", PETAL)],
                   root, pivot=(0.0, 0.0, STEM_H))
    return root


run_generator("m06_sunflower", build, expected_dims=None, sane_dims=(1.5, 3.5), max_tris=1500,
              export_names=["m06_sunflower", "m06_sunflower_head"])

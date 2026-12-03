"""9월 고뇌 - 허수아비 1개(=나) + 옆에 기대 세운 괭이.

Used by: works/m09.js (design-works m09.md). Stands alone in the endless furrows.
Shape: pole + cross arm, sack head with straw hat, faded work shirt with straw
       poking out of the sleeves and hem, hoe leaning on the pole (blade on the ground, viewer's right).
Origin: bottom of the pole (z 0). Front (face) = Blender -Y -> Three.js +Z (viewer).
Bounding box ~ x -0.95..0.95, y -0.4..0.25, z 0..2.13.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m09_scarecrow
"""
import math

import bmesh

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import FENCE_POST, HAY, STEEL_DARK, mat

# local colors (common/palette.py is locked for this worktree -> listed in the report)
SHIRT = "#8C5A3C"      # faded rust work shirt
SACK = "#C8B48A"       # burlap head
INK = "#3A2E24"        # stitched eyes / mouth
HANDLE = "#9C7A52"     # hoe handle

POLE_H = 1.95
ARM_Z = 1.42
ARM_HALF = 0.82


def _idx(verts, i):
    materials.set_material_index(verts, i)
    return verts


def build():
    bm = bmesh.new()
    # 0 pole wood ---------------------------------------------------------
    _idx(geo.add_cylinder(bm, 0.05, 0.045, POLE_H, (0.0, 0.0, POLE_H / 2), segments=8), 0)
    _idx(geo.add_cylinder_between(bm, 0.035, 0.035, (-ARM_HALF, 0.0, ARM_Z), (ARM_HALF, 0.0, ARM_Z), segments=6), 0)

    # 1 shirt: torso + drooping sleeves --------------------------------------
    detail.chamfer_box(bm, (0.52, 0.26, 0.62), (0.0, 0.0, 1.2), 1, bevel=0.05)
    for s in (-1.0, 1.0):
        _idx(geo.add_box_rotated(bm, (0.52, 0.2, 0.18), (s * 0.48, 0.0, ARM_Z - 0.02),
                                 (0.0, -s * 0.10, 0.0)), 1)
        # straw out of the cuff (hay cones pointing outward and down)
        for k, (dy, dz) in enumerate(((0.04, 0.0), (-0.05, 0.03), (0.0, -0.06))):
            tip = (s * (0.95 - 0.03 * k), dy, ARM_Z - 0.10 + dz)
            _idx(geo.add_cylinder_between(bm, 0.045, 0.0, (s * 0.72, dy * 0.5, ARM_Z - 0.04 + dz * 0.5), tip,
                                          segments=5), 2)
    # straw out of the hem (ring of short cones pointing down)
    for k in range(9):
        a = 2.0 * math.pi * k / 9
        x, y = math.cos(a) * 0.2, math.sin(a) * 0.09
        _idx(geo.add_cylinder_between(bm, 0.05, 0.0, (x, y, 0.92), (x * 1.25, y * 1.25, 0.72 - 0.04 * (k % 3)),
                                      segments=5), 2)
    # patch on the chest (sunk slightly into the shirt front)
    _idx(geo.add_box(bm, (0.14, 0.02, 0.12), (0.11, -0.13 - 0.006, 1.32)), 3)

    # 3 sack head ---------------------------------------------------------
    head = _idx(geo.add_uv_sphere(bm, 0.19, (0.0, 0.0, 1.70), u_segments=12, v_segments=8), 3)
    for v in head:
        v.co.z = 1.70 + (v.co.z - 1.70) * 1.12
    # tied neck
    _idx(geo.add_cylinder(bm, 0.08, 0.1, 0.08, (0.0, 0.0, 1.53), segments=8), 2)
    # 4 stitched face: two eyes + a flat mouth line, sunk into the sack front
    for x in (-0.07, 0.07):
        _idx(geo.add_box(bm, (0.045, 0.03, 0.045), (x, -0.185, 1.74)), 4)
    _idx(geo.add_box(bm, (0.12, 0.03, 0.02), (0.0, -0.18, 1.63)), 4)

    # 2 straw hat ---------------------------------------------------------
    _idx(geo.add_cylinder(bm, 0.36, 0.34, 0.03, (0.0, 0.0, 1.905), segments=14), 2)
    _idx(geo.add_cylinder(bm, 0.17, 0.14, 0.2, (0.0, 0.0, 2.02), segments=12), 2)
    _idx(geo.add_cylinder(bm, 0.175, 0.175, 0.04, (0.0, 0.0, 1.94), segments=12), 1)   # hat band

    # 5 hoe leaning on the pole, blade on the ground (viewer's right) --------
    foot = (0.62, -0.34, 0.06)
    top = (0.06, -0.08, 1.05)
    _idx(geo.add_cylinder_between(bm, 0.022, 0.02, foot, top, segments=6), 5)
    blade = geo.add_box_rotated(bm, (0.2, 0.03, 0.16), (0.70, -0.37, 0.08), (0.25, 0.0, -0.35))
    _idx(blade, 6)

    return finalize_single(bm, "m09_scarecrow", [
        mat("m09_wood", FENCE_POST),
        mat("m09_shirt", SHIRT),
        mat("m09_straw", HAY),
        mat("m09_sack", SACK),
        mat("m09_ink", INK),
        mat("m09_handle", HANDLE),
        mat("m09_iron", STEEL_DARK),
    ])


run_generator("m09_scarecrow", build, expected_dims=None, sane_dims=(1.6, 2.6), max_tris=5000)

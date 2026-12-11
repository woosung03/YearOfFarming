"""11월 쇄신 - 시든 옛 작물 한 포기 (이전 프로젝트).

Used by: works/m11.js (design-works m11.md) - instanced ~50x in rows, each returns to the soil
when the plow passes (some fragments stay and glimmer, then vanish).
Shape: dry corn-like stalk bending over, four drooping dead leaves, a hanging dry ear at the top.
Origin: stalk base on the ground (z 0). Bends toward Blender +X.
Bounding box ~ x -0.35..0.5, y -0.3..0.3, z 0..1.15.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m11_oldcrop
"""
import math

import bmesh

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import mat

STALK = "#8C7A56"     # bleached dry stalk (local colors - palette.py locked for this worktree)
LEAF = "#6E5A3A"      # dead leaf
EAR = "#5A4630"       # dried ear

# stalk spine: (x, z) points, bending over at the top
SPINE = [(0.0, 0.0), (0.02, 0.35), (0.07, 0.68), (0.18, 0.95), (0.33, 1.1)]


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def leaf(bm, base, yaw, droop, length):
    """Dead leaf: three thin plates from `base`, rising a little then hanging down."""
    pts = [base]
    a = 0.5
    for k in range(3):
        a -= droop
        d = length / 3
        x = pts[-1][0] + math.cos(yaw) * math.cos(a) * d
        y = pts[-1][1] + math.sin(yaw) * math.cos(a) * d
        z = pts[-1][2] + math.sin(a) * d
        pts.append((x, y, z))
    for k, (p0, p1) in enumerate(zip(pts, pts[1:])):
        w = 0.07 * (1.0 - 0.28 * k)
        _i(geo.add_cylinder_between(bm, w, w * 0.75, p0, p1, segments=4), 1)
    return pts


def build():
    bm = bmesh.new()
    for (x0, z0), (x1, z1) in zip(SPINE, SPINE[1:]):
        r0 = 0.028 - 0.004 * z0
        _i(geo.add_cylinder_between(bm, r0, r0 - 0.004, (x0, 0.0, z0), (x1, 0.0, z1 + 0.01), segments=6), 0)
    # leaves flattened into strips (scale the 4-sided cylinders thin along their side)
    for base_i, yaw, droop, length in ((1, 0.3, 0.55, 0.5), (1, 3.3, 0.6, 0.45), (2, 1.9, 0.7, 0.42), (3, 4.6, 0.8, 0.38)):
        bx, bz = SPINE[base_i]
        leaf(bm, (bx, 0.0, bz), yaw, droop, length)
    # flatten leaves: squash material-1 verts toward the stalk plane they hang in
    for v in bm.verts:
        if any(f.material_index == 1 for f in v.link_faces):
            v.co.z = max(0.02, v.co.z)
    # hanging dry ear at the top
    ex, ez = SPINE[-1]
    _i(geo.add_cylinder_between(bm, 0.05, 0.02, (ex, 0.0, ez), (ex + 0.12, 0.0, ez - 0.22), segments=6), 2)
    return finalize_single(bm, "m11_oldcrop", [
        mat("m11_stalk", STALK),
        mat("m11_leaf", LEAF),
        mat("m11_ear", EAR),
    ])


run_generator("m11_oldcrop", build, expected_dims=None, sane_dims=(0.8, 1.6), max_tris=1500,
              ao=True, max_materials=3, required_nodes=["m11_oldcrop"],
              required_materials=["m11_stalk", "m11_leaf", "m11_ear"])   # stages/m11.js IN.crops.colors keys

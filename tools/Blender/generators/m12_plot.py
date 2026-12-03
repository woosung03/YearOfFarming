"""12월 여명 - 새로 낸 작은 밭 한 뙈기 (9월 대지보다 훨씬 작음).

Used by: works/m12.js (design-works m12.md). Crops (m12_crops.glb) sit on ridges 1-3,
the front ridge (4, nearest the viewer) stays empty for next year's wish seeds.
Shape: low plank frame 3.4 x 2.4 m with corner stakes, soil bed with 4 ridges along X,
       snow on the frame tops, corners and a few drifts against the boards.
Origin: ground center (z 0). Front = Blender -Y -> Three.js +Z. Ridge centers (Three.js z):
       -0.81, -0.27, 0.27, 0.81 ; ridge top z = 0.16.
Bounding box ~ x -1.78..1.78, y -1.28..1.28, z 0..0.4.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m12_plot
"""
import math
import random

import bmesh

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import FENCE_POST, SNOW, mat

FRAME_WOOD = "#9C7A52"     # local colors (palette.py locked for this worktree)
BED_SOIL = "#5E4634"
W, D = 3.4, 2.4            # outer frame size (X, Blender Y)
BOARD_T, BOARD_H = 0.08, 0.24
RIDGE_YS = (0.81, 0.27, -0.27, -0.81)   # Blender Y (= -Three.js z): back row first
RIDGE_H, RIDGE_HALF = 0.16, 0.22
BED_Z = 0.1                # bed surface inside the frame


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def ridge(bm, y0, rnd):
    x0, x1 = -W / 2 + BOARD_T + 0.04, W / 2 - BOARD_T - 0.04
    prof = [(-1.0, 0.0), (-0.6, 0.6), (0.0, 1.0), (0.6, 0.6), (1.0, 0.0)]
    rings = []
    n = 12
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        ring = []
        for j, (py, pz) in enumerate(prof):
            edge = j in (0, len(prof) - 1)
            ring.append(bm.verts.new((x, y0 + py * RIDGE_HALF, BED_Z - 0.01 + pz * (RIDGE_H - BED_Z + 0.01)
                                      + (0.0 if edge else rnd.uniform(-0.012, 0.012)))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(len(prof) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    return _i([v for r in rings for v in r], 1)


def build():
    bm = bmesh.new()
    rnd = random.Random(12)
    # 1 soil bed (top face inside the frame)
    _i(geo.add_box(bm, (W - 2 * BOARD_T + 0.02, D - 2 * BOARD_T + 0.02, BED_Z), (0.0, 0.0, BED_Z / 2)), 1)
    for y0 in RIDGE_YS:
        ridge(bm, y0, rnd)
    # 0 frame boards + corner stakes
    for s in (-1.0, 1.0):
        detail.chamfer_box(bm, (W, BOARD_T, BOARD_H), (0.0, s * (D / 2 - BOARD_T / 2), BOARD_H / 2), 0, bevel=0.012)
        detail.chamfer_box(bm, (BOARD_T, D - 2 * BOARD_T - 0.004, BOARD_H - 0.004),
                           (s * (W / 2 - BOARD_T / 2), 0.0, BOARD_H / 2), 0, bevel=0.012)
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            _i(geo.add_box(bm, (0.1, 0.1, 0.34), (sx * (W / 2 + 0.02), sy * (D / 2 + 0.02), 0.17)), 2)
            # 3 snow cap on the stake
            cap = _i(geo.add_uv_sphere(bm, 0.085, (sx * (W / 2 + 0.02), sy * (D / 2 + 0.02), 0.345),
                                       u_segments=8, v_segments=5), 3)
            for v in cap:
                v.co.z = 0.345 + (v.co.z - 0.345) * 0.55
    # snow strips on board tops (slightly narrower, sunk a little into the board)
    for s in (-1.0, 1.0):
        _i(geo.add_box(bm, (W - 0.3, BOARD_T * 0.8, 0.035), (0.0, s * (D / 2 - BOARD_T / 2), BOARD_H + 0.012)), 3)
        _i(geo.add_box(bm, (BOARD_T * 0.8, D - 0.5, 0.035), (s * (W / 2 - BOARD_T / 2), 0.0, BOARD_H + 0.012)), 3)
    # snow drifts against the outside of the boards
    for k in range(7):
        a = 2 * math.pi * k / 7 + 0.4
        x = math.cos(a) * (W / 2 + 0.12)
        y = math.sin(a) * (D / 2 + 0.12)
        x = max(-W / 2 - 0.12, min(W / 2 + 0.12, x))
        y = max(-D / 2 - 0.12, min(D / 2 + 0.12, y))
        r = rnd.uniform(0.16, 0.26)
        dr = _i(geo.add_uv_sphere(bm, r, (x, y, 0.0), u_segments=8, v_segments=5), 3)
        for v in dr:
            v.co.z = v.co.z * 0.45 - 0.02     # lower half sinks under the ground
    return finalize_single(bm, "m12_plot", [
        mat("m12_frame", FRAME_WOOD),
        mat("m12_soil", BED_SOIL),
        mat("m12_stake", FENCE_POST),
        mat("m12_snow", SNOW),
    ])


run_generator("m12_plot", build, expected_dims=None, sane_dims=(3.0, 4.2), max_tris=5000)

"""5월 인내의 시간 - 가문 밭 바닥 + 작물 이랑 4줄 + 갈라진 틈.

Used by: works/m05.js (design-works m05.md). Crops (m05_crop) are placed on the ridges at runtime
(config.w05.rows / cropZ / cropStep), weeds spawn on the bed.
Shape: irregular flat bed (z 0.02), 4 low ridges along Blender Y at x = ROWS, thin dark drought
       cracks lying just above the bed.
Origin: ground center (z 0). Bounding box ~ x -3.9..3.9, y -4.2..5.0 (Three.js z +4.2..-5.0).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m05_bed
"""
import math
import random

import bmesh

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import mat

# local colors (palette.py locked for this worktree -> reported for merge)
SOIL_DUSTY = "#9A8461"       # dry, dusty bed
SOIL_ROW = "#8C7552"
CRACK = "#5C4A35"

ROWS = (-2.4, -0.8, 0.8, 2.4)    # must match config.w05.rows
Y0, Y1 = -3.6, 4.4               # Blender Y (Three.js z = -y): ridges span z +3.6..-4.4
HALF_W = 0.34
H = 0.12
SEG = 16
PROFILE = [(-1.0, 0.0), (-0.6, 0.6), (0.0, 1.0), (0.6, 0.6), (1.0, 0.0)]
BED_Z = 0.02
BED_PTS = 26
CRACKS = 26


def ridge(bm, x0, rnd):
    rings = []
    for i in range(SEG + 1):
        t = i / SEG
        y = Y0 + (Y1 - Y0) * t
        taper = math.sin(min(1.0, min(t, 1.0 - t) / 0.08) * math.pi / 2)
        ring = []
        for j, (px, pz) in enumerate(PROFILE):
            edge = j in (0, len(PROFILE) - 1)
            ring.append(bm.verts.new((x0 + px * HALF_W + (0.0 if edge else rnd.uniform(-0.03, 0.03)), y,
                                      pz * H * taper * (1.0 + (0.0 if edge else rnd.uniform(-0.15, 0.1))))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(len(PROFILE) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))


def bed(bm, rnd):
    cy = (Y0 + Y1) / 2
    rx, ry = 3.9, (Y1 - Y0) / 2 + 0.6
    c = bm.verts.new((0.0, cy, BED_Z))
    ring = []
    for i in range(BED_PTS):
        a = 2 * math.pi * i / BED_PTS
        ca, sa = math.cos(a), math.sin(a)
        k = (abs(ca) ** 4 + abs(sa) ** 4) ** -0.25 * rnd.uniform(0.92, 1.02)
        ring.append(bm.verts.new((ca * rx * k, cy + sa * ry * k, BED_Z)))
    for i in range(BED_PTS):
        bm.faces.new((c, ring[i], ring[(i + 1) % BED_PTS])).material_index = 1


def build():
    rnd = random.Random(5)
    bm = bmesh.new()
    bed(bm, rnd)
    for x in ROWS:
        ridge(bm, x, rnd)
    # drought cracks: short zigzag chains between the rows
    for _ in range(CRACKS):
        lane = rnd.randrange(len(ROWS) + 1)
        edges = (-3.5,) + ROWS + (3.5,)
        x = (edges[lane] + edges[lane + 1]) / 2 + rnd.uniform(-0.2, 0.2)
        y = rnd.uniform(Y0, Y1)
        ang = rnd.uniform(0, math.pi)
        for _k in range(3):
            length = rnd.uniform(0.18, 0.34)
            dx, dy = math.cos(ang) * length, math.sin(ang) * length
            v = geo.add_box_rotated(bm, (length, 0.025, 0.01), (x + dx / 2, y + dy / 2, BED_Z + 0.004), (0, 0, ang))
            materials.set_material_index(v, 2)
            x, y = x + dx, y + dy
            ang += rnd.uniform(-1.0, 1.0)
    return finalize_single(bm, "m05_bed", [mat("m05_row", SOIL_ROW), mat("m05_bed", SOIL_DUSTY), mat("m05_crack", CRACK)])


run_generator("m05_bed", build, expected_dims=None, sane_dims=(7.0, 11.0), max_tris=5000)

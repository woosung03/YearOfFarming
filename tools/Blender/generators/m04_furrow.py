"""4월 공허함 - 빈 고랑 (일부가 흐트러짐).

Used by: works/m04.js (design-works m04.md).
Objects:
  m04_furrow          root: dry soil bed + 5 ridges, nothing growing. Ridge x=1.3 has a broken
                      middle and ridge x=-2.6 a gap (관리 못함).
  m04_furrow_loose_0..3  children: loose clumps lying in those gaps, origin = clump ground
                      center, so the runtime can shift them slightly in place (제자리에서 미세하게 어긋남).
Origin: ground center (z 0). Ridges run along Blender Y (= toward the viewer in Three.js).
Bounding box (root) ~ x -3.6..3.6, y -3.8..5.8, z 0..0.2.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m04_furrow
"""
import math
import random

import bmesh

from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import mat

# local colors (palette.py locked for this worktree -> reported for merge)
SOIL_DRY = "#8A7458"         # dry ridges
SOIL_BED = "#7A6550"
SOIL_LOOSE = "#94805F"       # crumbled, a little paler

RIDGE_XS = (-2.6, -1.3, 0.0, 1.3, 2.6)
Y0, Y1 = -3.4, 5.4
HALF_W = 0.5
H = 0.18
SEG = 20
PROFILE = [(-1.0, 0.0), (-0.7, 0.5), (-0.35, 0.9), (0.0, 1.0), (0.35, 0.9), (0.7, 0.5), (1.0, 0.0)]
# (x, y-ranges): broken ridges keep only these pieces
PIECES = {1.3: ((Y0, -0.6), (2.6, Y1)), -2.6: ((Y0, 1.4), (3.0, Y1))}
# loose clumps: (x, y, length, yaw deg) lying in the gaps
LOOSE = ((1.15, -0.1, 0.9, 14), (1.5, 1.0, 0.7, -22), (1.2, 2.0, 0.6, 35), (-2.75, 2.2, 0.8, -12))
BED_Z = 0.02
BED_PTS = 26


def ridge(bm, x0, y0, y1, rnd, half_w=HALF_W, h=H, seg=SEG, yaw=0.0, cx=None, cy=None):
    rings = []
    cx = x0 if cx is None else cx
    cy = (y0 + y1) / 2 if cy is None else cy
    ca, sa = math.cos(math.radians(yaw)), math.sin(math.radians(yaw))
    for i in range(seg + 1):
        t = i / seg
        y = y0 + (y1 - y0) * t
        taper = math.sin(min(1.0, min(t, 1.0 - t) / 0.15) * math.pi / 2)
        ring = []
        for j, (px, pz) in enumerate(PROFILE):
            edge = j in (0, len(PROFILE) - 1)
            lx = x0 + px * half_w * (0.8 + 0.2 * taper) + (0.0 if edge else rnd.uniform(-0.04, 0.04))
            ly = y + (0.0 if edge else rnd.uniform(-0.04, 0.04))
            lz = pz * h * taper * (1.0 + (0.0 if edge else rnd.uniform(-0.2, 0.15)))
            dx, dy = lx - cx, ly - cy
            ring.append(bm.verts.new((cx + dx * ca - dy * sa, cy + dx * sa + dy * ca, lz)))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(len(PROFILE) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))


def bed(bm, rnd):
    cy = (Y0 + Y1) / 2
    rx, ry = abs(RIDGE_XS[0]) + HALF_W + 0.5, (Y1 - Y0) / 2 + 0.4
    c = bm.verts.new((0.0, cy, BED_Z))
    ring = []
    for i in range(BED_PTS):
        a = 2 * math.pi * i / BED_PTS
        ca, sa = math.cos(a), math.sin(a)
        k = (abs(ca) ** 4 + abs(sa) ** 4) ** -0.25 * rnd.uniform(0.9, 1.02)
        ring.append(bm.verts.new((ca * rx * k, cy + sa * ry * k, BED_Z)))
    for i in range(BED_PTS):
        bm.faces.new((c, ring[i], ring[(i + 1) % BED_PTS])).material_index = 1


def build():
    rnd = random.Random(4)
    bm = bmesh.new()
    bed(bm, rnd)
    for x in RIDGE_XS:
        for y0, y1 in PIECES.get(x, ((Y0, Y1),)):
            ridge(bm, x, y0, y1, rnd, seg=max(4, round(SEG * (y1 - y0) / (Y1 - Y0))))
    root = finalize_single(bm, "m04_furrow", [mat("m04_soil", SOIL_DRY), mat("m04_bed", SOIL_BED)])
    for i, (x, y, length, yaw) in enumerate(LOOSE):
        b = bmesh.new()
        ridge(b, x, y - length / 2, y + length / 2, rnd, half_w=0.36, h=0.13, seg=5, yaw=yaw, cx=x, cy=y)
        finalize_child(b, f"m04_furrow_loose_{i}", [mat("m04_loose", SOIL_LOOSE)], root, pivot=(x, y, 0.0))
    return root


run_generator("m04_furrow", build, expected_dims=None, sane_dims=(7.0, 11.0), max_tris=5000,
              export_names=["m04_furrow"] + [f"m04_furrow_loose_{i}" for i in range(len(LOOSE))])

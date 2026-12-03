"""3월 설렘 - 갓 갈아놓은 고랑 (흙 둔덕 7줄 + 흙 바닥 + 흙덩이).

Used by: works/m03.js (design-works m03.md). Field-local: center ridge x=0 holds the seed at y=0.
Shape: 7 lumpy ridges running along Blender Y (= toward the viewer in Three.js), open bottom
       (sits on the ground plane), ends slope down to the ground. Clods scattered between ridges.
Origin: ground center (z 0). Ridge top height RIDGE_H at the middle of each ridge.
Shape also has a flat irregular soil bed (z 0.02) under the ridges.
Bounding box ~ x -4.9..4.9, y -3.8..5.8 (Three.js z +3.8..-5.8), z ~-0.05..0.27.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m03_furrow
"""
import math
import random

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import mat

# local colors (palette.py = shared/locked for this worktree -> reported for merge)
SOIL_TILLED = "#7E5E40"      # freshly turned soil (ridges)
SOIL_CLOD = "#5E442E"
SOIL_BED = "#6A4C33"         # flat tilled bed under the ridges

RIDGE_XS = (-3.9, -2.6, -1.3, 0.0, 1.3, 2.6, 3.9)
RIDGE_Y0, RIDGE_Y1 = -3.4, 5.4   # Blender Y (Three.js z = -y)
RIDGE_HALF_W = 0.52
RIDGE_H = 0.22
SEGMENTS = 22
PROFILE = [(-1.0, 0.0), (-0.72, 0.5), (-0.36, 0.9), (0.0, 1.0), (0.36, 0.9), (0.72, 0.5), (1.0, 0.0)]
CLODS = 48
BED_Z = 0.02
BED_PTS = 28


def ridge(bm, x0, rnd):
    rings = []
    for i in range(SEGMENTS + 1):
        t = i / SEGMENTS
        y = RIDGE_Y0 + (RIDGE_Y1 - RIDGE_Y0) * t
        taper = min(1.0, min(t, 1.0 - t) / 0.12)
        taper = math.sin(taper * math.pi / 2)
        wobble = 0.06 * math.sin(t * 9.0 + x0 * 3.1)      # hand-dug, not machine straight
        ring = []
        for j, (px, pz) in enumerate(PROFILE):
            edge = j in (0, len(PROFILE) - 1)
            jx = 0.0 if edge else rnd.uniform(-0.03, 0.03)
            jz = 0.0 if edge else rnd.uniform(-0.12, 0.12)
            ring.append(bm.verts.new((x0 + wobble + px * RIDGE_HALF_W * (0.85 + 0.15 * taper) + jx,
                                      y + (0.0 if edge else rnd.uniform(-0.04, 0.04)),
                                      pz * RIDGE_H * taper * (1.0 + jz))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(len(PROFILE) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))


def bed(bm, rnd):
    """Irregular flat soil patch (one n-gon fan) just above the ground plane."""
    cx, cy = 0.0, (RIDGE_Y0 + RIDGE_Y1) / 2
    rx, ry = abs(RIDGE_XS[0]) + RIDGE_HALF_W + 0.5, (RIDGE_Y1 - RIDGE_Y0) / 2 + 0.4
    c = bm.verts.new((cx, cy, BED_Z))
    ring = []
    for i in range(BED_PTS):
        a = 2 * math.pi * i / BED_PTS
        # superellipse (boxy field) with a ragged edge
        ca, sa = math.cos(a), math.sin(a)
        k = (abs(ca) ** 4 + abs(sa) ** 4) ** -0.25
        r = k * rnd.uniform(0.93, 1.02)
        ring.append(bm.verts.new((cx + ca * rx * r, cy + sa * ry * r, BED_Z)))
    faces = [bm.faces.new((c, ring[i], ring[(i + 1) % BED_PTS])) for i in range(BED_PTS)]
    for f in faces:
        f.material_index = 2


def build():
    import bmesh
    bm = bmesh.new()
    rnd = random.Random(3)
    bed(bm, rnd)
    for x0 in RIDGE_XS:
        ridge(bm, x0, rnd)
    for _ in range(CLODS):
        lane = rnd.randrange(len(RIDGE_XS) - 1)
        x = (RIDGE_XS[lane] + RIDGE_XS[lane + 1]) / 2 + rnd.uniform(-0.25, 0.25)
        y = rnd.uniform(RIDGE_Y0 + 0.4, RIDGE_Y1 - 0.4)
        r = rnd.uniform(0.05, 0.11)
        v = geo.add_sphere(bm, r, (x, y, r * 0.35), subdivisions=1)
        for p in v:
            p.co.z = (p.co.z - r * 0.35) * 0.7 + r * 0.35
        materials.set_material_index(v, 1)
    return finalize_single(bm, "m03_furrow", [mat("m03_soil", SOIL_TILLED), mat("m03_clod", SOIL_CLOD), mat("m03_bed", SOIL_BED)])


run_generator("m03_furrow", build, expected_dims=None, sane_dims=(8.0, 12.0), max_tris=5000)

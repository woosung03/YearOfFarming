"""6월 열의 - 자명종 시계 (1.5시간 칸이 칠해진 판, 울리는 종 2개).

Used by: works/m06.js (design-works m06.md). Hands run; they stop only at the 1.5-hour slot;
forced rest = the clock rings (runtime shake + bell glow).
Objects:
  m06_clock       root: round case (axis Blender Y), dial, 12 ticks, 1.5-hour wedge
                  (WEDGE_START..+1.5 h, material m06_wedge), 2 bells + hammer, 2 feet
  m06_clock_hour  child, origin = dial center, points to 12 (+Z) - runtime rotates about local Z
  m06_clock_min   child, same pivot
  m06_clock_bells child (both bells + hammer), origin = between the bells - shakes when ringing
Origin: feet bottom center (z 0). Dial faces -Y (Three.js +Z). Exaggerated: ~0.5 m tall.
Clock angles: hour h -> theta = h*30 deg clockwise from 12 as seen from the front (x = sin, z = cos).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m06_clock
"""
import math

import bmesh

from common import detail, geo, materials
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import STEEL_DARK, mat

CASE_RED = "#C0453A"         # local colors (palette.py locked)
DIAL = "#F4EEDF"
WEDGE = "#E8A33C"            # the 1.5-hour slot
INK = "#2E2A26"
BELL = "#D4B054"

R = 0.17
CZ = 0.22                    # dial center height
DEPTH = 0.09
WEDGE_START = 2.0            # hours (must match config.w06.clock.wedgeStart)
WEDGE_HOURS = 1.5


def dial_pt(r, theta, y):
    return (r * math.sin(theta), y, CZ + r * math.cos(theta))


def hand(bm, length, width, y, idx):
    v = geo.add_box(bm, (width, 0.008, length), (0.0, y, CZ + length / 2 - 0.02))
    materials.set_material_index(v, idx)


def build():
    bm = bmesh.new()
    detail.lathe(bm, [(R, -DEPTH / 2), (R + 0.02, -DEPTH / 2 + 0.015), (R + 0.02, DEPTH / 2), (R * 0.6, DEPTH / 2 + 0.01)],
                 (0, 0, CZ), (0, 1, 0), 0, segments=20)
    yf = -DEPTH / 2 - 0.002
    v = geo.add_cylinder_between(bm, R * 0.96, R * 0.96, (0, -DEPTH / 2 + 0.01, CZ), (0, yf, CZ), segments=20)
    materials.set_material_index(v, 1)
    # 1.5-hour wedge (fan) just in front of the dial
    y = yf - 0.003
    t0, t1 = math.radians(WEDGE_START * 30), math.radians((WEDGE_START + WEDGE_HOURS) * 30)
    c = bm.verts.new(dial_pt(0.0, 0.0, y))
    ring = [bm.verts.new(dial_pt(R * 0.86, t0 + (t1 - t0) * i / 6, y)) for i in range(7)]
    for a, b in zip(ring, ring[1:]):
        bm.faces.new((c, b, a)).material_index = 2
    for h in range(12):
        th = math.radians(h * 30)
        size = (0.02, 0.006, 0.035) if h % 3 == 0 else (0.012, 0.006, 0.022)
        x, _, z = dial_pt(R * 0.82, th, 0)
        v = geo.add_box_rotated(bm, size, (x, y - 0.004, z), (0, th, 0))
        materials.set_material_index(v, 3)
    for sx in (-1, 1):
        v = geo.add_cylinder_between(bm, 0.018, 0.012, (sx * 0.1, 0, CZ - R * 0.8), (sx * 0.15, 0, 0.0), segments=6)
        materials.set_material_index(v, 4)
    root = finalize_single(bm, "m06_clock", [mat("m06_case", CASE_RED), mat("m06_dial", DIAL), mat("m06_wedge", WEDGE),
                                             mat("m06_ink", INK), mat("m06_feet", STEEL_DARK)])

    pivot = (0.0, yf - 0.012, CZ)
    for name, length, width, yy in (("hour", R * 0.55, 0.022, yf - 0.012), ("min", R * 0.8, 0.014, yf - 0.022)):
        b = bmesh.new()
        hand(b, length, width, yy, 0)
        finalize_child(b, f"m06_clock_{name}", [mat("m06_ink", INK)], root, pivot=pivot)

    b = bmesh.new()
    for sx in (-1, 1):
        th = math.radians(sx * 38)
        cx, cz = (R + 0.035) * math.sin(th), CZ + (R + 0.035) * math.cos(th)
        detail.lathe(b, [(0.075, -0.02), (0.072, 0.0), (0.05, 0.035), (0.0, 0.05)], (cx, 0, cz),
                     (math.sin(th), 0, math.cos(th)), 0, segments=12, cap_end=False)
    v = geo.add_cylinder_between(b, 0.008, 0.008, (0, 0, CZ + R + 0.02), (0, 0, CZ + R + 0.09), segments=6)
    materials.set_material_index(v, 1)
    v = geo.add_sphere(b, 0.018, (0, 0, CZ + R + 0.095), subdivisions=1)
    materials.set_material_index(v, 1)
    finalize_child(b, "m06_clock_bells", [mat("m06_bell", BELL), mat("m06_hammer", STEEL_DARK)], root,
                   pivot=(0.0, 0.0, CZ + R + 0.04))
    return root


run_generator("m06_clock", build, expected_dims=None, sane_dims=(0.35, 0.6), max_tris=2000,
              export_names=["m06_clock", "m06_clock_hour", "m06_clock_min", "m06_clock_bells"])

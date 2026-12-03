"""6월 열의 - 접이식 의자 1개 (1.5시간 수면 자리, 시계가 그 위에 놓임).

Used by: works/m06.js (design-works m06.md). m06_clock sits on the seat (config.w06.clockOnSeat).
Shape: X-crossed side legs (two per side), slatted seat at SEAT_Z, two-slat backrest, cross bars.
Origin: floor center under the seat (z 0). Front = -Y (Three.js +Z).
Bounding box ~ 0.5 x 0.6 x 0.86 m.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m06_chair
"""
import bmesh

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import STEEL, mat

CHAIR_WOOD = "#C9A36A"       # local color (palette.py locked)
SEAT_Z = 0.46
HALF_W = 0.23
TUBE = 0.016


def build():
    bm = bmesh.new()
    for sx in (-1, 1):
        x = sx * HALF_W
        # X legs: front-bottom -> back-top (backrest post) and back-bottom -> front-top (seat front)
        detail.cable(bm, [(x, -0.24, 0.0), (x, 0.2, 0.86)], 0, radius=TUBE, segments=6)
        detail.cable(bm, [(x, 0.24, 0.0), (x, -0.2, SEAT_Z)], 0, radius=TUBE, segments=6)
    for y, z in ((-0.24, 0.03), (0.24, 0.03), (-0.2, SEAT_Z - 0.02)):
        v = geo.add_cylinder_between(bm, TUBE * 0.8, TUBE * 0.8, (-HALF_W, y, z), (HALF_W, y, z), segments=6)
        materials.set_material_index(v, 0)
    for i in range(4):
        y = -0.18 + i * 0.09
        detail.chamfer_box(bm, (HALF_W * 2 + 0.04, 0.075, 0.025), (0.0, y, SEAT_Z + 0.01 + i * 0.004), 1, bevel=0.006)
    for z in (0.66, 0.78):
        detail.chamfer_box(bm, (HALF_W * 2 + 0.04, 0.025, 0.08), (0.0, 0.17 + (z - 0.66) * 0.07, z), 1, bevel=0.006)
    return finalize_single(bm, "m06_chair", [mat("m06_tube", STEEL), mat("m06_wood", CHAIR_WOOD)])


run_generator("m06_chair", build, expected_dims=None, sane_dims=(0.7, 1.0), max_tris=1500)

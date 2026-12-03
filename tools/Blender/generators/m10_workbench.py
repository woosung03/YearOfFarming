"""10월 해탈 - 멈춘 작업대 1개 (진전 없음).

Used by: works/m10.js (design-works m10.md). The wireframe box tower grows behind it (Three.js).
Shape: heavy plank top on four legs + lower shelf, back tool board with hanging tools
       (hammer, saw, square), a vise on the left end, a half-built crate (three sides) and a
       hand plane left on the top, a plank leaning on the right leg, a stool in front-left.
Origin: floor center under the bench (z 0). Front = Blender -Y -> Three.js +Z (viewer).
Empty: m10_light = where the small light stays after letting go (above the half-built crate).
Bounding box ~ x -1.15..1.2, y -0.85..0.45, z 0..1.62.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m10_workbench
"""
import bmesh

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import CRATE_PINE, DOOR_WOOD, STEEL, STEEL_DARK, mat

BENCH_WOOD = "#8A6440"     # worn bench (local color - palette.py locked for this worktree)
TOP_W, TOP_D, TOP_T, TOP_Z = 2.0, 0.78, 0.07, 0.9
LIGHT_AT = (0.25, -0.05, 1.32)


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def build():
    bm = bmesh.new()
    # 0 bench wood: top, legs, aprons, shelf, back board --------------------
    detail.chamfer_box(bm, (TOP_W, TOP_D, TOP_T), (0.0, 0.0, TOP_Z - TOP_T / 2), 0, bevel=0.015)
    geo.add_four_legs(bm, leg_size=0.09, offset_x=TOP_W / 2 - 0.12, offset_y=TOP_D / 2 - 0.1,
                      height=TOP_Z - TOP_T, center_z=(TOP_Z - TOP_T) / 2, material_index=0)
    _i(geo.add_box(bm, (TOP_W - 0.3, 0.03, 0.12), (0.0, -(TOP_D / 2 - 0.1) - 0.05, TOP_Z - TOP_T - 0.07)), 0)
    _i(geo.add_box(bm, (TOP_W - 0.3, TOP_D - 0.26, 0.035), (0.0, 0.0, 0.22)), 0)
    # back tool board on two posts
    for x in (-0.85, 0.85):
        _i(geo.add_box(bm, (0.07, 0.07, 0.72), (x, TOP_D / 2 - 0.05, TOP_Z + 0.34)), 0)
    _i(geo.add_box(bm, (1.78, 0.03, 0.5), (0.0, TOP_D / 2 - 0.035, TOP_Z + 0.38)), 1)

    # 2 steel: hanging tools on the board (front face = -Y) ------------------
    board_front = TOP_D / 2 - 0.035 - 0.015
    # hammer: handle + head
    _i(geo.add_box(bm, (0.035, 0.025, 0.3), (-0.55, board_front - 0.02, TOP_Z + 0.36)), 1)
    _i(geo.add_box(bm, (0.15, 0.04, 0.05), (-0.55, board_front - 0.03, TOP_Z + 0.52)), 2)
    # saw: blade (thin plate) + handle
    _i(geo.add_box_rotated(bm, (0.42, 0.012, 0.11), (-0.1, board_front - 0.01, TOP_Z + 0.4), (0.0, -0.12, 0.0)), 2)
    _i(geo.add_box(bm, (0.1, 0.03, 0.09), (0.16, board_front - 0.02, TOP_Z + 0.43)), 3)
    # square
    _i(geo.add_box(bm, (0.03, 0.012, 0.26), (0.5, board_front - 0.01, TOP_Z + 0.4)), 2)
    _i(geo.add_box(bm, (0.16, 0.012, 0.03), (0.57, board_front - 0.01, TOP_Z + 0.285)), 2)
    # pegs
    for x in (-0.55, -0.1, 0.5):
        _i(geo.add_cylinder_between(bm, 0.008, 0.008, (x, board_front + 0.02, TOP_Z + 0.6),
                                    (x, board_front - 0.04, TOP_Z + 0.6), segments=5), 3)

    # vise on the left end
    _i(geo.add_box(bm, (0.2, 0.14, 0.12), (-0.86, -TOP_D / 2 + 0.02, TOP_Z + 0.06)), 4)
    _i(geo.add_box(bm, (0.2, 0.05, 0.14), (-0.86, -TOP_D / 2 - 0.08, TOP_Z + 0.05)), 4)
    _i(geo.add_cylinder_between(bm, 0.012, 0.012, (-0.86, -TOP_D / 2 - 0.1, TOP_Z + 0.03),
                                (-0.86, -TOP_D / 2 - 0.28, TOP_Z + 0.03), segments=6), 2)
    _i(geo.add_cylinder_between(bm, 0.01, 0.01, (-0.95, -TOP_D / 2 - 0.26, TOP_Z + 0.03),
                                (-0.77, -TOP_D / 2 - 0.26, TOP_Z + 0.03), segments=5), 2)

    # 5 half-built crate: bottom + back + left side only (never finished) ----
    cx, cy, cz = 0.25, -0.02, TOP_Z
    _i(geo.add_box(bm, (0.5, 0.38, 0.02), (cx, cy, cz + 0.01 + 0.004)), 5)
    _i(geo.add_box(bm, (0.5, 0.02, 0.3), (cx, cy + 0.18, cz + 0.17)), 5)
    _i(geo.add_box(bm, (0.02, 0.34, 0.3), (cx - 0.24, cy, cz + 0.17)), 5)
    # one loose slat lying in front of it
    _i(geo.add_box_rotated(bm, (0.48, 0.07, 0.02), (cx + 0.1, -0.3, cz + 0.014), (0.0, 0.0, 0.3)), 5)
    # hand plane
    _i(geo.add_box(bm, (0.24, 0.07, 0.05), (-0.42, -0.12, TOP_Z + 0.029)), 1)
    _i(geo.add_box(bm, (0.04, 0.05, 0.06), (-0.45, -0.12, TOP_Z + 0.08)), 4)

    # 1 plank leaning on the right end, 3 stool ------------------------------
    _i(geo.add_box_rotated(bm, (0.2, 0.025, 1.3), (1.12, -0.2, 0.63), (0.0, 0.2, 0.0)), 5)
    _i(geo.add_cylinder(bm, 0.2, 0.2, 0.05, (-0.6, -0.65, 0.5), segments=10), 3)
    for dx, dy in ((-0.12, -0.08), (0.12, -0.08), (0.0, 0.12)):
        _i(geo.add_cylinder_between(bm, 0.025, 0.02, (-0.6 + dx * 1.3, -0.65 + dy * 1.3, 0.0),
                                    (-0.6 + dx * 0.7, -0.65 + dy * 0.7, 0.48), segments=5), 3)

    return finalize_single(bm, "m10_workbench", [
        mat("m10_bench", BENCH_WOOD),
        mat("m10_board", DOOR_WOOD),
        mat("m10_steel", STEEL),
        mat("m10_dark", "#4E3A2A"),
        mat("m10_iron", STEEL_DARK),
        mat("m10_pine", CRATE_PINE),
    ])


run_generator("m10_workbench", build, expected_dims=None, sane_dims=(1.8, 2.8), max_tris=5000,
              empties=[("m10_light", LIGHT_AT)])

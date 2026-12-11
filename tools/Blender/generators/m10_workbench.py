"""10월 해탈 - 멈춘 작업대 1개 (진전 없음).

Used by: stages/m10.js (주인공, 5.2 m 클로즈업), stages/m11.js (10월 대역, 착지 intro).
Shape: plank top (4 boards) on four legs with aprons, side stretchers and a slatted lower shelf,
       back tool board (boards on two posts) with hanging tools (hammer, saw, square, chisel),
       a vise on the left end, a half-built crate (bottom + back + left side, slats on corner
       posts, a few nails) and a hand plane left on the top, a plank leaning on the right leg,
       a stool in front-left.
Batch 7 c4 ①: every raw box -> chamfered (common/detail.chamfer_box), round parts 8-16 sided
       (smooth by angle), AO + per-board tint baked to vertex colour. Same layout / bbox /
       origin / m10_light as before (2.35 x 1.24 x 1.63 m) - stages place it by those.
Origin: floor center under the bench (z 0). Front = Blender -Y -> Three.js +Z (viewer).
Empty: m10_light = where the small light stays after letting go (above the half-built crate).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m10_workbench
     (Linux: tools/Blender/build_linux.sh m10_workbench)
"""
import math

import bmesh

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import CRATE_PINE, DOOR_WOOD, STEEL, STEEL_DARK, mat

BENCH_WOOD = "#8A6440"     # worn bench (local color - palette.py locked for this worktree)
TOP_W, TOP_D, TOP_T, TOP_Z = 2.0, 0.78, 0.07, 0.9
LIGHT_AT = (0.25, -0.05, 1.32)
BEV = 0.012                # default chamfer (m)

W_BENCH, W_BOARD, W_STEEL, W_DARK, W_IRON, W_PINE = range(6)


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def cbox(bm, size, loc, idx, bevel=BEV, euler=None):
    return detail.chamfer_box(bm, size, loc, idx, bevel=bevel, euler=euler)


def cyl(bm, r0, r1, a, b, idx, seg=10):
    return _i(geo.add_cylinder_between(bm, r0, r1, a, b, segments=seg), idx)


def build_bench(bm):
    # top: four boards along X, small gaps, the front one a hair lower (worn)
    n = 4
    bw = (TOP_D - 0.006 * (n - 1)) / n
    for k in range(n):
        y = -TOP_D / 2 + bw / 2 + k * (bw + 0.006)
        dz = -0.004 if k == 0 else (0.002 if k == 2 else 0.0)
        cbox(bm, (TOP_W - 0.01 * (k % 2), bw, TOP_T), (0.005 * (k % 2), y, TOP_Z - TOP_T / 2 + dz), W_BENCH, bevel=0.01)
    # legs (chamfered posts)
    lx, ly = TOP_W / 2 - 0.12, TOP_D / 2 - 0.1
    leg_h = TOP_Z - TOP_T
    for sx in (-1, 1):
        for sy in (-1, 1):
            cbox(bm, (0.09, 0.09, leg_h), (sx * lx, sy * ly, leg_h / 2), W_BENCH, bevel=0.012)
    # aprons under the top (front / back / sides)
    ap_z = TOP_Z - TOP_T - 0.07
    for sy in (-1, 1):
        cbox(bm, (2 * lx - 0.09, 0.03, 0.12), (0.0, sy * (ly + 0.05), ap_z), W_BENCH, bevel=0.008)
    for sx in (-1, 1):
        cbox(bm, (0.03, 2 * ly - 0.09, 0.12), (sx * (lx + 0.05), 0.0, ap_z), W_BENCH, bevel=0.008)
    # side stretchers + lower shelf of three slats on two bearers
    for sx in (-1, 1):
        cbox(bm, (0.05, 2 * ly - 0.09, 0.06), (sx * lx, 0.0, 0.18), W_BENCH, bevel=0.008)
    for sy in (-1, 1):
        cbox(bm, (2 * lx - 0.09, 0.05, 0.05), (0.0, sy * (ly - 0.06), 0.2), W_BENCH, bevel=0.0)   # under the slats
    sw = (TOP_D - 0.26) / 3
    for k in range(3):
        y = -(TOP_D - 0.26) / 2 + sw / 2 + k * sw
        cbox(bm, (TOP_W - 0.3, sw - 0.012, 0.03), (0.0, y, 0.24), W_BENCH, bevel=0.006)


def build_board(bm):
    """Back tool board: two posts + four horizontal boards; returns the front face y."""
    for x in (-0.85, 0.85):
        cbox(bm, (0.07, 0.07, 0.72), (x, TOP_D / 2 - 0.05, TOP_Z + 0.34), W_BENCH, bevel=0.01)
    bh = 0.5 / 4
    for k in range(4):
        z = TOP_Z + 0.38 - 0.25 + bh / 2 + k * bh
        cbox(bm, (1.78 - 0.02 * (k % 2), 0.03, bh - 0.008), (0.0, TOP_D / 2 - 0.035, z), W_BOARD, bevel=0.006)
    return TOP_D / 2 - 0.035 - 0.015


def build_tools(bm, front):
    z0 = TOP_Z
    # hammer: round handle, chamfered head + face, angled claw
    cyl(bm, 0.016, 0.019, (-0.55, front - 0.02, z0 + 0.22), (-0.55, front - 0.02, z0 + 0.5), W_DARK, seg=10)
    cbox(bm, (0.12, 0.04, 0.045), (-0.53, front - 0.03, z0 + 0.52), W_IRON, bevel=0.008)
    cbox(bm, (0.05, 0.035, 0.03), (-0.61, front - 0.03, z0 + 0.535), W_IRON, bevel=0.006, euler=(0.0, -0.5, 0.0))
    cyl(bm, 0.024, 0.022, (-0.47, front - 0.03, z0 + 0.52), (-0.445, front - 0.03, z0 + 0.52), W_IRON, seg=10)
    # saw: tapered blade (thin prism) + chamfered handle
    blade = geo.add_prism(bm, [(-0.31, 0.0), (0.11, 0.0), (0.11, 0.11), (-0.31, 0.06)], 'y',
                          front - 0.016, front - 0.004)
    _i(blade, W_STEEL)
    for v in blade:
        v.co.z += z0 + 0.35
    cbox(bm, (0.1, 0.032, 0.11), (0.16, front - 0.02, z0 + 0.43), W_DARK, bevel=0.01)
    # square (steel L) + chisel (round handle, flat blade)
    cbox(bm, (0.03, 0.012, 0.26), (0.5, front - 0.01, z0 + 0.4), W_STEEL, bevel=0.004)
    cbox(bm, (0.16, 0.012, 0.03), (0.57, front - 0.01, z0 + 0.285), W_STEEL, bevel=0.004)
    cyl(bm, 0.014, 0.016, (0.74, front - 0.02, z0 + 0.36), (0.74, front - 0.02, z0 + 0.48), W_DARK, seg=8)
    cbox(bm, (0.022, 0.008, 0.1), (0.74, front - 0.02, z0 + 0.31), W_STEEL, bevel=0.003)
    # pegs (round)
    for x in (-0.55, -0.1, 0.5, 0.74):
        cyl(bm, 0.008, 0.008, (x, front + 0.02, z0 + 0.6), (x, front - 0.04, z0 + 0.6), W_DARK, seg=6)


def build_vise(bm):
    y0, z0 = -TOP_D / 2, TOP_Z
    cbox(bm, (0.2, 0.14, 0.12), (-0.86, y0 + 0.02, z0 + 0.06), W_IRON, bevel=0.014)
    cbox(bm, (0.2, 0.05, 0.14), (-0.86, y0 - 0.08, z0 + 0.05), W_IRON, bevel=0.012)
    cbox(bm, (0.18, 0.012, 0.02), (-0.86, y0 - 0.05, z0 + 0.115), W_STEEL, bevel=0.003)   # jaw plate
    cyl(bm, 0.013, 0.013, (-0.86, y0 - 0.1, z0 + 0.03), (-0.86, y0 - 0.28, z0 + 0.03), W_STEEL, seg=10)   # screw
    cyl(bm, 0.008, 0.008, (-0.95, y0 - 0.26, z0 + 0.03), (-0.77, y0 - 0.26, z0 + 0.03), W_STEEL, seg=8)   # tommy bar
    for x0, x1 in ((-0.965, -0.945), (-0.775, -0.755)):   # end knobs
        cyl(bm, 0.015, 0.015, (x0, y0 - 0.26, z0 + 0.03), (x1, y0 - 0.26, z0 + 0.03), W_IRON, seg=8)


def build_crate(bm):
    """Half-built crate: slatted bottom, back and left side on corner posts (front + right never made)."""
    cx, cy, cz = 0.25, -0.02, TOP_Z
    for k in range(3):   # bottom slats along X
        cbox(bm, (0.5, 0.11, 0.02), (cx, cy - 0.12 + k * 0.12, cz + 0.014), W_PINE, bevel=0.005)
    for k in range(3):   # back slats
        cbox(bm, (0.5, 0.02, 0.085), (cx, cy + 0.18, cz + 0.07 + k * 0.095), W_PINE, bevel=0.005)
    for k in range(2):   # left side slats (top one never nailed on)
        cbox(bm, (0.02, 0.34, 0.085), (cx - 0.24, cy, cz + 0.07 + k * 0.095), W_PINE, bevel=0.005)
    for dx, dy in ((-0.22, 0.16), (0.22, 0.16), (-0.22, -0.16)):
        cbox(bm, (0.035, 0.035, 0.3), (cx + dx, cy + dy, cz + 0.17), W_PINE, bevel=0.006)
    # nail heads on the back slats (front face -Y)
    for k in range(3):
        for dx in (-0.22, 0.22):
            detail.bolt(bm, (cx + dx, cy + 0.17, cz + 0.07 + k * 0.095), (0.0, -1.0, 0.0), W_IRON,
                        radius=0.006, height=0.004, segments=5)
    # one loose slat lying in front of it + a few loose nails
    cbox(bm, (0.48, 0.07, 0.02), (cx + 0.1, -0.3, cz + 0.014), W_PINE, bevel=0.005, euler=(0.0, 0.0, 0.3))
    for x, y, yaw in ((0.62, -0.28, 0.4), (0.66, -0.2, 1.7), (0.57, -0.16, 2.6)):
        a = (x, y, cz + 0.006)
        b = (x + 0.05 * math.cos(yaw), y + 0.05 * math.sin(yaw), cz + 0.006)
        cyl(bm, 0.003, 0.003, a, b, W_STEEL, seg=5)


def build_plane(bm):
    x, y, z = -0.42, -0.12, TOP_Z
    cbox(bm, (0.24, 0.07, 0.05), (x, y, z + 0.027), W_BOARD, bevel=0.012)
    cbox(bm, (0.03, 0.06, 0.03), (x + 0.02, y, z + 0.06), W_IRON, bevel=0.004, euler=(0.0, 0.5, 0.0))   # blade
    cbox(bm, (0.045, 0.03, 0.07), (x - 0.07, y, z + 0.08), W_DARK, bevel=0.01, euler=(0.0, 0.25, 0.0))  # tote
    _i(geo.add_uv_sphere(bm, 0.022, (x + 0.085, y, z + 0.065), u_segments=10, v_segments=6), W_DARK)     # knob


def build_extras(bm):
    # plank leaning on the right end
    cbox(bm, (0.2, 0.025, 1.3), (1.12, -0.2, 0.63), W_PINE, bevel=0.006, euler=(0.0, 0.2, 0.0))
    # stool: chamfered round seat + three splayed round legs
    detail.chamfer_cylinder(bm, 0.2, (-0.6, -0.65, 0.475), (-0.6, -0.65, 0.525), W_DARK, bevel=0.012, segments=16)
    for dx, dy in ((-0.12, -0.08), (0.12, -0.08), (0.0, 0.12)):
        cyl(bm, 0.025, 0.02, (-0.6 + dx * 1.3, -0.65 + dy * 1.3, 0.0), (-0.6 + dx * 0.7, -0.65 + dy * 0.7, 0.48),
            W_DARK, seg=8)
    # pencil on the top
    cyl(bm, 0.006, 0.006, (0.75, -0.25, TOP_Z + 0.006), (0.9, -0.2, TOP_Z + 0.006), W_PINE, seg=6)


def build():
    bm = bmesh.new()
    build_bench(bm)
    front = build_board(bm)
    build_tools(bm, front)
    build_vise(bm)
    build_crate(bm)
    build_plane(bm)
    build_extras(bm)
    return finalize_single(bm, "m10_workbench", [
        mat("m10_bench", BENCH_WOOD),
        mat("m10_board", DOOR_WOOD),
        mat("m10_steel", STEEL),
        mat("m10_dark", "#4E3A2A"),
        mat("m10_iron", STEEL_DARK),
        mat("m10_pine", CRATE_PINE),
    ])


run_generator("m10_workbench", build, expected_dims=(2.3471, 1.24, 1.6269), dim_tolerance=0.03,
              max_tris=3000, empties=[("m10_light", LIGHT_AT)],
              ao=True, ao_opts={"tint": 0.05, "tint_scale": 3.0},
              required_nodes=["m10_workbench", "m10_light"], max_materials=6)

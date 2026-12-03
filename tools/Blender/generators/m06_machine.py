"""6월 열의 - 양수기 + 맞물린 톱니 3개 (1학기 「111번의 커밋」 모듈 맞물림 [초안]).

Used by: works/m06.js (design-works m06.md). Hold = gears speed up and heat (runtime).
[초안] gear shape (사용자 2026-12-03, 자료 받으면 교체): spur gears of one module (MODULE), trapezoid
teeth, 5 round lightening holes in the web (gears too small for holes = solid), hex hub. Teeth counts must match config.w06.teeth.
Objects:
  m06_machine   root: skid base, back panel with bolts, axle stubs, pump tank + pipe + spout
  m06_gear_A/B/C children, origin = gear center (axle). Gear plane = Blender XZ (faces the viewer),
                axis = Blender Y (= Three.js Z). Tooth 0 points +X; runtime rotates about local Z.
                Materials: m06_brass (heat tint at runtime), m06_hub
Origin: skid bottom center (z 0). Front = -Y (Three.js +Z).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m06_machine
"""
import math

import bmesh

from common import detail, geo, materials
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import STEEL, STEEL_DARK, mat

BRASS = "#B08D3C"            # local color (palette.py locked) - heat tint = runtime
PUMP_GREEN = "#4F6E58"       # painted pump body
MODULE = 0.08
THICK = 0.1
GEARS = (("A", 18, -0.7, 1.3), ("B", 12, None, None), ("C", 8, None, None))   # B, C solved below
ANG_AB = math.radians(-15.0)
ANG_BC = math.radians(25.0)
HOLES = 5


def solve_centers():
    r = {n: MODULE * t / 2 for n, t, _, _ in GEARS}
    a = (GEARS[0][2], GEARS[0][3])
    b = (a[0] + (r["A"] + r["B"]) * math.cos(ANG_AB), a[1] + (r["A"] + r["B"]) * math.sin(ANG_AB))
    c = (b[0] + (r["B"] + r["C"]) * math.cos(ANG_BC), b[1] + (r["B"] + r["C"]) * math.sin(ANG_BC))
    return {"A": a, "B": b, "C": c}


def P(cx, cz, rad, ang, y):
    return (cx + rad * math.cos(ang), y, cz + rad * math.sin(ang))


def quad_strip(bm, la, lb, flip=False, closed=True):
    n = len(la)
    for i in range(n if closed else n - 1):
        j = (i + 1) % n
        f = (la[i], la[j], lb[j], lb[i])
        bm.faces.new(tuple(reversed(f)) if flip else f)


def gear(bm, teeth, cx, cz, idx_brass, idx_hub):
    r = MODULE * teeth / 2
    ra, rf = r + MODULE, r - 1.25 * MODULE
    rim_in = rf - MODULE * 1.4
    hub_r = max(MODULE * 2.0, r * 0.24)
    solid = rim_in < hub_r + 0.08          # small gear: no room for holes -> rim runs down to the hub
    if solid:
        rim_in = hub_r * 0.9
    pitch = 2 * math.pi / teeth
    prof = []
    for k in range(teeth):
        a0 = k * pitch
        prof += [(rf, a0 - 0.3 * pitch), (ra, a0 - 0.15 * pitch), (ra, a0 + 0.15 * pitch), (rf, a0 + 0.3 * pitch)]
    h = THICK / 2
    of = [bm.verts.new(P(cx, cz, rr, aa, -h)) for rr, aa in prof]
    ob = [bm.verts.new(P(cx, cz, rr, aa, h)) for rr, aa in prof]
    inf = [bm.verts.new(P(cx, cz, rim_in, aa, -h)) for _, aa in prof]
    inb = [bm.verts.new(P(cx, cz, rim_in, aa, h)) for _, aa in prof]
    quad_strip(bm, of, ob)            # tooth walls
    quad_strip(bm, of, inf, flip=True)
    quad_strip(bm, ob, inb)
    quad_strip(bm, inf, inb, flip=True)
    rim = of + ob + inf + inb
    materials.set_material_index(rim, idx_brass)

    # web with round holes: one star-shaped sector per hole, quad strip boundary -> hole loop
    wh = THICK * 0.28
    holes = 0 if solid else HOLES
    r1, r2 = hub_r * 0.9, rim_in + 0.012
    rc = (r1 + r2) / 2
    rh = min(0.36 * (r2 - r1), 0.62 * rc * math.sin(math.pi / HOLES))
    web = []
    for s in range(holes):
        a0 = 2 * math.pi * s / HOLES + pitch / 2
        a1 = a0 + 2 * math.pi / HOLES
        am = (a0 + a1) / 2
        cxh, czh = cx + rc * math.cos(am), cz + rc * math.sin(am)
        loop = []
        for i in range(4):
            loop.append((r1, a0 + (a1 - a0) * i / 4))
        for i in range(2):
            loop.append((r1 + (r2 - r1) * i / 2, a1))
        for i in range(6):
            loop.append((r2, a1 - (a1 - a0) * i / 6))
        for i in range(2):
            loop.append((r2 - (r2 - r1) * i / 2, a0))
        pts = [(cx + rr * math.cos(aa), cz + rr * math.sin(aa)) for rr, aa in loop]
        hole = []
        for x, z in pts:
            dx, dz = x - cxh, z - czh
            d = math.hypot(dx, dz)
            hole.append((cxh + dx / d * rh, czh + dz / d * rh))
        for y, flip in ((-wh, True), (wh, False)):
            bl = [bm.verts.new((x, y, z)) for x, z in pts]
            hl = [bm.verts.new((x, y, z)) for x, z in hole]
            quad_strip(bm, bl, hl, flip=flip)
            web += bl + hl
            if y < 0:
                hf = hl
            else:
                quad_strip(bm, hf, hl, flip=False)   # hole wall
    materials.set_material_index(web, idx_brass)
    v = geo.add_cylinder_between(bm, hub_r, hub_r, (cx, -THICK * 0.75, cz), (cx, THICK * 0.75, cz), segments=6)
    materials.set_material_index(v, idx_hub)
    v = geo.add_cylinder_between(bm, hub_r * 0.45, hub_r * 0.45, (cx, -THICK * 0.95, cz), (cx, -THICK * 0.7, cz), segments=8)
    materials.set_material_index(v, idx_hub)


def build():
    centers = solve_centers()
    bm = bmesh.new()
    detail.chamfer_box(bm, (4.3, 0.9, 0.15), (-0.35, 0.1, 0.075), 0, bevel=0.02)                  # skid
    detail.chamfer_box(bm, (3.4, 0.08, 2.0), (0.05, 0.22, 0.15 + 1.0), 1, bevel=0.015)           # back panel
    for x, z in ((-1.55, 0.3), (1.65, 0.3), (-1.55, 2.05), (1.65, 2.05)):
        detail.bolt(bm, (x, 0.18 - detail.SINK, z), (0, -1, 0), 0, radius=0.03, height=0.025)
    for name, (cx, cz) in centers.items():
        v = geo.add_cylinder_between(bm, 0.035, 0.035, (cx, 0.19, cz), (cx, -0.02, cz), segments=8)
        materials.set_material_index(v, 0)
    # pump: tank, dome, pipe to the panel, spout
    detail.lathe(bm, [(0.34, 0.0), (0.36, 0.08), (0.36, 0.9), (0.28, 1.05), (0.1, 1.12)], (-2.05, 0.05, 0.15), (0, 0, 1), 2, segments=14)
    detail.cable(bm, [(-2.05, 0.05, 1.2), (-2.05, 0.05, 1.5), (-1.85, 0.12, 1.7), (-1.62, 0.18, 1.7)], 0, radius=0.06, segments=8)
    detail.cable(bm, [(-2.05, -0.3, 0.6), (-2.05, -0.55, 0.6), (-2.05, -0.7, 0.42)], 0, radius=0.055, segments=8)
    detail.handwheel(bm, (-2.05, -0.38, 0.95), (0, -1, 0), 0.14, 1)
    root = finalize_single(bm, "m06_machine", [mat("m06_steel", STEEL), mat("m06_panel", STEEL_DARK), mat("m06_pump", PUMP_GREEN)])

    for name, teeth, _, _ in GEARS:
        cx, cz = centers[name]
        g = bmesh.new()
        gear(g, teeth, cx, cz, 0, 1)
        finalize_child(g, f"m06_gear_{name}", [mat("m06_brass", BRASS), mat("m06_hub", STEEL_DARK)], root, pivot=(cx, 0.0, cz))
    print("[validate] gear centers (x, z): " + ", ".join(f"{n}=({c[0]:.3f}, {c[1]:.3f})" for n, c in centers.items()))
    return root


run_generator("m06_machine", build, expected_dims=None, sane_dims=(3.5, 5.0), max_tris=5000,
              export_names=["m06_machine", "m06_gear_A", "m06_gear_B", "m06_gear_C"])

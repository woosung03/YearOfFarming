"""12월 여명 - 새로 낸 작은 밭 한 뙈기 (배치 3: 눈 녹는 작은 밭).

Used by: works/m12.js (design-works m12.md §배치 3 재기획). The runtime snow cover (Reaction-Diffusion
       melt texture) lies on top of the soil; where it melts this bare soil and the sprouts show.
Shape: raised bed following the 12월 sector - inner arc r 46, outer arc r 82 (around the yard
       center), radial sides 3 m inside the sector edges (parallel to them). Low plank frame
       (continuous swept boards, snow on top), bare soil bed with ridges along the arcs (no snow -
       the snow is the runtime cover), corner / arc posts with snow caps, snow drifts against the boards.
Origin: the YARD CENTER on the ground (z 0) - arcs are centered on the origin, the bed lies
       toward Blender +Y (= Three.js -Z, away from the yard). Runtime puts the glb at work-local
       (0, 0, 87.5) with no rotation. Front (yard side) = Blender -Y -> Three.js +Z.
Numbers shared with src/config.js w12.plot: r0 46, r1 82, edge 3, soil 0.46 (crest).
Bounding box ~ x -30..30, y 41..82.5, z -0.1..0.9.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m12_plot
"""
import math
import random

import bmesh

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import FENCE_POST, SNOW, mat

FRAME_WOOD = "#9C7A52"     # local colors (palette.py locked for this worktree)
BED_SOIL = "#5E4836"       # dark damp soil (reads against the melting snow)

HALF = math.radians(22.5)  # sector half angle
R0, R1 = 46.0, 82.0        # inner / outer arc (outer face of the boards)
EDGE = 3.0                 # sides: perpendicular distance from the sector edge rays
T = 0.22                   # board thickness
H = 0.55                   # arc board top
H_SIDE = H - 0.03          # side boards a bit lower (no coplanar tops at the corners)
Z0, Z1 = 0.24, 0.46        # soil trough / ridge crest
PERIOD = 3.0               # ridge spacing along the radius
NA = 24                    # angular segments (soil, arc boards)


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def side_phi(r, d):
    """angle where a line at perpendicular distance d from the sector edge ray crosses radius r"""
    return HALF - math.asin(min(1.0, d / r))


def pt(r, phi, z):
    return (r * math.sin(phi), r * math.cos(phi), z)


def arc_band(bm, ra, rb, za, zb, d, idx, faces=("top", "in", "out")):
    """Swept band along the arcs between radius ra..rb and height za..zb, angles limited by
    the side lines at distance d (evaluated at the band's outer radius). No end caps
    (the ends sit inside the side boards / posts)."""
    lim = side_phi(max(ra, rb), d)
    rows = []
    for k in range(NA + 1):
        a = -lim + 2 * lim * k / NA
        rows.append([bm.verts.new(pt(ra, a, za)), bm.verts.new(pt(ra, a, zb)),
                     bm.verts.new(pt(rb, a, zb)), bm.verts.new(pt(rb, a, za))])
    for p, q in zip(rows, rows[1:]):
        if "top" in faces:
            bm.faces.new((p[1], q[1], q[2], p[2]))
        if "in" in faces:
            bm.faces.new((p[0], q[0], q[1], p[1]))
        if "out" in faces:
            bm.faces.new((p[3], p[2], q[2], q[3]))
    return _i([v for r in rows for v in r], idx)


def side_band(bm, s, d0, d1, z0, z1, idx):
    """Straight board along one side (s = -1 left / +1 right): between perpendicular distances
    d0..d1 from the sector edge ray, from radius R0 to R1, height z0..z1 (5 faces, no bottom)."""
    def p(r, d, z):
        a = s * side_phi(r, d)
        return bm.verts.new(pt(r, a, z))
    c = [p(R0, d0, z0), p(R1, d0, z0), p(R1, d1, z0), p(R0, d1, z0),
         p(R0, d0, z1), p(R1, d0, z1), p(R1, d1, z1), p(R0, d1, z1)]
    for f in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        bm.faces.new([c[i] for i in f])
    return _i(c, idx)


def soil(bm):
    """Bed surface: bare soil ridges along the arcs, corrugated profile along the radius."""
    rs, re = R0 + T, R1 - T
    n = max(1, round((re - rs) / PERIOD))
    per = (re - rs) / n
    prof = []          # (r, z, crest face follows - unused since 배치 3)
    for k in range(n):
        base = rs + k * per
        prof += [(base, Z0, False), (base + 0.3 * per, Z1, True), (base + 0.7 * per, Z1, False)]
    prof.append((re, Z0, False))
    rows = []
    for r, z, _ in prof:
        lim = side_phi(r, EDGE + T)
        rows.append([bm.verts.new(pt(r, -lim + 2 * lim * k / NA, z)) for k in range(NA + 1)])
    for j in range(len(rows) - 1):
        for k in range(NA):
            f = bm.faces.new((rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j + 1][k]))
            f.material_index = 1


def post(bm, r, phi, h=0.85):
    x, y, _ = pt(r, phi, 0.0)
    _i(geo.add_box(bm, (0.3, 0.3, h), (x, y, h / 2)), 2)
    cap = _i(geo.add_uv_sphere(bm, 0.22, (x, y, h + 0.02), u_segments=8, v_segments=5), 3)
    for v in cap:
        v.co.z = h + 0.02 + (v.co.z - h - 0.02) * 0.5


def build():
    bm = bmesh.new()
    rnd = random.Random(12)
    soil(bm)
    # 0 frame: inner / outer arc boards + two side boards
    arc_band(bm, R0, R0 + T, 0.0, H, EDGE, 0)
    arc_band(bm, R1 - T, R1, 0.0, H, EDGE, 0)
    for s in (-1.0, 1.0):
        side_band(bm, s, EDGE, EDGE + T, 0.0, H_SIDE, 0)
    # 3 snow strips on the board tops (top face above the board, the rest inside it)
    arc_band(bm, R0 + 0.04, R0 + T - 0.04, H - 0.03, H + 0.05, EDGE + 0.3, 3)
    arc_band(bm, R1 - T + 0.04, R1 - 0.04, H - 0.03, H + 0.05, EDGE + 0.3, 3)
    for s in (-1.0, 1.0):
        side_band(bm, s, EDGE + 0.04, EDGE + T - 0.04, H_SIDE - 0.03, H_SIDE + 0.05, 3)
    # 2 posts: four corners + along the outer arc, snow caps
    for s in (-1.0, 1.0):
        post(bm, R0 + T / 2, s * side_phi(R0 + T / 2, EDGE + T / 2))
        post(bm, R1 - T / 2, s * side_phi(R1 - T / 2, EDGE + T / 2))
    lim = side_phi(R1, EDGE)
    for k in (-2, -1, 1, 2):
        post(bm, R1 - T / 2, lim * k / 3.0, h=0.78)
    # 3 snow drifts against the outside of the boards (lower half under the ground)
    for k in range(16):
        side = k % 3
        if side == 0:      # outer arc
            r, a = R1 + 0.35, rnd.uniform(-0.9, 0.9) * lim
        elif side == 1:    # inner arc
            r, a = R0 - 0.35, rnd.uniform(-0.8, 0.8) * side_phi(R0, EDGE)
        else:              # sides
            r = rnd.uniform(R0 + 4, R1 - 4)
            a = (1 if k % 2 else -1) * side_phi(r, EDGE - 0.4)
        rad = rnd.uniform(0.45, 0.8)
        dr = _i(geo.add_uv_sphere(bm, rad, pt(r, a, 0.0), u_segments=8, v_segments=5), 3)
        for v in dr:
            v.co.z = v.co.z * 0.5 - 0.06
    return finalize_single(bm, "m12_plot", [
        mat("m12_frame", FRAME_WOOD),
        mat("m12_soil", BED_SOIL),
        mat("m12_stake", FENCE_POST),
        mat("m12_snow", SNOW),
    ])


run_generator("m12_plot", build, expected_dims=None, sane_dims=(30.0, 70.0), max_tris=5000)

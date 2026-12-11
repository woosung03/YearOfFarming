"""Barn (= the project) at the yard center, with every monthly state part as a
named child the runtime switches on/off (design-barn §2, src/barn.js).

Used by: src/barn.js (models/barn.glb). One glb, not 8 state glbs.
Origin = barn floor center on the ground (z 0). Front gable (doors) = Blender +Y
-> Three.js -Z = 12 o'clock = March sector. Doors on BOTH gable ends, because the
SELECT camera always looks at the barn from the side opposite the chosen field.

Parts (Blender object names = runtime names):
  barn_body                 walls (mat barn_red - runtime tints it for the 9월 fade),
                            white trim, gambrel roof, stovepipe
  barn_door_L / _R          front double door leaves, origin = hinge (L hinge at -X)
  barn_door_BL / _BR        back double door leaves (same, mirrored to -Y)
  barn_window_0..7          glass panes (own material each -> runtime emissive)
                            0-2 = +X wall, 3-5 = -X wall, 6 = front gable, 7 = back gable
  barn_glow                 panels just inside both door openings (3월 "warm light inside")
  barn_crates               crate stacks beside both doors (5월~)
  barn_lock                 bar + padlock across both door pairs (10월~)
  barn_leaves               fallen leaves on the roof (10월)
  barn_planks_loose         missing-board holes + loose planks on the +X side (11월~)
  barn_blueprint            easel with a blueprint, front-right of the barn (11월)
  barn_new                  small new barn at the same spot (12월), origin = its ground center
  barn_smoke (empty)        stovepipe top - smoke particle emitter (6월)
  barn_newlight (empty)     in front of the new barn - runtime warm light (12월)

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item barn
"""
import math
import random

import bmesh
from mathutils import Matrix, Vector

from common import geo, materials
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import (BARN_RED, BARN_ROOF, BARN_TRIM, BLUEPRINT, CRATE_PINE, DOOR_WOOD,
                            GROUND_09, GROUND_10, LOCK_IRON, SKY_09_DUSK_A, WINDOW_DARK, mat)

W, D, WALL_H, T = 9.0, 12.0, 6.0, 0.3     # body: width (x), depth (y), wall height, wall thickness
BASE_H = 0.3                              # foundation top = floor
DOOR_HW, DOOR_TOP = 2.0, 4.8              # door opening half width, top
DOOR_T = 0.12                             # leaf thickness (outside the wall plane)
ROOF_OUT = [(-5.0, 5.7), (5.0, 5.7), (3.6, 8.6), (0.0, 9.9), (-3.6, 8.6)]     # (x, z) gambrel
GABLE_IN = [(-4.55, 5.9), (4.55, 5.9), (3.3, 8.35), (0.0, 9.5), (-3.3, 8.35)]
ROOF_Y = 6.4                              # roof ends (overhang past the 6.0 wall)
CAP_T = 0.1                               # red gable cap in front of the roof end
PIPE = (2.4, -3.0)                        # stovepipe x, y
PIPE_TOP = 11.0
NEW_AT = (7.5, 8.5)                       # new barn / blueprint spot (Three.js x 7.5, z -8.5)
NEW_YAW = math.radians(45.0)
BLUEPRINT_SCALE = 1.6              # new barn front (-Y) turned toward Three.js (+x, +z)

M_RED, M_TRIM, M_ROOF, M_IRON = 0, 1, 2, 3
BODY_MATS = [mat("barn_red", BARN_RED), mat("barn_trim", BARN_TRIM),
             mat("barn_roof", BARN_ROOF), mat("barn_pipe", LOCK_IRON)]


def box(bm, size, loc, idx, euler=None):
    v = geo.add_box(bm, size, loc) if euler is None else geo.add_box_rotated(bm, size, loc, euler)
    materials.set_material_index(v, idx)
    return v


def transform(verts, yaw=0.0, offset=(0.0, 0.0, 0.0)):
    m = Matrix.Translation(Vector(offset)) @ Matrix.Rotation(yaw, 4, 'Z')
    for v in verts:
        v.co = m @ v.co


# --- body ------------------------------------------------------------------------
def gable_end(bm, sy):
    """Wall segments around the door opening on the y = sy*6 end + door trim + cap."""
    yc = sy * (D / 2 - T / 2)
    seg_w = (W / 2 - T) - DOOR_HW
    for sx in (-1, 1):
        box(bm, (seg_w, T, WALL_H), (sx * (DOOR_HW + seg_w / 2), yc, WALL_H / 2), M_RED)
    box(bm, (2 * DOOR_HW, T, WALL_H - DOOR_TOP), (0, yc, (WALL_H + DOOR_TOP) / 2), M_RED)
    # door frame trim (white), just outside the wall plane
    yt = sy * (D / 2 + 0.04)
    for sx in (-1, 1):
        box(bm, (0.25, 0.08, DOOR_TOP - BASE_H), (sx * (DOOR_HW + 0.125), yt, (DOOR_TOP + BASE_H) / 2), M_TRIM)
    box(bm, (2 * DOOR_HW + 0.5, 0.08, 0.25), (0, yt, DOOR_TOP + 0.125), M_TRIM)
    # red gambrel cap in front of the roof end (the roof end shows as a dark border)
    a, b = sy * ROOF_Y, sy * (ROOF_Y + CAP_T)
    v = geo.add_prism(bm, GABLE_IN, 'y', min(a, b), max(a, b))
    materials.set_material_index(v, M_RED)


def window_frame(bm, center, axis, sign, size):
    """White frame + cross mullion around a pane. axis 'x': pane on an x wall, 'y': on a y wall."""
    cx, cy, cz = center
    hw, hh = size[0] / 2, size[1] / 2

    def put(u_size, z_size, du, dz, out0, out1):
        o = (out0 + out1) / 2
        t = out1 - out0
        if axis == 'x':
            box(bm, (t, u_size, z_size), (cx + sign * o, cy + du, cz + dz), M_TRIM)
        else:
            box(bm, (u_size, t, z_size), (cx + du, cy + sign * o, cz + dz), M_TRIM)

    fw = 0.15
    put(2 * hw + 2 * fw, fw, 0, hh + fw / 2, 0.0, 0.10)
    put(2 * hw + 2 * fw, fw, 0, -hh - fw / 2, 0.0, 0.10)
    for s in (-1, 1):
        put(fw, 2 * hh, s * (hw + fw / 2), 0, 0.0, 0.10)
    put(0.08, 2 * hh, 0, 0, 0.06, 0.10)       # vertical mullion
    put(2 * hw, 0.08, 0, 0, 0.06, 0.09)       # horizontal mullion (less proud: no shared face)


SIDE_WINDOWS = [(sx, y) for sx in (1, -1) for y in (-3.6, 0.0, 3.6)]   # index 0-5
WIN_Z, WIN_SIZE = 3.4, (1.3, 1.4)
GABLE_WIN_Z, GABLE_WIN_SIZE = 7.4, (1.1, 1.1)


def build_body_bm():
    bm = bmesh.new()
    box(bm, (W + 0.3, D + 0.3, BASE_H), (0, 0, BASE_H / 2), M_ROOF)          # foundation
    for sx in (-1, 1):
        box(bm, (T, D, WALL_H), (sx * (W / 2 - T / 2), 0, WALL_H / 2), M_RED)
    for sy in (-1, 1):
        gable_end(bm, sy)
    for sx in (-1, 1):                                                         # corner boards
        for sy in (-1, 1):
            box(bm, (0.3, 0.3, WALL_H - BASE_H), (sx * (W / 2 + 0.05), sy * (D / 2 - 0.05), (WALL_H + BASE_H) / 2), M_TRIM)
    v = geo.add_prism(bm, ROOF_OUT, 'y', -ROOF_Y, ROOF_Y)                      # roof
    materials.set_material_index(v, M_ROOF)
    for sx in (-1, 1):                                                         # eave trim
        box(bm, (0.12, 2 * ROOF_Y, 0.2), (sx * 5.0, 0, 5.75), M_TRIM)
    for sx, y in SIDE_WINDOWS:
        window_frame(bm, (sx * W / 2, y, WIN_Z), 'x', sx, WIN_SIZE)
    for sy in (1, -1):
        window_frame(bm, (0, sy * (ROOF_Y + CAP_T), GABLE_WIN_Z), 'y', sy, GABLE_WIN_SIZE)
    # stovepipe + hat
    px, py = PIPE
    materials.set_material_index(geo.add_cylinder(bm, 0.35, 0.35, PIPE_TOP - 8.4, (px, py, (PIPE_TOP + 8.4) / 2), segments=10), M_IRON)
    materials.set_material_index(geo.add_cylinder(bm, 0.6, 0.12, 0.35, (px, py, PIPE_TOP + 0.3), segments=10), M_IRON)
    return bm


# --- children --------------------------------------------------------------------
def build_door(root, name, sx, sy):
    """Canonical leaf = front, hinge at x = -2 (sx = 1, sy = 1), then mirrored."""
    bm = bmesh.new()
    y0 = D / 2
    yo = y0 + DOOR_T
    box(bm, (DOOR_HW - 0.03, DOOR_T, DOOR_TOP - BASE_H - 0.04), (-DOOR_HW / 2 - 0.005, y0 + DOOR_T / 2, (DOOR_TOP + BASE_H) / 2), 0)
    x0, x1 = -DOOR_HW + 0.02, -0.03
    z0, z1 = BASE_H + 0.04, DOOR_TOP - 0.04
    fw = 0.18
    box(bm, (x1 - x0, 0.06, fw), ((x0 + x1) / 2, yo + 0.03, z1 - fw / 2), 1)
    box(bm, (x1 - x0, 0.06, fw), ((x0 + x1) / 2, yo + 0.03, z0 + fw / 2), 1)
    for x in (x0 + fw / 2, x1 - fw / 2):
        box(bm, (fw, 0.06, z1 - z0 - 2 * fw), (x, yo + 0.03, (z0 + z1) / 2), 1)
    ix0, ix1, iz0, iz1 = x0 + fw, x1 - fw, z0 + fw, z1 - fw
    ang = math.atan2(iz1 - iz0, ix1 - ix0)
    length = math.hypot(ix1 - ix0, iz1 - iz0) - 0.15
    for a in (ang, -ang):
        box(bm, (length, 0.04, fw), ((ix0 + ix1) / 2, yo + 0.02, (iz0 + iz1) / 2), 1, euler=(0, -a, 0))
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
    return finalize_child(bm, name, [mat("barn_red", BARN_RED), mat("barn_trim", BARN_TRIM)],
                          root, pivot=(-DOOR_HW * sx, yo * sy, 0.0))


def build_windows(root):
    out = []
    centers = [((sx * (W / 2 + 0.03), y, WIN_Z), (0.06, WIN_SIZE[0], WIN_SIZE[1])) for sx, y in SIDE_WINDOWS]
    for sy in (1, -1):
        centers.append(((0, sy * (ROOF_Y + CAP_T + 0.03), GABLE_WIN_Z), (GABLE_WIN_SIZE[0], 0.06, GABLE_WIN_SIZE[1])))
    for n, (c, size) in enumerate(centers):
        bm = bmesh.new()
        box(bm, size, c, 0)
        out.append(finalize_child(bm, f"barn_window_{n}", [mat(f"barn_window_{n}", WINDOW_DARK)], root, pivot=c))
    return out


def build_glow(root):
    bm = bmesh.new()
    for sy in (1, -1):
        box(bm, (2 * DOOR_HW, 0.1, DOOR_TOP - BASE_H), (0, sy * (D / 2 - 0.9), (DOOR_TOP + BASE_H) / 2), 0)
    return finalize_child(bm, "barn_glow", [mat("barn_glow", WINDOW_DARK)], root)


def crate(bm, x, y, z, s, yaw):
    v = geo.add_box(bm, (s, s, s), (0, 0, s / 2))
    materials.set_material_index(v, 0)
    slats = []
    for dz in (0.28, 0.72):                                                  # darker slats on 4 sides
        slats += geo.add_box(bm, (s + 0.04, s + 0.04, 0.08), (0, 0, s * dz))
    materials.set_material_index(slats, 1)
    transform(v + slats, yaw, (x, y, z))


def build_crates(root):
    bm = bmesh.new()
    for sy in (1, -1):
        y = sy * 7.6
        crate(bm, 3.3, y, 0, 1.0, 0.1)
        crate(bm, 3.4, y + sy * 1.15, 0, 0.9, -0.15)
        crate(bm, 3.3, y, 1.0, 0.85, 0.35)
        crate(bm, -3.5, y + sy * 0.4, 0, 0.95, 0.25)
    return finalize_child(bm, "barn_crates", [mat("crate_pine", CRATE_PINE), mat("crate_slat", DOOR_WOOD)], root)


LOCK_Z = 2.6


def build_lock(root):
    bm = bmesh.new()
    yo = D / 2 + DOOR_T
    for sy in (1, -1):
        box(bm, (2 * DOOR_HW + 0.6, 0.14, 0.28), (0, sy * (yo + 0.13), LOCK_Z), 1)       # bar
        for sx in (-1, 1):
            box(bm, (0.16, 0.24, 0.42), (sx * (DOOR_HW + 0.12), sy * (yo + 0.1), LOCK_Z), 0)   # brackets
        box(bm, (0.42, 0.16, 0.38), (0, sy * (yo + 0.3), LOCK_Z - 0.32), 0)               # padlock body
        for sx in (-1, 1):
            box(bm, (0.07, 0.07, 0.3), (sx * 0.14, sy * (yo + 0.3), LOCK_Z - 0.02), 0)    # shackle
        box(bm, (0.35, 0.07, 0.07), (0, sy * (yo + 0.3), LOCK_Z + 0.15), 0)
    return finalize_child(bm, "barn_lock", [mat("lock_iron", LOCK_IRON), mat("lock_bar", DOOR_WOOD)],
                          root, pivot=(0, 0, LOCK_Z))


def roof_z(x):
    ax = abs(x)
    if ax <= 3.6:
        return 9.9 - (1.3 / 3.6) * ax, math.atan2(1.3, 3.6)
    return 5.7 + (5.0 - ax) * (2.9 / 1.4), math.atan2(2.9, 1.4)


def build_leaves(root):
    rng = random.Random(10)
    bm = bmesh.new()
    for _ in range(46):
        x = rng.uniform(-4.6, 4.6)
        y = rng.uniform(-6.0, 6.0)
        z, slope = roof_z(x)
        s = rng.uniform(0.25, 0.45)
        tilt = slope if x > 0 else -slope
        v = geo.add_box_rotated(bm, (s, s * 0.7, 0.03), (0, 0, 0), (0, 0, rng.uniform(0, math.pi)))
        materials.set_material_index(v, rng.randrange(3))
        rot = Matrix.Rotation(tilt, 4, 'Y')
        n = rot @ Vector((0, 0, 1))
        for vv in v:
            vv.co = rot @ vv.co + Vector((x, y, z)) + n * 0.04
    return finalize_child(bm, "barn_leaves", [mat("leaf_brown", GROUND_10), mat("leaf_gold", GROUND_09),
                                              mat("leaf_orange", SKY_09_DUSK_A)], root)


def build_planks(root):
    bm = bmesh.new()
    for y, z0, z1 in ((1.7, 0.6, 2.8), (2.25, 0.4, 2.0), (-1.9, 3.0, 5.2), (-2.45, 3.4, 5.0)):  # holes, +X wall
        box(bm, (0.04, 0.45, z1 - z0), (W / 2 + 0.02, y, (z0 + z1) / 2), 1)
    box(bm, (0.45, 0.04, 2.4), (3.1, D / 2 + 0.02, 2.2), 1)                                      # hole, front gable
    rng = random.Random(11)
    for i in range(4):                                                                           # planks on the ground
        box(bm, (0.42, 2.6, 0.08), (5.6 + i * 0.25, 0.8 + rng.uniform(-0.6, 0.6), 0.04 + i * 0.08), 0,
            euler=(0, 0, rng.uniform(-0.35, 0.35)))
    for y in (2.9, 3.0 + 0.5):                                                                   # leaning on the wall
        box(bm, (0.08, 0.42, 2.6), (5.0, y, 1.27), 0, euler=(0, math.radians(-15), 0))
    return finalize_child(bm, "barn_planks_loose", [mat("barn_red", BARN_RED), mat("barn_hole", WINDOW_DARK)], root)


def build_blueprint(root):
    bm = bmesh.new()
    verts = []
    for sy in (-1, 1):                                                       # easel legs
        v = geo.add_box_rotated(bm, (0.08, 0.08, 2.3), (0.12, sy * 0.55, 1.1), (0, math.radians(-8), 0))
        materials.set_material_index(v, 0)
        verts += v
    v = geo.add_box_rotated(bm, (0.08, 0.08, 2.1), (-0.35, 0, 1.0), (0, math.radians(14), 0))
    materials.set_material_index(v, 0)
    verts += v
    tilt = Matrix.Rotation(math.radians(-10), 4, 'Y')
    board = geo.add_box(bm, (0.05, 1.6, 1.1), (0, 0, 0))
    materials.set_material_index(board, 1)
    lines = []
    for size, loc in (((0.02, 1.0, 0.04), (0, 0, -0.3)), ((0.02, 0.04, 0.45), (0, -0.48, -0.08)),
                      ((0.02, 0.04, 0.45), (0, 0.48, -0.08)), ((0.02, 0.62, 0.04), (0, -0.25, 0.27)),
                      ((0.02, 0.62, 0.04), (0, 0.25, 0.27)), ((0.02, 0.3, 0.04), (0, 0, -0.08))):
        lines += geo.add_box(bm, size, (0.035 + loc[0], loc[1], loc[2]))
    materials.set_material_index(lines, 2)
    for vv in board + lines:
        vv.co = tilt @ vv.co + Vector((0.16, 0, 1.55))
    for vv in bm.verts:                                                      # big enough to read from SELECT
        vv.co *= BLUEPRINT_SCALE
    # board faces +X; turn it toward Blender (0.8, -0.6) = Three.js (+x, +z) (SELECT 11월 camera side)
    transform(bm.verts[:], math.atan2(-0.6, 0.8), (NEW_AT[0] - 0.4, NEW_AT[1] - 0.6, 0))
    return finalize_child(bm, "barn_blueprint", [mat("easel_wood", DOOR_WOOD), mat("blueprint", BLUEPRINT),
                                                 mat("blueprint_ink", BARN_TRIM)], root,
                          pivot=(NEW_AT[0] - 0.4, NEW_AT[1] - 0.6, 0))


def build_new_barn(root):
    bm = bmesh.new()
    w, d, h = 3.4, 4.0, 2.6
    box(bm, (w, d, h), (0, 0, h / 2), 0)
    v = geo.add_prism(bm, [(-2.0, 2.45), (2.0, 2.45), (0.0, 4.3)], 'y', -2.25, 2.25)
    materials.set_material_index(v, 2)
    for sy in (-1, 1):
        a, b = sy * 2.25, sy * 2.32
        v = geo.add_prism(bm, [(-1.7, 2.6), (1.7, 2.6), (0.0, 4.0)], 'y', min(a, b), max(a, b))
        materials.set_material_index(v, 0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(bm, (0.16, 0.16, h), (sx * (w / 2 + 0.02), sy * (d / 2 + 0.02), h / 2), 1)
    box(bm, (1.4, 0.08, 2.0), (0, -d / 2 - 0.04, 1.0), 3)                                 # door
    ang = math.atan2(1.7, 1.1)
    for a in (ang, -ang):
        box(bm, (1.9, 0.04, 0.12), (0, -d / 2 - 0.1, 1.0), 1, euler=(0, -a, 0))
    box(bm, (0.8, 0.05, 0.6), (0, -2.32 - 0.025, 3.15), 4)                                # gable window (glows)
    transform(bm.verts[:], NEW_YAW, (NEW_AT[0], NEW_AT[1], 0))
    return finalize_child(bm, "barn_new", [mat("barn_new_red", BARN_RED), mat("barn_new_trim", BARN_TRIM),
                                           mat("barn_new_roof", BARN_ROOF), mat("barn_new_door", DOOR_WOOD),
                                           mat("barn_new_glow", WINDOW_DARK)], root,
                          pivot=(NEW_AT[0], NEW_AT[1], 0))


CHILDREN = []


def build_barn():
    root = finalize_single(build_body_bm(), "barn_body", BODY_MATS)
    kids = [build_door(root, "barn_door_L", 1, 1), build_door(root, "barn_door_R", -1, 1),
            build_door(root, "barn_door_BL", 1, -1), build_door(root, "barn_door_BR", -1, -1)]
    kids += build_windows(root)
    kids += [build_glow(root), build_crates(root), build_lock(root), build_leaves(root),
             build_planks(root), build_blueprint(root), build_new_barn(root)]
    CHILDREN[:] = [k.name for k in kids]
    total = sum(max(len(p.vertices) - 2, 0) for o in [root] + kids for p in o.data.polygons)
    print(f"[validate] barn total: {total} tris (budget 8000) in {1 + len(kids)} meshes")
    if total > 8000:
        raise ValueError(f"barn total {total} tris > 8000")
    return root


def _export_names():
    return ["barn_body"] + CHILDREN


_nb = Vector((0.0, -2.9, 0.0))
_nb.rotate(Matrix.Rotation(NEW_YAW, 3, 'Z'))
NEWLIGHT = (NEW_AT[0] + _nb.x, NEW_AT[1] + _nb.y, 3.0)


class _Names(list):
    """export_names is read after build_fn ran - fill it lazily."""
    def __iter__(self):
        return iter(_export_names())

    def __len__(self):
        return len(_export_names())


# Runtime lookups (src/barn.js, src/config.js barnModel.parts, stages/m12.js BA.hide + barn_window_n
# + material names barn_red / barn_roof; 9-12월 merges the 12월 barn by material name) - batch 7 c5.
STATE_PARTS = ["barn_crates", "barn_lock", "barn_leaves", "barn_planks_loose", "barn_blueprint", "barn_new"]
DOORS = ["barn_door_L", "barn_door_R", "barn_door_BL", "barn_door_BR"]
REQUIRED = (["barn_body"] + DOORS + [f"barn_window_{n}" for n in range(8)] + ["barn_glow"] + STATE_PARTS
            + ["barn_smoke", "barn_newlight"])

run_generator("barn", build_barn, expected_dims=None, sane_dims=(9.0, 13.5), max_tris=3000,
              export_names=_Names(),
              empties=[("barn_smoke", (PIPE[0], PIPE[1], PIPE_TOP + 0.6)), ("barn_newlight", NEWLIGHT)],
              # AO: state parts and the (swinging) door leaves never darken the body - only shown sometimes
              ao=True, ao_opts={"optional": STATE_PARTS + DOORS, "tint": 0.03, "tint_scale": 0.8},
              required_nodes=REQUIRED, max_materials=29, max_total_tris=8000,
              required_materials=["barn_red", "barn_trim", "barn_roof", "barn_new_glow"]
              + [f"barn_window_{n}" for n in range(8)])

"""12월 여명 - 작은 새 밭의 작물 4종(성장 Shape Key) + 씨앗(3월 씨앗과 같은 형태).

Used by: works/m12.js (design-works m12.md).
Objects (found by name at runtime; each child's origin = its own base on the ground):
  m12_seed     root object - glowing teardrop seed (same form family as the March seed,
               wt-d m03_* - compare at integration). Origin = seed bottom.
  m12_cabbage  child, shape key 'grow' (Basis = seedling, grow = mature head of leaves)
  m12_carrot   child, shape key 'grow' (orange shoulder + feathery top)
  m12_barley   child, shape key 'grow' (winter barley tuft)
  m12_radish   child, shape key 'grow' (white shoulder + broad leaves)
Children sit side by side along +X in the file (pivots 0.8 m apart) only so their faces never
share a plane; the runtime moves each one to its spot.
Front = Blender -Y -> Three.js +Z.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m12_crops
"""
import math

import bmesh

from common import geo, materials
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import SEED, mat

LEAF_DEEP = "#5F9A45"      # local colors (palette.py locked for this worktree)
LEAF_PALE = "#B8D08A"
BARLEY = "#8DB85A"
CARROT = "#E07B30"
RADISH = "#EDEBDF"

SEEDLING = (0.16, 0.16, 0.14)   # Basis = mature scaled by this (x, y, z) about the base


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def blade(bm, base, yaw, pitch, length, width, idx, segs=3, droop=0.25):
    """Leaf/blade as a chain of thin 4-sided frustums leaning out by `pitch`, bending down by `droop`."""
    p = base
    a = pitch
    for k in range(segs):
        d = length / segs
        q = (p[0] + math.cos(yaw) * math.sin(a) * d,
             p[1] + math.sin(yaw) * math.sin(a) * d,
             p[2] + math.cos(a) * d)
        w = width * (1.0 - 0.3 * k)
        _i(geo.add_cylinder_between(bm, w, w * 0.7, p, q, segments=4), idx)
        p = q
        a += droop


def leaf_pad(bm, center, yaw, tilt, size, idx):
    """Broad leaf = flattened uv sphere tilted outward around `center`."""
    v = _i(geo.add_uv_sphere(bm, 1.0, (0.0, 0.0, 0.0), u_segments=8, v_segments=5), idx)
    ca, sa = math.cos(yaw), math.sin(yaw)
    ct, st = math.cos(tilt), math.sin(tilt)
    for p in v:
        x, y, z = p.co.x * size[0], p.co.y * size[1], p.co.z * size[2]
        # tilt about the leaf's own Y, then yaw about Z
        x, z = x * ct + z * st, -x * st + z * ct
        x, y = x * ca - y * sa, x * sa + y * ca
        p.co.x, p.co.y, p.co.z = center[0] + x, center[1] + y, center[2] + z


def cabbage(bm, ox):
    _i(geo.add_uv_sphere(bm, 0.13, (ox, 0.0, 0.14), u_segments=10, v_segments=7), 1)
    for k in range(7):
        yaw = 2 * math.pi * k / 7
        r = 0.15
        leaf_pad(bm, (ox + math.cos(yaw) * r, math.sin(yaw) * r, 0.12), yaw, 1.0, (0.16, 0.12, 0.025), 0)


def carrot(bm, ox):
    _i(geo.add_cylinder(bm, 0.045, 0.035, 0.08, (ox, 0.0, 0.03), segments=8), 2)
    for k in range(6):
        yaw = 2 * math.pi * k / 6 + 0.3
        blade(bm, (ox, 0.0, 0.06), yaw, 0.35 + 0.08 * (k % 2), 0.34, 0.018, 0, segs=3, droop=0.18)


def barley(bm, ox):
    for k in range(9):
        yaw = 2 * math.pi * k / 9
        blade(bm, (ox + math.cos(yaw) * 0.02, math.sin(yaw) * 0.02, 0.0), yaw, 0.12 + 0.05 * (k % 3),
              0.5 - 0.04 * (k % 3), 0.011, 3, segs=3, droop=0.14)


def radish(bm, ox):
    _i(geo.add_cylinder(bm, 0.055, 0.05, 0.1, (ox, 0.0, 0.04), segments=8), 4)
    for k in range(5):
        yaw = 2 * math.pi * k / 5
        leaf_pad(bm, (ox + math.cos(yaw) * 0.1, math.sin(yaw) * 0.1, 0.22), yaw, 0.55, (0.13, 0.06, 0.02), 0)
        _i(geo.add_cylinder_between(bm, 0.008, 0.006, (ox, 0.0, 0.08),
                                    (ox + math.cos(yaw) * 0.06, math.sin(yaw) * 0.06, 0.2), segments=4), 0)


CROP_MATS = [
    mat("m12_leaf", LEAF_DEEP),
    mat("m12_heart", LEAF_PALE),
    mat("m12_carrot", CARROT),
    mat("m12_barley", BARLEY),
    mat("m12_radish", RADISH),
]


def add_growth_key(obj):
    """Basis = seedling (mature scaled about the base), key 'grow' = mature shape."""
    mature = [v.co.copy() for v in obj.data.vertices]
    sx, sy, sz = SEEDLING
    for v in obj.data.vertices:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    obj.shape_key_add(name="Basis", from_mix=False)
    key = obj.shape_key_add(name="grow", from_mix=False)
    for d, co in zip(key.data, mature):
        d.co = co
    key.value = 0.0


def seed(bm):
    v = _i(geo.add_uv_sphere(bm, 1.0, (0.0, 0.0, 0.0), u_segments=10, v_segments=7), 0)
    for p in v:
        z = p.co.z
        pinch = 1.0 - 0.45 * max(0.0, z)            # teardrop: narrower toward the top
        p.co.x *= 0.045 * pinch
        p.co.y *= 0.04 * pinch
        p.co.z = (z + 1.0) * 0.045                   # bottom at z 0, height 0.09


def build():
    bm = bmesh.new()
    seed(bm)
    root = finalize_single(bm, "m12_seed", [mat("m12_seed", SEED)])
    for k, (name, fn) in enumerate((("m12_cabbage", cabbage), ("m12_carrot", carrot),
                                    ("m12_barley", barley), ("m12_radish", radish))):
        ox = 0.8 * (k + 1)
        cbm = bmesh.new()
        fn(cbm, ox)
        child = finalize_child(cbm, name, CROP_MATS, root, pivot=(ox, 0.0, 0.0))
        add_growth_key(child)
    return root


run_generator("m12_crops", build, expected_dims=None, sane_dims=(0.05, 0.2), max_tris=400,
              export_names=["m12_seed", "m12_cabbage", "m12_carrot", "m12_barley", "m12_radish"])

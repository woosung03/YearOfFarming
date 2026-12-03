"""4월 공허함 - 속이 빈 화분 + 깨진 껍데기.

Used by: works/m04.js (design-works m04.md). Clicking it moves the camera to look inside (ctx.view).
Shape: terracotta pot (lathe, hollow - outer wall, rim, inner wall, inner floor) with a thin
       layer of dry soil and two halves of an empty, cracked seed husk lying on it - nothing grew.
       Three pot shards lie on the ground beside it.
Origin: pot bottom center (z 0). Front = -Y (Three.js +Z). Inside floor (soil) at z SOIL_Z.
Bounding box ~ x -0.33..0.55, y -0.45..0.33, z 0..0.56 (shards stick out front-right).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m04_pot
"""
import bmesh

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import mat

CLAY = "#B4684A"             # terracotta (local color, palette.py locked)
CLAY_DARK = "#8E4F38"        # shards' broken face side
SOIL_DRY = "#7A6550"
HUSK = "#CDBB98"             # pale empty husk

SEG = 16
POT = [(0.2, 0.0), (0.27, 0.42), (0.31, 0.44), (0.31, 0.56), (0.26, 0.56), (0.255, 0.48), (0.18, 0.07)]
SOIL_Z = 0.12
SOIL_R = 0.186


def husk_half(bm, center, axis, idx):
    """Small hollow cup (half a cracked husk), open side along axis."""
    prof = [(0.025, -0.03), (0.06, -0.015), (0.07, 0.01), (0.064, 0.016), (0.055, 0.006), (0.045, -0.012), (0.02, -0.022)]
    return detail.lathe(bm, prof, center, axis, idx, segments=10)


def build():
    bm = bmesh.new()
    detail.lathe(bm, POT, (0.0, 0.0, 0.0), (0.0, 0.0, 1.0), 0, segments=SEG)
    v = geo.add_cylinder(bm, SOIL_R, SOIL_R, 0.02, (0.0, 0.0, SOIL_Z - 0.01), segments=SEG)
    materials.set_material_index(v, 1)
    husk_half(bm, (0.075, -0.06, SOIL_Z + 0.035), (0.95, -0.15, 0.25), 2)    # lying on its side
    husk_half(bm, (-0.07, 0.07, SOIL_Z + 0.02), (0.15, 0.1, -0.98), 2)       # upside down (dome up)
    for size, loc, eul in (((0.15, 0.1, 0.025), (0.42, -0.2, 0.03), (0.25, 0.1, 0.6)),
                           ((0.11, 0.08, 0.022), (0.3, -0.36, 0.022), (-0.2, 0.15, -0.9)),
                           ((0.09, 0.07, 0.02), (0.5, 0.05, 0.02), (0.1, -0.2, 1.8))):
        v = geo.add_box_rotated(bm, size, loc, eul)
        materials.set_material_index(v, 3)
    obj = finalize_single(bm, "m04_pot", [mat("m04_clay", CLAY), mat("m04_soil", SOIL_DRY),
                                          mat("m04_husk", HUSK), mat("m04_shard", CLAY_DARK)])
    return obj


run_generator("m04_pot", build, expected_dims=None, sane_dims=(0.5, 1.0), max_tris=2000)

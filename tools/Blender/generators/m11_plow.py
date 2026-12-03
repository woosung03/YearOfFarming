"""11월 쇄신 - 쟁기 (갈아엎기).

Used by: works/m11.js (design-works m11.md). Slides along +X across the old crop rows.
Shape: hand plow - iron share (pointed wedge) + moldboard plate on the viewer side, wooden sole,
       standard post, long beam reaching forward with a hitch, handle rising backward with a cross grip.
Origin: ground under the sole/standard joint (z 0). Travel direction = +X (Blender +X = Three.js +X).
Front of the model for the viewer = Blender -Y (moldboard side) -> Three.js +Z.
Bounding box ~ x -1.15..1.35, y -0.27..0.2, z 0..1.08.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m11_plow
"""
import bmesh

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import DOOR_WOOD, STEEL, STEEL_DARK, mat

PLOW_WOOD = "#7A5A3A"   # local color (palette.py locked for this worktree)


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def build():
    bm = bmesh.new()
    # 0 wood ---------------------------------------------------------------
    detail.chamfer_box(bm, (0.9, 0.12, 0.08), (-0.2, 0.0, 0.045), 0, bevel=0.012)            # sole
    detail.chamfer_box(bm, (0.08, 0.08, 0.6), (0.08, 0.0, 0.36), 0, bevel=0.01)              # standard
    beam = [(-0.62, 0.0, 0.66), (0.35, 0.0, 0.64), (0.95, 0.0, 0.56), (1.3, 0.0, 0.44)]
    for a, b in zip(beam, beam[1:]):
        _i(geo.add_cylinder_between(bm, 0.045, 0.04, a, b, segments=8), 0)
    _i(geo.add_cylinder_between(bm, 0.035, 0.035, (-0.6, 0.0, 0.06), (-1.08, 0.0, 0.98), segments=8), 0)   # handle
    _i(geo.add_cylinder_between(bm, 0.025, 0.025, (-1.06, -0.2, 0.96), (-1.06, 0.2, 0.96), segments=6), 1)  # grip
    _i(geo.add_cylinder_between(bm, 0.022, 0.022, (-0.5, 0.0, 0.62), (-0.62, 0.0, 0.3), segments=6), 1)     # brace

    # 2 iron: share wedge + moldboard + hitch ring ---------------------------
    _i(geo.add_prism(bm, [(0.22, 0.004), (0.66, 0.004), (0.24, 0.16)], 'y', -0.1, 0.1), 2)
    _i(geo.add_box_rotated(bm, (0.42, 0.025, 0.24), (0.26, -0.16, 0.17), (0.35, 0.0, 0.45)), 3)
    detail.ring(bm, (1.33, 0.0, 0.4), 0.05, 0.012, 0.02, 2, axis='y', segments=10)
    return finalize_single(bm, "m11_plow", [
        mat("m11_wood", PLOW_WOOD),
        mat("m11_grip", DOOR_WOOD),
        mat("m11_iron", STEEL_DARK),
        mat("m11_blade", STEEL),
    ])


run_generator("m11_plow", build, expected_dims=None, sane_dims=(2.0, 3.0), max_tris=5000)

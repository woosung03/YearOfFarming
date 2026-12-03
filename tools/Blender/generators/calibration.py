"""Calibration cube - checks size, up axis and front direction in Three.js.

Used by: tools/shot (calibration.html). Not shown in the showroom.
Shape: 1 m cube, origin = bottom-face center (z 0).
  - red nub on -Y  (Blender front)  -> must appear at +Z in Three.js
  - blue nub on +X                  -> must appear at +X in Three.js
  - small top nub (z 1.0..1.2)      -> must point +Y (up)
Bounding box: x -0.5..0.65, y -0.65..0.5, z 0..1.2 -> dims (1.15, 1.15, 1.2)

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item calibration
"""
import bmesh

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import CAL_BODY, CAL_FRONT, CAL_RIGHT, mat


def build_calibration():
    bm = bmesh.new()
    geo.add_box(bm, (1.0, 1.0, 1.0), (0.0, 0.0, 0.5))
    v = geo.add_box(bm, (0.3, 0.3, 0.3), (0.0, -0.5, 0.5))     # front nub, half inside
    materials.set_material_index(v, 1)
    v = geo.add_box(bm, (0.3, 0.3, 0.3), (0.5, 0.0, 0.5))      # right nub
    materials.set_material_index(v, 2)
    geo.add_box(bm, (0.2, 0.2, 0.4), (0.0, 0.0, 1.0))           # up nub
    return finalize_single(bm, "Calibration", [
        mat("cal_body", CAL_BODY),
        mat("cal_front", CAL_FRONT),
        mat("cal_right", CAL_RIGHT),
    ])


run_generator("calibration", build_calibration,
              expected_dims=(1.15, 1.15, 1.2), max_tris=200)

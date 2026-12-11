"""Field entrance sign - one per sector, on the yard side of the inner arc (src/signs.js).

Used by: src/signs.js (models/barn_sign.glb, cloned 8 times).
Origin = ground center between the two posts (z 0). Board face = Blender -Y -> Three.js +Z;
the runtime turns +Z toward the yard center and lays a canvas plane (month · keyword ·
수확 stamp) on the face at the empty `barn_sign_face`.
Bounding box: x -0.75..0.75 (board 1.5), y -0.04..0.14, z 0..1.7.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item barn_sign
"""
import bmesh

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import FENCE_POST, SIGN_INK, SIGN_WOOD, mat

BOARD_W, BOARD_H, BOARD_T, BOARD_Z = 1.5, 0.8, 0.08, 1.15
POST_H = 1.7


def build_sign():
    bm = bmesh.new()
    v = geo.add_box(bm, (BOARD_W, BOARD_T, BOARD_H), (0, 0, BOARD_Z))
    materials.set_material_index(v, 0)
    for sx in (-1, 1):
        v = geo.add_box(bm, (0.1, 0.1, POST_H), (sx * 0.55, 0.09, POST_H / 2))
        materials.set_material_index(v, 1)
    v = geo.add_box(bm, (BOARD_W - 0.1, 0.06, 0.06), (0, 0.07, BOARD_Z + BOARD_H / 2 - 0.08))   # back batten
    materials.set_material_index(v, 2)
    return finalize_single(bm, "barn_sign", [mat("sign_wood", SIGN_WOOD), mat("sign_post", FENCE_POST),
                                             mat("sign_ink", SIGN_INK)])


run_generator("barn_sign", build_sign, expected_dims=(BOARD_W, 0.18, POST_H), max_tris=200,
              empties=[("barn_sign_face", (0.0, -BOARD_T / 2, BOARD_Z))],
              required_nodes=["barn_sign", "barn_sign_face"])   # src/signs.js

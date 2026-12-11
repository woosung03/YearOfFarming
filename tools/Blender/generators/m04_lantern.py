"""4월 공허함 - 작은 랜턴 (팀원과 나, 같은 glb를 2번 씀).

Used by: works/m04.js (design-works m04.md). Hover = brighter, otherwise slowly dims (runtime).
Objects:
  m04_lantern        root: iron base, 4 corner posts, roof cap, handle ring
  m04_lantern_glass  child: glass block between the posts (material m04_glass - emissive at
                     runtime). Origin = glass center (GLASS_C).
Origin: base bottom center (z 0). Size ~ 0.3 x 0.3 x 0.78 m (exaggerated to read at ~8 m).
Batch 7: chamfered posts, smooth by angle, AO vertex colour (stages/m04.js clones the material on
the same geometry - safe with COLOR_0).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m04_lantern
"""
import bmesh

from common import detail, geo, materials
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import LANTERN_GLASS, LOCK_IRON, mat

HALF = 0.12          # post offset
POST = 0.035
BASE_H = 0.05
GLASS_H = 0.42
GLASS_C = (0.0, 0.0, BASE_H + GLASS_H / 2 + 0.002)


def build():
    bm = bmesh.new()
    detail.chamfer_cylinder(bm, 0.15, (0, 0, 0), (0, 0, BASE_H), 0, bevel=0.01, segments=12)
    for sx in (-1, 1):
        for sy in (-1, 1):
            detail.chamfer_box(bm, (POST, POST, GLASS_H + 0.02), (sx * HALF, sy * HALF, BASE_H + GLASS_H / 2), 0,
                               bevel=0.006)
    top = BASE_H + GLASS_H
    detail.lathe(bm, [(0.16, 0.0), (0.16, 0.025), (0.06, 0.1), (0.035, 0.12)], (0, 0, top), (0, 0, 1), 0, segments=12)
    detail.ring(bm, (0, 0, top + 0.19), 0.07, 0.014, 0.014, 0, axis='y', segments=12)
    root = finalize_single(bm, "m04_lantern", [mat("m04_iron", LOCK_IRON)])

    g = bmesh.new()
    v = geo.add_box(g, (HALF * 2 - 0.01, HALF * 2 - 0.01, GLASS_H - 0.004), GLASS_C)
    materials.set_material_index(v, 0)
    finalize_child(g, "m04_lantern_glass", [mat("m04_glass", LANTERN_GLASS)], root, pivot=GLASS_C)
    return root


run_generator("m04_lantern", build, expected_dims=None, sane_dims=(0.6, 0.9), max_tris=1500,
              export_names=["m04_lantern", "m04_lantern_glass"],
              ao=True, required_nodes=["m04_lantern", "m04_lantern_glass"], max_materials=2)

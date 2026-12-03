"""3월 설렘 - 갓 갈아놓은 고랑 한 토막 (밭 전체 인스턴싱용, 배치 2).

Used by: works/m03.js (design-works m03.md §배치 2 퀄업) - InstancedMesh, end to end along radial rows
         over the whole sector (15..160 m). Each instance may stretch its length (Three.js z scale) and
         mirror x, so both end rings are identical and un-jittered -> segments join without a seam.
Shape: one lumpy soil ridge running along Blender Y (= Three.js Z), open bottom (sits on the ground),
       + 3 small clods on its flanks (material m03_clod).
Origin: ground center of the segment (z 0). Length SEG_LEN along Y (y -SEG_LEN/2 .. +SEG_LEN/2).
Bounding box ~ x -0.55..0.55, y -2..2, z 0..0.3.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m03_ridge
"""
import random

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import mat

# local colors (palette.py is shared; were m03_furrow.py constants - that plate model was replaced by this segment)
SOIL_TILLED = "#7E5E40"
SOIL_CLOD = "#5E442E"

SEG_LEN = 4.0
HALF_W = 0.5
H = 0.28
RINGS = 7
PROFILE = [(-1.0, 0.0), (-0.6, 0.55), (-0.25, 0.92), (0.0, 1.0), (0.25, 0.92), (0.6, 0.55), (1.0, 0.0)]


def build():
    import bmesh
    bm = bmesh.new()
    rnd = random.Random(30)
    rings = []
    for i in range(RINGS):
        t = i / (RINGS - 1)
        y = -SEG_LEN / 2 + SEG_LEN * t
        end = i in (0, RINGS - 1)          # identical end rings -> seamless join
        ring = []
        for j, (px, pz) in enumerate(PROFILE):
            edge = j in (0, len(PROFILE) - 1)
            jx = 0.0 if (end or edge) else rnd.uniform(-0.04, 0.04)
            jz = 0.0 if (end or edge) else rnd.uniform(-0.14, 0.12)
            jy = 0.0 if end else rnd.uniform(-0.08, 0.08)
            ring.append(bm.verts.new((px * HALF_W + jx, y + jy, pz * H * (1.0 + jz))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(len(PROFILE) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    for side, y in ((-1, -1.1), (1, 0.4), (-1, 1.3)):
        r = rnd.uniform(0.07, 0.1)
        x = side * (HALF_W * 0.85)
        v = geo.add_sphere(bm, r, (x, y, r * 0.5), subdivisions=1)
        for p in v:
            p.co.z = (p.co.z - r * 0.5) * 0.7 + r * 0.5
        materials.set_material_index(v, 1)
    return finalize_single(bm, "m03_ridge", [mat("m03_soil", SOIL_TILLED), mat("m03_clod", SOIL_CLOD)])


run_generator("m03_ridge", build, expected_dims=None, sane_dims=(3.5, 4.5), max_tris=400)

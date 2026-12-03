"""4월 공허함 - 빈 고랑 한 토막 + 흐트러진 흙덩이 (밭 전체 인스턴싱용, 배치 2).

Used by: works/m04.js (design-works m04.md §배치 2 퀄업) - InstancedMesh, end to end along radial rows
         over the whole sector (15..160 m); x may be mirrored per instance, so both end rings are identical.
Shape: one low, slumped dry ridge along Blender Y (= Three.js Z), open bottom; the middle sags and a
       side is crumbled (left unmanaged). Child `m04_ridge_clod` = one loose clump (instanced separately,
       drifts with noise at runtime).
Origin: ground center (z 0). Ridge y -SEG_LEN/2 .. +SEG_LEN/2. Clod origin = its ground center.
Bounding box ~ x -0.5..0.5, y -2..2, z 0..0.2.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m04_ridge
"""
import math
import random

import bmesh

from common import geo
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import mat

# local colors (were m04_furrow.py constants - that plate model was replaced by this segment)
SOIL_DRY = "#8A7458"
SOIL_LOOSE = "#94805F"

SEG_LEN = 4.0
HALF_W = 0.46
H = 0.19
RINGS = 5
PROFILE = [(-1.0, 0.0), (-0.55, 0.6), (-0.2, 0.95), (0.1, 1.0), (0.45, 0.7), (1.0, 0.0)]


def build():
    rnd = random.Random(40)
    bm = bmesh.new()
    rings = []
    for i in range(RINGS):
        t = i / (RINGS - 1)
        y = -SEG_LEN / 2 + SEG_LEN * t
        end = i in (0, RINGS - 1)
        sag = 1.0 - 0.45 * math.sin(t * math.pi) ** 2        # middle slumped
        ring = []
        for j, (px, pz) in enumerate(PROFILE):
            edge = j in (0, len(PROFILE) - 1)
            jx = 0.0 if (end or edge) else rnd.uniform(-0.05, 0.05)
            jz = 0.0 if (end or edge) else rnd.uniform(-0.2, 0.1)
            k = 1.0 if end else sag
            ring.append(bm.verts.new((px * HALF_W + jx, y, pz * H * k * (1.0 + jz))))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for j in range(len(PROFILE) - 1):
            bm.faces.new((a[j], b[j], b[j + 1], a[j + 1]))
    root = finalize_single(bm, "m04_ridge", [mat("m04_soil", SOIL_DRY)])

    c = bmesh.new()
    v = geo.add_sphere(c, 0.2, (0.0, 0.0, 0.08), subdivisions=0)   # 20 tris (~1,000 instances)
    for p in v:
        p.co.x *= rnd.uniform(1.1, 1.4)
        p.co.z = (p.co.z - 0.08) * 0.55 + 0.08 + rnd.uniform(-0.02, 0.02)
        p.co.y *= rnd.uniform(0.85, 1.05)
    for p in v:
        p.co.z = max(p.co.z, 0.0)
    finalize_child(c, "m04_ridge_clod", [mat("m04_loose", SOIL_LOOSE)], root, pivot=(0.0, 0.0, 0.0))
    return root


run_generator("m04_ridge", build, expected_dims=None, sane_dims=(3.5, 4.5), max_tris=400,
              export_names=["m04_ridge", "m04_ridge_clod"])

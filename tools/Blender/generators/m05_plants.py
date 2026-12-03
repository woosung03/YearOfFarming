"""5월 인내의 시간 - 작물 1포기 + 잡초 2종 (같은 생성기, 파일 3개).

Used by: works/m05.js (design-works m05.md) as InstancedMesh sources (one glb = one instance shape).
  models/m05_crop.glb          m05_crop          young crop: stem + 4 broad leaves, dusty green
  models/m05_weed.glb          m05_weed          ordinary weed: grey-brown blade clump
  models/m05_weed_urgent.glb   m05_weed_urgent   urgent weed: same clump + stems with red flowers
Origin: ground center under the plant (z 0). Blades are open strips (double-sided material).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m05_plants
     (builds all three - run_generator is called once per item)
"""
import math
import random

import bmesh
import bpy
from mathutils import Vector

from common import geo, materials
from common.generator import finalize_single, run_generator
from common.palette import mat

# local colors (palette.py locked for this worktree -> reported for merge)
CROP_GREEN = "#7C9A48"       # dusty, a little thirsty
CROP_STEM = "#6A7F3C"
WEED_GREY = "#8C8262"        # 회갈색
WEED_STEM = "#6E6A48"
FLOWER_RED = "#C8352B"


def blade(bm, base, yaw, lean, length, width, idx, steps=3):
    """Curved tapered strip rising from base, leaning `lean` (0..1) toward yaw."""
    d = Vector((math.cos(yaw), math.sin(yaw), 0.0))
    side = Vector((-d.y, d.x, 0.0))
    rows = []
    for i in range(steps):
        t = i / steps
        c = Vector(base) + d * (lean * length * t * t) + Vector((0, 0, length * t * (1.0 - 0.35 * lean * t)))
        w = width * (1.0 - t) ** 0.7 * (1.0 if i else 0.6)
        rows.append((bm.verts.new(c - side * w / 2), bm.verts.new(c + side * w / 2)))
    tip = bm.verts.new(Vector(base) + d * (lean * length) + Vector((0, 0, length * (1.0 - 0.35 * lean))))
    faces = []
    for (a0, a1), (b0, b1) in zip(rows, rows[1:]):
        faces.append(bm.faces.new((a0, a1, b1, b0)))
    faces.append(bm.faces.new((rows[-1][0], rows[-1][1], tip)))
    for f in faces:
        f.material_index = idx


def clump(bm, rnd, count, height, width, idx):
    for i in range(count):
        yaw = 2 * math.pi * i / count + rnd.uniform(-0.3, 0.3)
        r = rnd.uniform(0.0, 0.05)
        blade(bm, (math.cos(yaw) * r, math.sin(yaw) * r, 0.0), yaw, rnd.uniform(0.35, 0.8),
              height * rnd.uniform(0.7, 1.1), width, idx)


def build_crop():
    rnd = random.Random(51)
    bm = bmesh.new()
    v = geo.add_cylinder(bm, 0.022, 0.014, 0.5, (0.0, 0.0, 0.25), segments=6)
    materials.set_material_index(v, 1)
    for i, (z, length) in enumerate(((0.08, 0.34), (0.2, 0.36), (0.32, 0.3), (0.42, 0.24))):
        yaw = i * 2.4 + rnd.uniform(-0.2, 0.2)
        blade(bm, (0.0, 0.0, z), yaw, 0.95, length, 0.11, 0, steps=4)
    blade(bm, (0.0, 0.0, 0.48), 0.6, 0.2, 0.16, 0.07, 0)
    return finalize_single(bm, "m05_crop", [mat("m05_crop_leaf", CROP_GREEN), mat("m05_crop_stem", CROP_STEM)])


def build_weed():
    bm = bmesh.new()
    clump(bm, random.Random(52), 9, 0.36, 0.06, 0)
    return finalize_single(bm, "m05_weed", [mat("m05_weed", WEED_GREY)])


def build_weed_urgent():
    rnd = random.Random(53)
    bm = bmesh.new()
    clump(bm, rnd, 8, 0.34, 0.06, 0)
    for k in range(3):
        yaw = 2 * math.pi * k / 3 + 0.4
        top = Vector((math.cos(yaw) * 0.08, math.sin(yaw) * 0.08, 0.5 + 0.06 * k))
        v = geo.add_cylinder_between(bm, 0.012, 0.009, (0.0, 0.0, 0.0), top, segments=5)
        materials.set_material_index(v, 1)
        v = geo.add_sphere(bm, 0.065, top + Vector((0, 0, 0.03)), subdivisions=1)
        materials.set_material_index(v, 2)
    return finalize_single(bm, "m05_weed_urgent", [mat("m05_weed_u", WEED_GREY), mat("m05_weed_stem", WEED_STEM),
                                                    mat("m05_flower", FLOWER_RED)])


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)


run_generator("m05_crop", build_crop, expected_dims=None, sane_dims=(0.4, 0.9), max_tris=600)
reset()
run_generator("m05_weed", build_weed, expected_dims=None, sane_dims=(0.2, 0.7), max_tris=400)
reset()
run_generator("m05_weed_urgent", build_weed_urgent, expected_dims=None, sane_dims=(0.4, 0.9), max_tris=800)

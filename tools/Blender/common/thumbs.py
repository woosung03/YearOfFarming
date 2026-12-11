"""Model thumbnail PNG (batch 7 c5) -> tools/Blender/out/thumbs/<file stem>.png.

Runs after export (it swaps materials for the render, so it must come last). Shows the
colour Three.js will draw: material base colour x vertex colour "Col" (common/shading.py),
from the front 3/4 (Blender -Y front = Three.js +Z), orthographic, fitted to the export.

Engine: Workbench (Blender exe with a GPU) - flat studio light, colour = attribute.
Where no GL/EGL context exists (bpy module on a headless Linux box - Workbench would abort the
whole process) it falls back to Cycles CPU, 12 samples, the same attribute colour.
Override: YEAROFFARMING_THUMB_ENGINE=WORKBENCH|CYCLES.
Enabled by YEAROFFARMING_THUMB=1 (tools/Blender/run_bpy.py --thumb, build_linux.sh default).
"""
import ctypes.util
import math
import os
import sys
from pathlib import Path

import bpy
from mathutils import Vector

from .export import REPO_ROOT

THUMB_DIR = REPO_ROOT / "tools" / "Blender" / "out" / "thumbs"
SIZE = int(os.environ.get("YEAROFFARMING_THUMB_SIZE", "320"))
ATTR = "ThumbCol"


def enabled():
    return os.environ.get("YEAROFFARMING_THUMB") == "1"


def _engine():
    forced = os.environ.get("YEAROFFARMING_THUMB_ENGINE", "").upper()
    if forced in ("WORKBENCH", "CYCLES"):
        return forced
    if sys.platform.startswith("linux") and bpy.app.background and not ctypes.util.find_library("EGL"):
        return "CYCLES"
    return "WORKBENCH"


def _base_color(mat):
    if mat is None:
        return (0.8, 0.8, 0.8)
    if mat.use_nodes and mat.node_tree:
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf is not None:
            c = bsdf.inputs["Base Color"].default_value
            return (c[0], c[1], c[2])
    c = mat.diffuse_color
    return (c[0], c[1], c[2])


def _paint(obj):
    """ThumbCol = base colour (linear) x Col per corner."""
    mesh = obj.data
    col = mesh.color_attributes.get("Col")
    attr = mesh.color_attributes.new(name=ATTR, type='FLOAT_COLOR', domain='CORNER')
    mats = list(mesh.materials)
    for poly in mesh.polygons:
        mat = mats[poly.material_index] if poly.material_index < len(mats) else None
        r, g, b = _base_color(mat)
        for li in poly.loop_indices:
            k = col.data[li].color[0] if col is not None else 1.0
            attr.data[li].color = (r * k, g * k, b * k, 1.0)
    mesh.color_attributes.active_color_name = ATTR
    mesh.color_attributes.render_color_index = mesh.color_attributes.active_color_index


def _cycles_material():
    mat = bpy.data.materials.new("thumb_attr")
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    attr = nt.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = ATTR
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.9
    return mat


def render(obj_names, stem):
    """Render the export set to THUMB_DIR/<stem>.png. Returns the path or None."""
    objs = [bpy.data.objects[n] for n in obj_names if bpy.data.objects.get(n) is not None]
    meshes = [o for o in objs if o.type == 'MESH' and len(o.data.polygons)]
    if not meshes:
        return None
    engine = _engine()
    scene = bpy.context.scene
    keep = set(o.name for o in meshes)
    for o in list(scene.objects):          # only this export in the picture
        if o.type in ('MESH', 'LIGHT', 'CAMERA') and o.name not in keep:
            o.hide_render = True
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (lo + hi) * 0.5
    radius = max((hi - lo).length * 0.5, 1e-3)

    for o in meshes:
        _paint(o)
        keys = o.data.shape_keys.key_blocks if o.data.shape_keys else []
        if len(keys) > 1:                 # Shape Key parts (sprout): show the last, grown shape
            keys[-1].value = 1.0
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ v.co for o in meshes for v in o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (lo + hi) * 0.5
    radius = max((hi - lo).length * 0.5, 1e-3)

    cam_data = bpy.data.cameras.new("thumb_cam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = radius * 1.75
    cam_data.clip_end = radius * 20
    cam = bpy.data.objects.new("thumb_cam", cam_data)
    scene.collection.objects.link(cam)
    d = Vector((0.75, -1.4, 0.75)).normalized()        # front 3/4, a little from above
    cam.location = center + d * radius * 6
    cam.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam

    scene.render.resolution_x = SIZE
    scene.render.resolution_y = SIZE
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.compression = 100
    scene.view_settings.view_transform = 'Standard'

    if engine == "WORKBENCH":
        scene.render.engine = 'BLENDER_WORKBENCH'
        sh = scene.display.shading
        sh.light = 'STUDIO'
        sh.color_type = 'VERTEX'
        sh.show_cavity = True
        sh.cavity_type = 'WORLD'
        sh.show_object_outline = False
        scene.display.render_aa = '8'
    else:
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 16
        scene.cycles.use_denoising = True      # OIDN (CPU) - clean flat colours, small PNG
        scene.cycles.max_bounces = 2
        mat = _cycles_material()
        for o in meshes:
            o.data.materials.clear()
            o.data.materials.append(mat)
            for poly in o.data.polygons:
                poly.material_index = 0
        world = scene.world or bpy.data.worlds.new("thumb_world")
        scene.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes.get("Background")
        bg.inputs["Color"].default_value = (0.55, 0.58, 0.62, 1.0)
        bg.inputs["Strength"].default_value = 0.9
        sun_data = bpy.data.lights.new("thumb_sun", 'SUN')
        sun_data.energy = 3.2
        sun_data.angle = math.radians(8)
        sun = bpy.data.objects.new("thumb_sun", sun_data)
        scene.collection.objects.link(sun)
        sun.rotation_euler = (-Vector((0.6, -1.0, 1.3)).normalized()).to_track_quat('-Z', 'Y').to_euler()

    THUMB_DIR.mkdir(parents=True, exist_ok=True)
    path = THUMB_DIR / f"{stem}.png"
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    print(f"[thumb] {engine.lower()} {path.relative_to(REPO_ROOT).as_posix()}")
    return path

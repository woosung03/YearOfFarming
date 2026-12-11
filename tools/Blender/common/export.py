"""glb export with the axis/scale settings pinned so every generator lands in
Three.js the same way (blender-model skill, 수업 가이드 Ch.2 체크리스트).

Blender is Z-up; glTF / Three.js is +Y up. export_yup=True converts
Blender (x, y, z) -> glTF (x, z, -y). So the Blender convention "model front
faces -Y" (what Blender's Front view shows) becomes "front faces +Z" in
Three.js. Verified with generators/calibration.py.
"""
import os
from pathlib import Path

import bpy

from . import overlap as overlap_mod

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_EXPORT_DIR = REPO_ROOT / "models"
# YEAROFFARMING_SAVE_BLEND=1 also saves a .blend copy of the finished scene
# (gitignored folder - binary, regenerable).
HANDOFF_BLEND_DIR = REPO_ROOT / "tools" / "Blender" / "out_blend"


def ensure_metric_units():
    """Blender 1 unit = Three.js 1 unit = 1 meter. Set explicitly - do not rely
    on Blender's factory-default scene units."""
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def export_glb(obj_names, filename, export_dir=None, use_shape_keys=True, morph_normals=False):
    export_dir = Path(export_dir) if export_dir else DEFAULT_EXPORT_DIR
    export_dir.mkdir(parents=True, exist_ok=True)
    filepath = export_dir / filename

    # Parts of one hierarchy sharing a plane - finalize_* only fixes inside one mesh.
    overlap_mod.resolve_objects([bpy.data.objects[n] for n in obj_names if bpy.data.objects.get(n) is not None])

    bpy.ops.object.select_all(action='DESELECT')
    for name in obj_names:
        obj = bpy.data.objects.get(name)
        if obj is None:
            raise ValueError(f"export_glb: object '{name}' not found in scene")
        obj.select_set(True)

    result = bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format='GLB',          # glTF 2.0 Binary
        use_selection=True,
        export_yup=True,              # +Y Up
        export_apply=True,            # apply modifiers
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',    # Principled BSDF -> MeshStandardMaterial
        # batch 7 c1: the ACTIVE colour attribute (common/shading.py "Col" = AO) -> COLOR_0.
        # A mesh without a colour attribute gets no COLOR_0 (no fake white channel: all_vertex_colors off).
        export_vertex_color='ACTIVE',
        export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=True,
        export_morph=use_shape_keys,  # Shape Keys (crop growth)
        export_morph_normal=morph_normals,
        export_animations=False,
        export_extras=False,
        export_cameras=False,
        export_lights=False,
    )
    # bpy.ops operators report failure by return value, not by raising.
    if 'FINISHED' not in result:
        raise RuntimeError(f"export_glb: export_scene.gltf for {filepath} returned {result}, expected FINISHED")

    print(f"[export] wrote {filepath.relative_to(REPO_ROOT).as_posix()}")
    # Coplanar same-facing faces = z-fight flicker (common/overlap.py). Must be 0 to merge.
    overlap_mod.report([bpy.data.objects[n] for n in obj_names], filename)
    if os.environ.get("YEAROFFARMING_SAVE_BLEND") == "1":
        HANDOFF_BLEND_DIR.mkdir(parents=True, exist_ok=True)
        blend_path = HANDOFF_BLEND_DIR / (Path(filename).stem + ".blend")
        bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), copy=True, check_existing=False)
        print(f"[export] blend copy {blend_path}")
    return filepath

"""FBX export with the axis/scale settings pinned so Blender->Unity conversion
is consistent across every generator script (see pipeline plan section 7).

Blender is Z-up/Y-forward; Unity is Y-up/Z-forward. axis_forward='-Z',
axis_up='Y' is Blender's own FBX-exporter default and is the standard
Blender->Unity convention, but it must still be verified empirically per this
project's own scene/camera setup - see generators/calibration.py.
"""
import os
from pathlib import Path

import bpy

from . import overlap as overlap_mod

REPO_ROOT = Path(__file__).resolve().parents[3]
# Farmdefense: output path = Game/Editor/GeneratedModels.Root (Assets/_Project/Models/Generated/).
DEFAULT_EXPORT_DIR = REPO_ROOT / "Assets" / "_Project" / "Models" / "Generated"
# Designer handoff (batch 2026-11-13 wt-f, .claude/skills/design-art-assets/handoff-v2.md): FARMDEFENSE_SAVE_BLEND=1 also saves
# a .blend copy of the finished scene next to each FBX export (gitignored folder - binary, regenerable).
HANDOFF_BLEND_DIR = REPO_ROOT / "ArtHandoff" / "blend"


def ensure_metric_units():
    """Blender 1 unit = Unity 1 unit = 1 meter. Must be set explicitly - do not
    rely on Blender's factory-default scene units."""
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def export_fbx(obj_names, filename, export_dir=None, object_types=None):
    export_dir = Path(export_dir) if export_dir else DEFAULT_EXPORT_DIR
    export_dir.mkdir(parents=True, exist_ok=True)
    filepath = export_dir / filename

    # Parts of one hierarchy sharing a plane (body vs Bolt child) - finalize_* only fixes inside one mesh.
    overlap_mod.resolve_objects([bpy.data.objects[n] for n in obj_names if bpy.data.objects.get(n) is not None])

    bpy.ops.object.select_all(action='DESELECT')
    for name in obj_names:
        obj = bpy.data.objects.get(name)
        if obj is None:
            raise ValueError(f"export_fbx: object '{name}' not found in scene")
        obj.select_set(True)

    result = bpy.ops.export_scene.fbx(
        filepath=str(filepath),
        use_selection=True,
        global_scale=1.0,
        apply_unit_scale=True,
        # FBX_SCALE_ALL bakes the unit conversion into the file's own
        # GlobalSettings.UnitScaleFactor. FBX_SCALE_NONE (Blender's default)
        # instead bakes it into each object's Lcl Scaling transform, which
        # Unity's importer does not fold into its unit-conversion math -
        # that produced an exact 100x too-small import (empirically verified
        # via common/export.py's own FBX round-trip, see CalibrationCube).
        apply_scale_options='FBX_SCALE_ALL',
        axis_forward='-Z',
        axis_up='Y',
        object_types=object_types or {'MESH'},   # + 'EMPTY' for Muzzle-style child nodes (generator.run_generator empties=)
        use_mesh_modifiers=True,
        mesh_smooth_type='FACE',
        use_triangles=True,
        add_leaf_bones=False,
        # Vertex colors (common/vertex_tint.py) exported as raw values: LINEAR =
        # no sRGB conversion, so the shader gets exactly the 1 - 2a..1 multiplier.
        colors_type='LINEAR',
        bake_anim=False,
        path_mode='COPY',
        embed_textures=False,
    )
    # bpy.ops operators report failure by return value, not by raising - an unchecked
    # {'CANCELLED'} here would let a bad export get reported as a successful build.
    if 'FINISHED' not in result:
        raise RuntimeError(f"export_fbx: export_scene.fbx for {filepath} returned {result}, expected FINISHED")

    print(f"[export] wrote {filepath}")
    # Coplanar same-facing faces = z-fight flicker (common/overlap.py, batch 37 wt-g). Warning, must be 0 to merge.
    overlap_mod.report([bpy.data.objects[n] for n in obj_names], filename)
    if os.environ.get("FARMDEFENSE_SAVE_BLEND") == "1":
        HANDOFF_BLEND_DIR.mkdir(parents=True, exist_ok=True)
        blend_path = HANDOFF_BLEND_DIR / (Path(filename).stem + ".blend")
        bpy.ops.wm.save_as_mainfile(filepath=str(blend_path), copy=True, check_existing=False)
        print(f"[export] handoff blend {blend_path}")
    return filepath

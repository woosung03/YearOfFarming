"""Shared generator harness.

Every generator repeated the same skeleton: clear_scene(), a finalize() that
builds one object + appends preview material(s), a validate_and_report(), and a
main() that chains ensure_metric_units -> clear_scene -> build -> validate ->
export_fbx. This module owns that skeleton so a generator shrinks to:

    dimension constants
    build_<item>(bm) that adds geometry and returns finalize_single(...)
    run_generator("<Item>", build_<item>, expected_dims=..., max_tris=...)

The Tools/Blender directory is put on sys.path centrally by build_asset.ps1
(via Blender --python-expr), so generators just `from common.generator import
run_generator` with no per-file sys.path bootstrap.
"""
import bmesh
import bpy

from . import export as export_mod
from . import materials as materials_mod
from . import overlap as overlap_mod
from . import naming as naming_mod
from . import validate as validate_mod
from . import vertex_tint as vertex_tint_mod


def clear_scene():
    """Delete every object and purge orphan meshes - identical to the copy each
    generator carried."""
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for mesh in list(bpy.data.meshes):
        if mesh.users == 0:
            bpy.data.meshes.remove(mesh)


def finalize_single(bm, name, preview_materials):
    """Convert `bm` to one linked object named `name` and append its preview
    materials.

    preview_materials: list of (material_name, rgba) tuples in material-index
    order. These are Blender-viewport-only placeholders (see common/materials.py)
    - Unity import discards them.
    """
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    overlap_mod.resolve_and_log(bm, name)   # coplanar same-facing faces -> push the small part out (z-fight)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    for mat_name, rgba in preview_materials:
        mesh.materials.append(materials_mod.get_or_create_flat_material(mat_name, rgba))

    return obj


def run_generator(item, build_fn, *, expected_dims, max_tris=150,
                  expected_origin=(0.0, 0.0, 0.0), dim_tolerance=0.01,
                  origin_tolerance=0.001, sane_dims=None, state=None,
                  export_names=None, empties=None, vertex_tint=True):
    """Standard single-object generator pipeline.

    build_fn(): builds geometry and returns the finished object (typically the
        return value of finalize_single).
    item: PascalCase base name, used for the export filename and validation.
    expected_dims: (x, y, z) bounding box to check, or None to skip the exact
        check - pass sane_dims instead for items whose exact bbox is awkward to
        predict (poked/tilted/origin-recentered geometry).
    sane_dims: optional (min_dim, max_dim) - fail if the largest bbox axis is
        outside this range. The loose guard the pre-harness generators for
        plush/potted/toy items carried in place of an exact expected_dims.
    state: optional export-filename suffix (<Item>_<state>.fbx) for multi-state
        items - does not affect the object name.
    export_names: object names to export (defaults to just the returned object) -
        for the rare multi-object FBX.
    empties: optional list of (name, (x, y, z)) - empty child objects parented
        to the returned object at those build-space points (e.g. "Muzzle" =
        muzzle tip, batch 2026-11-06c wt-h) -> Unity child Transforms that
        stay consistent with the mesh (EditMode ViewModelAssetTests). Keep
        them parented and keep the standard export: a sibling root node or
        bake_space_transform both broke the mesh/null relationship in Unity
        (tried 2026-11-06). Not counted in the bounding box.
    vertex_tint: per-face grayscale vertex-color jitter on every exported mesh
        (common/vertex_tint.py, batch 2026-11-06f wt-f - Unity LitDetail
        multiplies it in). Pass False to opt out.
    """
    export_mod.ensure_metric_units()
    clear_scene()

    obj = build_fn()

    bpy.context.view_layer.update()
    errors = validate_mod.validate_object(
        obj,
        expected_dims=expected_dims,
        dim_tolerance=dim_tolerance,
        expected_origin=expected_origin,
        origin_tolerance=origin_tolerance,
        max_tris=max_tris,
    )
    dims = tuple(obj.dimensions)
    if sane_dims is not None:
        min_dim, max_dim = sane_dims
        if max(dims) > max_dim or max(dims) < min_dim:
            errors.append(
                f"Scale: {obj.name} bounding box {tuple(round(d, 3) for d in dims)}m "
                f"outside sane real-world range [{min_dim}, {max_dim}]m"
            )
    print(f"[validate] {obj.name} dimensions (m): {tuple(round(d, 4) for d in dims)}")
    validate_mod.run_or_fail(errors)

    names = list(export_names or [obj.name])
    if vertex_tint:
        for name in names:
            target = bpy.data.objects.get(name)
            if target is not None and target.type == 'MESH':
                vertex_tint_mod.apply_vertex_tint(target)
        print(f"[validate] vertex tint: {', '.join(names)} (amplitude {vertex_tint_mod.AMPLITUDE})")
    object_types = None
    for empty_name, location in (empties or []):
        names.append(add_empty_child(obj, empty_name, location).name)
        object_types = {'MESH', 'EMPTY'}
    if empties:
        print(f"[validate] empties: {', '.join(n for n, _ in empties)}")

    export_mod.export_fbx(names, naming_mod.export_filename(item, state), object_types=object_types)
    return obj


def add_empty_child(parent, name, location):
    """Empty object `name` parented to `parent` at build-space `location`
    (parent sits at the origin with identity transform, so local = world).
    Exported as an FBX null node -> a plain child Transform in Unity."""
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'ARROWS'
    empty.empty_display_size = 0.03
    bpy.context.collection.objects.link(empty)
    empty.parent = parent
    empty.location = location
    bpy.context.view_layer.update()
    if empty.name != name:
        raise ValueError(f"add_empty_child: name '{name}' already taken in {parent.name} (got '{empty.name}')")
    return empty

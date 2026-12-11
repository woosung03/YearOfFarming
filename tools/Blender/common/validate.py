"""Blender-side validation, run before export so bad geometry never reaches models/.

Covers: polygon budget, expected real-world scale (bounding box), expected
origin location, and naming. Three.js-side load check (size, front, ground,
colors) = tools/shot (blender-model skill §2-4).
"""
import bpy

from . import naming as naming_mod


class ValidationError(Exception):
    pass


def triangle_count(obj) -> int:
    """Sum of (vertex_count - 2) per polygon - matches what 'Triangulate' export
    would produce, without requiring an actual triangulation pass to measure."""
    return sum(max(len(poly.vertices) - 2, 0) for poly in obj.data.polygons)


def validate_object(
    obj,
    *,
    expected_dims=None,
    dim_tolerance=0.02,
    expected_origin=None,
    origin_tolerance=0.01,
    max_tris=None,
):
    bpy.context.view_layer.update()
    errors = []

    if not naming_mod.is_valid_object_name(obj.name):
        errors.append(
            f"Naming: '{obj.name}' is not <item> / <item>_<part> format (letters, digits, underscore)"
        )

    if expected_dims is not None:
        dims = obj.dimensions
        for axis, (actual, expected) in enumerate(zip(dims, expected_dims)):
            if abs(actual - expected) > dim_tolerance:
                errors.append(
                    f"Scale: axis {axis} dimension {actual:.4f}m != expected "
                    f"{expected:.4f}m (tolerance {dim_tolerance}m)"
                )

    if expected_origin is not None:
        loc = obj.location
        for axis, (actual, expected) in enumerate(zip(loc, expected_origin)):
            if abs(actual - expected) > origin_tolerance:
                errors.append(
                    f"Origin: axis {axis} = {actual:.4f}m != expected "
                    f"{expected:.4f}m (tolerance {origin_tolerance}m)"
                )

    if max_tris is not None:
        tris = triangle_count(obj)
        if tris > max_tris:
            errors.append(f"Polygon budget: {tris} tris > budget {max_tris}")
        else:
            print(f"[validate] {obj.name}: {tris} tris (budget {max_tris})")

    return errors


def run_or_fail(errors):
    if errors:
        for e in errors:
            print(f"[VALIDATION FAILED] {e}")
        raise ValidationError(f"{len(errors)} validation error(s)")
    print("[validate] all checks passed")


def validate_export(objs, *, required_nodes=(), required_materials=(), max_materials=None,
                    smooth=True, shape_keys=None, max_total_tris=None):
    """Checks on the whole export set (root + children + empties) - batch 7 c5.

    required_nodes: object names the runtime finds with getObjectByName (glTF node name =
        Blender object name) - renaming one breaks a stage silently, so it fails here.
    required_materials: material names the runtime matches (barn_red, m03_sprout ...).
    max_materials: cap on distinct materials (draw calls: one primitive per material).
    smooth: every mesh has smooth faces + a sharp_edge layer (common/shading.smooth_by_angle).
    shape_keys: {object name: key count without Basis}.
    Also: every mesh has the "Col" colour attribute or none does (Three.js mergeGeometries needs
    the same attributes on every part).
    """
    errors = []
    names = {o.name for o in objs}
    for n in required_nodes:
        if n not in names:
            errors.append(f"Required node: '{n}' missing (runtime getObjectByName)")
    meshes = [o for o in objs if o.type == 'MESH']
    mats = []
    for o in meshes:
        for m in o.data.materials:
            if m is not None and m.name not in mats:
                mats.append(m.name)
    for n in required_materials:
        if n not in mats:
            errors.append(f"Required material: '{n}' missing (runtime matches material.name)")
    if max_materials is not None and len(mats) > max_materials:
        errors.append(f"Materials: {len(mats)} > cap {max_materials}")
    if smooth:
        for o in meshes:
            if len(o.data.polygons) and not any(p.use_smooth for p in o.data.polygons):
                errors.append(f"Normals: {o.name} is flat-shaded only (smooth_by_angle not applied)")
            elif len(o.data.polygons) and o.data.attributes.get("sharp_edge") is None:
                errors.append(f"Normals: {o.name} smooth without sharp edges (box faces would bulge)")
    with_col = [o.name for o in meshes if o.data.color_attributes.get("Col") is not None]
    if with_col and len(with_col) != len(meshes):
        errors.append(f"Vertex color: only {len(with_col)}/{len(meshes)} meshes have 'Col' "
                      f"(missing: {', '.join(o.name for o in meshes if o.name not in with_col)})")
    for n, count in (shape_keys or {}).items():
        o = bpy.data.objects.get(n)
        keys = o.data.shape_keys.key_blocks if o is not None and o.data.shape_keys else []
        if len(keys) - 1 != count:
            errors.append(f"Shape keys: {n} has {max(len(keys) - 1, 0)} != {count}")
    total = sum(triangle_count(o) for o in meshes)
    if max_total_tris is not None and total > max_total_tris:
        errors.append(f"Polygon budget: export total {total} tris > {max_total_tris}")
    print(f"[validate] export: {len(meshes)} meshes, {total} tris, {len(mats)} materials"
          f"{f' (cap {max_materials})' if max_materials is not None else ''}, "
          f"vertex color {len(with_col)}/{len(meshes)}, required nodes {len(required_nodes)} ok"
          if not errors else "[validate] export checks failed")
    return errors

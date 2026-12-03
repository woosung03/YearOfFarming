"""Blender-side validation, run before export so bad geometry never reaches Unity.

Covers: polygon budget, expected real-world scale (bounding box), expected
origin location, and naming. Unity-side import/integration validation (scale
after FBX import, material/collider/prefab wiring) is a separate, later step -
see the pipeline plan's section 10/11 split.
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
            f"Naming: '{obj.name}' is not PascalCase / PascalCase_Part format"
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

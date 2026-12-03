"""Origin/transform helpers enforcing the project's Blender->Unity pivot convention.

Convention (see house-rules-golden-volcano plan, section 7): an object's origin
must sit at the point that should coincide with the player's HandSocket when
held (e.g. an umbrella's handle grip, a pillow's geometric center) - not
Blender's default bounding-box center.
"""
import bpy


def set_origin_to_world_point(obj, point):
    """Move obj's origin to a world-space point without moving its geometry."""
    cursor = bpy.context.scene.cursor
    original_cursor_loc = cursor.location.copy()
    try:
        cursor.location = point
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
        obj.select_set(False)
    finally:
        cursor.location = original_cursor_loc


def set_origin_to_bounds_center(obj):
    """Recenter obj's mesh data on its own bounding-box center, leaving
    obj.location at (0,0,0) - the invariant every generator script's
    validate_object(expected_origin=(0,0,0)) call and the exported FBX's root
    transform both rely on. For symmetric objects with no single natural grip
    point (e.g. a plush toy, a scattered block stack) - the same "geometric
    center" pivot Pillow/PencilCase use, but computed from the actual mesh
    instead of requiring the caller to hand-place geometry so it's already
    centered.

    Internally this is origin_set(ORIGIN_GEOMETRY, BOUNDS) - which moves
    obj.location to the bounds-center world point - immediately followed by
    apply_all_transforms() to bake that location back into the mesh and reset
    obj.location to (0,0,0).
    """
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.origin_set(type='ORIGIN_GEOMETRY', center='BOUNDS')
    obj.select_set(False)
    apply_all_transforms(obj)


def apply_all_transforms(obj):
    """Bake location/rotation/scale into the mesh so the exported object has an
    identity transform (required so Unity-side local offsets like holdLocalOffset
    behave predictably)."""
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)

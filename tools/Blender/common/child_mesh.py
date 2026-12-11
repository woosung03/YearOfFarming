"""Separately-exported child mesh objects (batch 2026-11-06h wt-c).

Some installations need one part the game moves or recolours on its own:
the screen net's gauze (transparent material swapped in at runtime, wobbles
when locusts press on it), the electric fence wires (HP tint), the alarm
bell (swings when it rings). Those parts are built into their own bmesh and
become a child object of the main object, so Unity gets a child Transform
named exactly `name`.

Same parenting rule as generator.add_empty_child (Muzzle empties): child is
parented to the root object (root sits at the origin with identity transform)
and the standard export is kept - list the child in run_generator(...,
export_names=[root, child...]).

The child's object origin = `pivot` (build space): mesh vertices are stored
relative to it, so the Unity child Transform position = pivot - e.g. the
bell's hinge, so rotating that Transform swings the bell about its axle.
"""
import bmesh
import bpy
from mathutils import Vector

from . import materials as materials_mod
from . import overlap as overlap_mod


def finalize_child(bm, name, preview_materials, parent, pivot=(0.0, 0.0, 0.0), sort_verts=True):
    """bmesh (built in build space) -> object `name` parented to `parent`,
    origin at `pivot`. preview_materials = [(name, rgba)] in material-index order."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    from .generator import orient_islands
    orient_islands(bm)
    overlap_mod.resolve_and_log(bm, name)   # coplanar same-facing faces -> push the small part out (z-fight)
    offset = Vector(pivot)
    for v in bm.verts:
        v.co -= offset
    from .generator import canonical_order
    canonical_order(bm, sort_verts)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    for mat_name, rgba in preview_materials:
        mesh.materials.append(materials_mod.get_or_create_flat_material(mat_name, rgba))
    obj.parent = parent
    obj.location = offset
    bpy.context.view_layer.update()
    if obj.name != name:
        raise ValueError(f"finalize_child: name '{name}' already taken (got '{obj.name}')")
    return obj


def world_bounds(obj):
    """(min, max) world-space corners of obj's mesh vertices."""
    bpy.context.view_layer.update()
    pts = [obj.matrix_world @ v.co for v in obj.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi

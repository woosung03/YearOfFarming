"""Shared generator harness.

Every generator repeated the same skeleton: clear_scene(), a finalize() that
builds one object + appends preview material(s), a validate_and_report(), and a
main() that chains ensure_metric_units -> clear_scene -> build -> validate ->
export_glb. This module owns that skeleton so a generator shrinks to:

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
from . import shading as shading_mod
from . import thumbs as thumbs_mod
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


def orient_islands(bm):
    """recalc_face_normals can leave a closed part inside-out (m11_oldcrop ear cone, batch 7):
    flip every closed island whose signed volume is negative. Open sheets (leaves) are left as
    they are. Returns the number of flipped islands. Batch 7 wt-c: the AO bake (common/shading.py)
    treats a back face as "inside another part", so inside-out parts would bake dark."""
    seen = set()
    flipped = 0
    for f0 in bm.faces:
        if f0 in seen:
            continue
        island, stack = [], [f0]
        seen.add(f0)
        while stack:
            f = stack.pop()
            island.append(f)
            for e in f.edges:
                for g in e.link_faces:
                    if g not in seen:
                        seen.add(g)
                        stack.append(g)
        closed = all(len(e.link_faces) == 2 for f in island for e in f.edges)
        if not closed:
            continue
        vol = 0.0
        for f in island:
            vs = [v.co for v in f.verts]
            for i in range(1, len(vs) - 1):
                vol += vs[0].dot(vs[i].cross(vs[i + 1]))
        if vol < 0.0:
            bmesh.ops.reverse_faces(bm, faces=island)
            flipped += 1
    return flipped


def canonical_order(bm, sort_verts=True):
    """Fix edge/face order and each face's first loop so a rebuild writes the same bytes.

    bmesh.ops.bevel hands back new faces in hash (memory address) order, so two
    runs of the same generator give the same faces in a different order and with
    another first loop -> different glb bytes, triangles and vertex splits.
    Verts are sorted by rounded position too (bevel can also shuffle them);
    pass sort_verts=False where a generator addresses vertices by index after
    finalize (m03_sprout shape keys + midrib sharp pairs - built without bevel,
    so its order is already stable).
    """
    def key_co(co):
        return (round(co.z, 5), round(co.y, 5), round(co.x, 5))

    def sort_by(seq, key):
        # BMElemSeq.sort() wants a number -> rank the elements by `key` first.
        rank = {e: i for i, e in enumerate(sorted(seq, key=key))}
        seq.sort(key=lambda e: rank[e])
        seq.index_update()

    bm.verts.index_update()
    bm.edges.index_update()
    bm.faces.index_update()
    if sort_verts:
        # ties (touching parts share a position): neighbours' positions, then
        # linked materials decide before the (unstable) creation index does
        sort_by(bm.verts, lambda v: (key_co(v.co),
                                     tuple(sorted(key_co(e.other_vert(v).co) for e in v.link_edges)),
                                     tuple(sorted(f.material_index for f in v.link_faces)),
                                     v.index))
    sort_by(bm.edges, lambda e: tuple(sorted(v.index for v in e.verts)))
    # Loop start: n-gons are fanned/polyfilled from their first loop at export,
    # so a face that starts at another vertex gives other triangles. Re-make
    # each face so it starts at its lowest vertex index (same winding).
    loop_layers = [lay for kind in ("uv", "color", "float_color", "int", "float")
                   for lay in getattr(bm.loops.layers, kind).values()]
    face_layers = [lay for kind in ("int", "float", "bool")
                   for lay in getattr(bm.faces.layers, kind, {}).values()]

    def loop_value(x):
        if hasattr(x, "uv"):
            return tuple(x.uv)
        return tuple(x) if hasattr(x, "__len__") else x
    for f in list(bm.faces):
        vs = [l.vert for l in f.loops]
        k = min(range(len(vs)), key=lambda i: vs[i].index)
        if k == 0:
            continue
        data = {l.vert: [loop_value(l[lay]) for lay in loop_layers] for l in f.loops}
        mat, smooth = f.material_index, f.smooth
        fvals = [f[lay] for lay in face_layers]
        bm.faces.remove(f)          # remove first: faces.new() refuses a duplicate
        nf = bm.faces.new(vs[k:] + vs[:k])
        nf.material_index, nf.smooth = mat, smooth
        for lay, val in zip(face_layers, fvals):
            nf[lay] = val
        for l in nf.loops:
            for lay, val in zip(loop_layers, data[l.vert]):
                if hasattr(l[lay], "uv"):
                    l[lay].uv = val
                else:
                    l[lay] = val
    bm.faces.index_update()
    sort_by(bm.faces, lambda f: (f.material_index, tuple(sorted(v.index for v in f.verts)), f.index))


def finalize_single(bm, name, preview_materials, sort_verts=True):
    """Convert `bm` to one linked object named `name` and append its preview
    materials.

    preview_materials: list of (material_name, rgba) tuples in material-index
    order. These are Blender-viewport-only placeholders (see common/materials.py)
    - exported to glb as MeshStandardMaterial base colors.
    """
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    orient_islands(bm)
    overlap_mod.resolve_and_log(bm, name)   # coplanar same-facing faces -> push the small part out (z-fight)
    canonical_order(bm, sort_verts)

    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    for mat_name, rgba in preview_materials:
        mesh.materials.append(materials_mod.get_or_create_flat_material(mat_name, rgba))

    return obj


def quantize_positions(meshes, step=1e-6):
    """Snap vertex (and shape key) positions to a 1e-6 m grid.

    Some steps (overlap push-out, parallel mesh evaluation) leave ~1e-9 float
    noise that differs run to run -> different glb bytes for the same model.
    1 micrometre is far below anything visible.
    """
    for o in meshes:
        me = o.data
        n = len(me.vertices)
        co = [0.0] * (n * 3)
        me.vertices.foreach_get("co", co)
        me.vertices.foreach_set("co", [round(c / step) * step for c in co])
        if me.shape_keys:
            for kb in me.shape_keys.key_blocks:
                kco = [0.0] * (n * 3)
                kb.data.foreach_get("co", kco)
                kb.data.foreach_set("co", [round(c / step) * step for c in kco])
        me.update()


def run_generator(item, build_fn, *, expected_dims, max_tris=150,
                  expected_origin=(0.0, 0.0, 0.0), dim_tolerance=0.01,
                  origin_tolerance=0.001, sane_dims=None, state=None,
                  export_names=None, empties=None, vertex_tint=False,
                  smooth_angle=shading_mod.SMOOTH_ANGLE, ao=False, ao_opts=None,
                  required_nodes=(), required_materials=(), max_materials=None,
                  shape_keys=None, max_total_tris=None, morph_normals=False,
                  smooth_overrides=None):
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
    state: optional export-filename suffix (<Item>_<state>.glb) for multi-state
        items - does not affect the object name.
    export_names: object names to export (defaults to just the returned object) -
        for a multi-object glb (e.g. barn parts found by name at runtime).
    empties: optional list of (name, (x, y, z)) - empty child objects parented
        to the returned object at those build-space points (e.g. "Muzzle" =
        muzzle tip) -> glTF child nodes (Object3D) the runtime finds by
        name. Not counted in the bounding box.
    vertex_tint: legacy per-face grayscale jitter (common/vertex_tint.py, own
        "Tint" attribute). Not exported any more - use ao_opts={"tint": a} (one "Col").
    --- batch 7 wt-c (common/shading.py, validate.validate_export, common/thumbs.py) ---
    smooth_angle: smooth-by-angle on every exported mesh (None = flat as before).
    smooth_overrides: {object name: angle or fn(obj) -> sharp edge count} for single parts
        (m03_sprout: round stem + sharp leaf midrib).
    ao: bake "Col" (AO + ground contact [+ tint]) on every exported mesh -> glb COLOR_0
        -> Three.js material.vertexColors. ao_opts = shading.bake_vertex_color kwargs
        (optional=[part names that never occlude others], ground, strength, tint ...).
        Off = no colour attribute at all (no COLOR_0) - e.g. m03_seed, whose stages copy
        the sprout geometry without the colour attribute.
    required_nodes / required_materials / max_materials / shape_keys / max_total_tris:
        validate_export (names the runtime looks up must survive a rebuild).
    morph_normals: export Shape Key normals too (open leaves light correctly).
    Thumbnail: YEAROFFARMING_THUMB=1 -> tools/Blender/out/thumbs/<item>.png after export.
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
    for empty_name, location in (empties or []):
        names.append(add_empty_child(obj, empty_name, location).name)
    if empties:
        print(f"[validate] empties: {', '.join(n for n, _ in empties)}")

    objs = [bpy.data.objects[n] for n in names if bpy.data.objects.get(n) is not None]
    meshes = [o for o in objs if o.type == 'MESH']
    quantize_positions(meshes)
    if smooth_angle is not None:
        sharp = 0
        for o in meshes:
            ov = (smooth_overrides or {}).get(o.name, smooth_angle)
            sharp += ov(o) if callable(ov) else shading_mod.smooth_by_angle(o, ov)
        print(f"[validate] smooth by angle {smooth_angle:g} deg: {len(meshes)} meshes, {sharp} sharp edges")
    if ao:
        stats = shading_mod.bake_vertex_color(meshes, **(ao_opts or {}))
        lo = min(v[0] for v in stats.values())
        mean = sum(v[1] for v in stats.values()) / len(stats)
        print(f"[validate] vertex color 'Col' (AO): {len(stats)} meshes, min {lo:.2f} mean {mean:.2f}")
    elif not vertex_tint:
        shading_mod.clear_vertex_color(meshes)
    validate_mod.run_or_fail(validate_mod.validate_export(
        objs, required_nodes=required_nodes, required_materials=required_materials,
        max_materials=max_materials, smooth=smooth_angle is not None, shape_keys=shape_keys,
        max_total_tris=max_total_tris))

    filename = naming_mod.export_filename(item, state)
    export_mod.export_glb(names, filename, morph_normals=morph_normals)
    if thumbs_mod.enabled():
        thumbs_mod.render(names, filename.rsplit(".", 1)[0])
    return obj


def add_empty_child(parent, name, location):
    """Empty object `name` parented to `parent` at build-space `location`
    (parent sits at the origin with identity transform, so local = world).
    Exported as a glTF node -> a child Object3D in Three.js."""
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

"""Shared bmesh geometry helpers for House Rules Blender generator scripts.

Generator scripts build a single bmesh per exported object by calling add_box(),
add_cylinder(), etc. repeatedly, then convert it to one mesh/object. Keeping
everything in one bmesh keeps exported items as a single clean object per the
project's naming convention (see naming.py). Primitives are simply placed
overlapping each other (no boolean union) - the same kit-bashing approach
CalibrationCube uses for its marker nubs - since the joints end up hidden
inside the overlap.
"""
import bmesh
from mathutils import Euler, Vector

from . import materials as _materials


def add_box(bm, size, location=(0.0, 0.0, 0.0)):
    """Add a box of world-space full size (sx, sy, sz) centered at location into bm.

    Returns the list of newly created BMVerts.
    """
    sx, sy, sz = size
    lx, ly, lz = location

    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret['verts']
    for v in verts:
        v.co.x = v.co.x * sx + lx
        v.co.y = v.co.y * sy + ly
        v.co.z = v.co.z * sz + lz
    return verts


def add_four_legs(bm, *, leg_size, offset_x, offset_y, height, center_z, material_index):
    """Four square-cross-section legs, one at each (+-offset_x, +-offset_y), each
    `leg_size` wide on X and Y, `height` tall, centered vertically at `center_z`.

    This is the kit-bashed 4-leg loop Table / Chair / NightStand / Desk /
    DiningTable / DiningChair all repeated verbatim (nested `for sx in (-1, 1):
    for sy in (-1, 1):`), with the same per-leg material_index assignment. Legs
    are created -X-Y, -X+Y, +X-Y, +X+Y in that order, matching the old loops so
    exported vertex order is unchanged. Returns the flat list of all BMVerts.
    """
    all_verts = []
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            verts = add_box(
                bm, (leg_size, leg_size, height),
                location=(sx * offset_x, sy * offset_y, center_z),
            )
            _materials.set_material_index(verts, material_index)
            all_verts.extend(verts)
    return all_verts


def add_box_rotated(bm, size, location=(0.0, 0.0, 0.0), euler=(0.0, 0.0, 0.0)):
    """Like add_box(), but rotates the box about its own center (Blender-convention
    XYZ Euler, radians) before placing it at location. Used for tilted kit-bashed
    details a plain axis-aligned add_box() can't produce - a draped blanket corner,
    crossed shoelaces, a fanned tissue sheet (2026-08-27 recognizability pass, see
    Assets/Docs/AssetPipeline.md). Returns the list of newly created BMVerts.
    """
    sx, sy, sz = size
    rot = Euler(euler, 'XYZ').to_matrix()
    loc = Vector(location)

    ret = bmesh.ops.create_cube(bm, size=1.0)
    verts = ret['verts']
    for v in verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        v.co = rot @ v.co + loc
    return verts


def add_cylinder(bm, radius1, radius2, depth, location=(0.0, 0.0, 0.0), segments=8, cap_ends=True):
    """Add a Z-axis-aligned cylinder/cone frustum (radius1 at the -Z end,
    radius2 at the +Z end) centered at location into bm. Pass radius2=0 for a
    point-tipped cone. Returns the list of newly created BMVerts.
    """
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segments,
        radius1=radius1,
        radius2=radius2,
        depth=depth,
    )
    verts = ret['verts']
    loc = Vector(location)
    for v in verts:
        v.co += loc
    return verts


def add_sphere(bm, radius, location=(0.0, 0.0, 0.0), subdivisions=2):
    """Add an icosphere of the given radius centered at location into bm.
    Low subdivision counts (the default 2 gives 80 tris) intentionally keep
    facets visible for a low-poly look rather than approximating a smooth
    round shape. Returns the list of newly created BMVerts.
    """
    ret = bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius)
    verts = ret['verts']
    loc = Vector(location)
    for v in verts:
        v.co += loc
    return verts


def add_uv_sphere(bm, radius, location=(0.0, 0.0, 0.0), u_segments=12, v_segments=8):
    """Add a UV sphere (longitude/latitude rings, not an icosphere) of the
    given radius centered at location into bm. Unlike add_sphere()'s icosphere
    - whose tri count only jumps by ~4x per subdivision level - u_segments and
    v_segments scale tri count ~linearly, so this is the one to reach for when
    a specific polygon-count target matters (see the 2026-08-27 poly-doubling
    pass note in Assets/Docs/AssetPipeline.md). Returns the list of newly
    created BMVerts.
    """
    ret = bmesh.ops.create_uvsphere(bm, u_segments=u_segments, v_segments=v_segments, radius=radius)
    verts = ret['verts']
    loc = Vector(location)
    for v in verts:
        v.co += loc
    return verts


def poke_added_faces(bm, verts, offset=0.0):
    """Poke just the faces touching verts (the list add_box()/add_cylinder()
    etc. just returned) - the same face-gathering pattern
    common/materials.py's set_material_index() uses, so it's safe to call
    right after a single add_*() call even inside a bmesh shared with other
    primitives. Use this instead of poke_faces(bm, bm.faces, ...) whenever an
    item mixes box/cylinder parts with sphere or n-gon-cap parts, since poking
    those would overshoot a "double the tris" target (see poke_faces's
    docstring) - see the 2026-08-27 poly-doubling pass note in
    Assets/Docs/AssetPipeline.md.
    """
    faces = set()
    for v in verts:
        faces.update(v.link_faces)
    poke_faces(bm, list(faces), offset=offset)


def bevel_added_edges(bm, verts, offset, material_index, segments=2):
    """Bevel just the edges among verts (the list add_box()/add_cylinder() etc.
    just returned) - the same scoped-selection pattern poke_added_faces() uses
    (gather from link_edges instead of link_faces), so it's safe to call right
    after a single add_*() call even inside a bmesh shared with other
    primitives. material_index is required (not inferred) because
    bmesh.ops.bevel()'s own material inheritance is incomplete - corner "vmesh"
    faces it creates at beveled vertices come back at material_index 0
    regardless of the source geometry's material, empirically verified while
    building this helper - passing material explicitly is the only way to get
    a uniform result, so call this with the same index just passed to
    materials_mod.set_material_index(verts, ...) on the same verts. Rounds a
    box/cylinder's sharp edges into a soft chamfer - real cardboard/rubber/
    fabric edges are essentially never perfectly sharp - see the 2026-08-27
    second polish pass note in Assets/Docs/AssetPipeline.md.
    """
    edges = set()
    for v in verts:
        edges.update(v.link_edges)
    bm.edges.index_update()   # batch 7: stable order (a set iterates by memory address -> glb changed every rebuild)
    bmesh.ops.bevel(bm, geom=sorted(edges, key=lambda e: e.index), offset=offset, segments=segments,
                    affect='EDGES', material=material_index)


def poke_faces(bm, faces, offset=0.0):
    """Poke each face in faces: add a center vertex and fan it into triangles.
    For a quad face this exactly doubles that face's triangle count (2 tris ->
    4), which is what makes it the go-to move for doubling a pure-box item's
    polygon count precisely (see the 2026-08-27 poly-doubling pass note in
    Assets/Docs/AssetPipeline.md) - for faces with more sides the multiplier
    is smaller (a triangulated n-gon has n-2 tris, poke gives n), so it's most
    useful on box/cylinder-side geometry rather than caps or icosphere faces.
    A nonzero offset pushes each new center vertex out along its face normal,
    turning the poke from invisible (same flat surface, just re-triangulated)
    into a visible soft bulge per face - e.g. a puffy/quilted look on fabric.
    """
    bmesh.ops.poke(bm, faces=faces, offset=offset)


def add_cylinder_between(bm, radius1, radius2, start, end, segments=8, cap_ends=True):
    """Add a cylinder/cone frustum spanning two arbitrary world-space points
    (radius1 at start, radius2 at end) into bm. Used for geometry that isn't
    Z-axis-aligned, e.g. a curved handle built from a chain of short segments,
    or spokes radiating out from a hub. Returns the list of newly created BMVerts.
    """
    start = Vector(start)
    end = Vector(end)
    direction = end - start
    length = direction.length
    if length < 1e-9:
        raise ValueError("add_cylinder_between: start and end are coincident")

    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=cap_ends,
        cap_tris=False,
        segments=segments,
        radius1=radius1,
        radius2=radius2,
        depth=length,
    )
    verts = ret['verts']
    rot = direction.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    mid = (start + end) * 0.5
    matrix = rot
    matrix.translation = mid
    for v in verts:
        v.co = matrix @ v.co
    return verts


def add_prism(bm, profile, axis, start, end):
    """Extrude a convex 2D polygon `profile` along a world axis from `start` to
    `end` (an n-sided prism: two n-gon caps + n side quads). Used for gable /
    gambrel wall ends and sloped roof plates whose exact outer edges matter for
    the bounding box (add_box_rotated would push corners out by the thickness).

    axis = 'x': profile points are (y, z), extruded along X.
    axis = 'y': profile points are (x, z), extruded along Y.
    Returns the list of newly created BMVerts.
    """
    def co(u, v, w):
        return (w, u, v) if axis == 'x' else (u, w, v)

    a = [bm.verts.new(co(u, v, start)) for u, v in profile]
    b = [bm.verts.new(co(u, v, end)) for u, v in profile]
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    n = len(profile)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return a + b

"""Coplanar overlapping faces (z-fighting) - find and fix (batch 37 wt-g, 2026-11-20).

Kit-bashed generators drop primitives into one bmesh without booleans
(common/geo.py). When two parts end up with faces in the SAME plane, facing the
SAME way and covering the same area (two boxes with the same top height, a trim
box flush with the plank side, a duplicated part), the GPU depth test cannot
pick a winner: the colour flickers between the two faces as the camera moves.

Find (export_fbx runs it on every FBX - see report()):
    find_overlaps(objects) -> list of Overlap
      same-facing pairs = z-fight ("[validate] overlap N" - must be 0 to merge)
      opposite-facing pairs = back-to-back faces (two parts glued face to face,
      double-sided leaves) - hidden behind solid geometry, listed only as info.
    Pairs are checked inside one exported object hierarchy (root + children) -
    separate roots in one FBX (Corn stages, LODs) are never drawn together.
    Skipped: mutually exclusive state children (EXCLUSIVE_GROUPS), and for models
    standing on z = 0 with nothing below, down-facing faces on z = 0 (under the terrain).

Fix (automatic - no hand-tuned offsets in generators):
    resolve_coplanar(bm)    - finalize_single / finalize_child, one bmesh: grows the
                              smaller island (connected part) of every pair by
                              0.2 % of the model diagonal (OUT_MIN..OUT_MAX), so the
                              detail wins. A face on the outer bbox can't grow, so
                              the bigger part is pulled in instead - bbox/origin keep.
    resolve_objects(objs)   - export_fbx: the same between root and child meshes
                              (the child side moves), inside the hierarchy bbox.
    push_out(verts, offset) - by hand in a generator, for anything left over.
"""
import math
from collections import defaultdict

from mathutils import Vector

OUT = 0.002            # m - default push_out offset
OUT_MIN, OUT_MAX = 0.001, 0.004   # resolve_coplanar: offset = 0.2 % of the model diagonal, clamped (hand tool ~1 mm, barn 4 mm)
PLANE_EPS = 0.0003     # m - faces closer than this count as coplanar (well under OUT_MIN, so a moved part never lands "coplanar" again)
NORMAL_DOT = 0.9995    # ~1.8 deg
MIN_AREA = 2e-6        # m^2 - smaller overlaps (edge/vertex contact, slivers) are ignored
_NQ = 20.0             # normal bucket resolution

# Children never drawn together (Core ToolFill / common/fill_parts.py names).
EXCLUSIVE_GROUPS = (
    ("Bolt", "BoltOpen"),
    ("Fill", "Empty"),
    ("Fuel_*", "FuelEmpty"),
    ("Round_*", "BoltOpen"),
    ("Upper", "Collapsed"),          # warehouse.py: Upper hidden when the barn collapses
    ("Body_LOD0", "Body_LOD1"),      # factory_lod.py: LODGroup levels of one factory (batch 55 wt-h)
)


class Overlap:
    __slots__ = ("same", "area", "center", "a", "b")

    def __init__(self, same, area, center, a, b):
        self.same, self.area, self.center, self.a, self.b = same, area, center, a, b

    def describe(self):
        c = self.center
        return (f"{self.a} <-> {self.b} area {self.area * 1e4:.2f} cm2 "
                f"at ({c.x:.3f}, {c.y:.3f}, {c.z:.3f})")


# ------------------------------------------------------------------ geometry --

def _basis(n):
    a = Vector((1.0, 0.0, 0.0)) if abs(n.x) < 0.9 else Vector((0.0, 1.0, 0.0))
    u = n.cross(a).normalized()
    return u, n.cross(u)


def _area2(poly):
    s = 0.0
    for i in range(len(poly)):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % len(poly)]
        s += x0 * y1 - x1 * y0
    return 0.5 * s


def _ccw(poly):
    return poly if _area2(poly) >= 0.0 else list(reversed(poly))


def _clip(subject, clipper):
    """Sutherland-Hodgman: subject polygon clipped by a convex CCW clipper (2D)."""
    out = subject
    n = len(clipper)
    for i in range(n):
        if not out:
            break
        ax, ay = clipper[i]
        bx, by = clipper[(i + 1) % n]
        inp, out = out, []

        def side(p):
            return (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax)

        for j in range(len(inp)):
            p, q = inp[j], inp[(j + 1) % len(inp)]
            sp, sq = side(p), side(q)
            if sp >= 0.0:
                out.append(p)
            if (sp >= 0.0) != (sq >= 0.0):
                t = sp / (sp - sq)
                out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def _tri_overlap(ta, tb):
    """Overlap area + 2D centroid of two triangles (lists of 2D points)."""
    poly = _clip(_ccw(ta), _ccw(tb))
    if len(poly) < 3:
        return 0.0, None
    a = abs(_area2(poly))
    cx = sum(p[0] for p in poly) / len(poly)
    cy = sum(p[1] for p in poly) / len(poly)
    return a, (cx, cy)


class _Face:
    __slots__ = ("key", "label", "island", "normal", "d", "tris", "lo", "hi", "area")


def _faces_from_tris(items, ground=False):
    """items = iterable of (label, island_id, [triangles as 3 world Vectors], normal) per face.
    ground=True: the model stands on z = 0 with nothing below it -> down-facing faces lying on
    z = 0 are under the terrain and never drawn; they are left out."""
    faces = []
    for label, island, tris, normal in items:
        if normal.length < 1e-9 or not tris:
            continue
        n = normal.normalized()
        f = _Face()
        f.label, f.island, f.normal, f.tris = label, island, n, tris
        p0 = tris[0][0]
        f.d = n.dot(p0)
        pts = [p for t in tris for p in t]
        f.lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        f.hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        f.area = sum(((t[1] - t[0]).cross(t[2] - t[0])).length * 0.5 for t in tris)
        if f.area < MIN_AREA * 0.5:
            continue
        if ground and n.z < -0.999 and abs(f.hi.z) < PLANE_EPS:
            continue
        # canonical (sign-free) plane key
        cn, cd = (n, f.d)
        for comp in (n.x, n.y, n.z):
            if abs(comp) > 1e-6:
                if comp < 0.0:
                    cn, cd = -n, -f.d
                break
        f.key = (round(cn.x * _NQ), round(cn.y * _NQ), round(cn.z * _NQ), math.floor(cd / (PLANE_EPS * 2.0)))
        faces.append((f, cn, cd))
    return faces


def _pairs(faces, skip=None):
    """Yield (fa, fb, same_facing, area, center) for coplanar overlapping faces."""
    buckets = defaultdict(list)
    for i, (f, _, _) in enumerate(faces):
        buckets[f.key].append(i)
    seen = set()
    for i, (fa, cna, cda) in enumerate(faces):
        kx, ky, kz, kd = fa.key
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for dd in (-1, 0, 1):
                        for j in buckets.get((kx + dx, ky + dy, kz + dz, kd + dd), ()):
                            if j <= i or (i, j) in seen:
                                continue
                            seen.add((i, j))
                            fb, cnb, cdb = faces[j]
                            if skip is not None and skip(fa, fb):
                                continue
                            if cna.dot(cnb) < NORMAL_DOT or abs(cda - cdb) > PLANE_EPS:
                                continue
                            if any(fa.hi[k] < fb.lo[k] - PLANE_EPS or fb.hi[k] < fa.lo[k] - PLANE_EPS for k in range(3)):
                                continue
                            u, v = _basis(cna)
                            area, cx, cy, wsum = 0.0, 0.0, 0.0, 0.0
                            for ta in fa.tris:
                                a2 = [(p.dot(u), p.dot(v)) for p in ta]
                                for tb in fb.tris:
                                    b2 = [(p.dot(u), p.dot(v)) for p in tb]
                                    a, c = _tri_overlap(a2, b2)
                                    if a > 0.0:
                                        area += a
                                        cx += c[0] * a
                                        cy += c[1] * a
                            if area < MIN_AREA:
                                continue
                            center = u * (cx / area) + v * (cy / area) + cna * cda
                            yield fa, fb, fa.normal.dot(fb.normal) > 0.0, area, center


# ------------------------------------------------------------- find (export) --

def _on_ground(min_z):
    """Origin = ground and nothing below it (installations, buildings, props)."""
    return abs(min_z) < 1e-4


def _excluded(name_a, name_b):
    def match(name, pat):
        return name.startswith(pat[:-1]) if pat.endswith("*") else name == pat
    for g0, g1 in EXCLUSIVE_GROUPS:
        if (match(name_a, g0) and match(name_b, g1)) or (match(name_a, g1) and match(name_b, g0)):
            return True
    return False


def _root(obj, names):
    while obj.parent is not None and obj.parent.name in names:
        obj = obj.parent
    return obj


def _object_faces(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()
    mw = obj.matrix_world
    nm = mw.to_3x3().inverted_safe().transposed()
    verts = [mw @ v.co for v in mesh.vertices]
    tris_by_poly = defaultdict(list)
    for lt in mesh.loop_triangles:
        tris_by_poly[lt.polygon_index].append([verts[i] for i in lt.vertices])
    slots = [s.material.name if s.material else "?" for s in obj.material_slots]
    for poly in mesh.polygons:
        mat = slots[poly.material_index] if poly.material_index < len(slots) else "?"
        yield (f"{obj.name}[{mat}]", obj.name, tris_by_poly.get(poly.index, []), nm @ poly.normal)


def find_overlaps(objects):
    """objects = mesh objects of one FBX. Returns [Overlap] (same-facing first)."""
    names = {o.name for o in objects}
    groups = defaultdict(list)
    for o in objects:
        if o.type == 'MESH':
            groups[_root(o, names).name].append(o)
    found = []
    for members in groups.values():
        items = []
        for o in members:
            items.extend(_object_faces(o))
        min_z = min((p.z for _l, _i, tris, _n in items for t in tris for p in t), default=0.0)
        faces = _faces_from_tris(items, ground=_on_ground(min_z))
        for fa, fb, same, area, center in _pairs(faces, skip=lambda a, b: _excluded(a.island, b.island)):
            found.append(Overlap(same, area, center, fa.label, fb.label))
    found.sort(key=lambda o: (not o.same, -o.area))
    return found


def report(objects, filename, limit=8):
    """Print the [validate] overlap lines for one FBX. Returns the same-facing count."""
    found = find_overlaps(objects)
    same = [o for o in found if o.same]
    back = len(found) - len(same)
    if same:
        print(f"[validate] overlap {len(same)} coplanar same-facing face pairs (z-fight) in {filename}")
        for o in same[:limit]:
            print(f"[validate] overlap   {o.describe()}")
        if len(same) > limit:
            print(f"[validate] overlap   ... {len(same) - limit} more")
    else:
        print(f"[validate] overlap 0 in {filename}" + (f" (back-to-back {back}, hidden)" if back else ""))
    return len(same)


# ------------------------------------------------------------ fix (generators) --

def _island_of(bm):
    """face -> island id (connected through shared vertices)."""
    island = {}
    vid = {}
    nid = 0
    for f in bm.faces:
        if f in island:
            continue
        stack = [f]
        island[f] = nid
        while stack:
            g = stack.pop()
            for v in g.verts:
                if v in vid:
                    continue
                vid[v] = nid
                for h in v.link_faces:
                    if h not in island:
                        island[h] = nid
                        stack.append(h)
        nid += 1
    return island


def push_out(verts, offset=OUT, keep_bounds=None, release=()):
    """Move the part made of `verts` (one add_*() result) out along its face
    normals by `offset` (negative = in). Each face plane moves by exactly
    `offset` at box corners (even thickness). keep_bounds = (lo, hi) Vectors:
    a vertex coordinate lying on that bound is not moved off it (outer bbox
    and the z = 0 base stay put) - except the (axis, side) bounds in `release`
    (side 0 = lo, 1 = hi)."""
    moves = []
    for v in verts:
        normals = []
        for f in v.link_faces:
            n = f.normal
            if n.length > 1e-9 and all(abs(n.dot(m)) < 0.999 for m in normals):
                normals.append(n.normalized())
        if not normals:
            continue
        # displacement d with d . n_i = offset for every distinct face plane at the vertex
        if len(normals) == 1:
            d = normals[0] * offset
        elif len(normals) == 2:
            n0, n1 = normals
            d = (n0 + n1) * (offset / (1.0 + n0.dot(n1)))
        else:
            d = _solve3(normals[:3], offset)
        if d.length > abs(offset) * 4.0:          # sharp spike vertex - don't shoot it out
            d = d.normalized() * abs(offset) * 4.0
        moves.append((v, d))
    for v, d in moves:
        co = v.co + d
        if keep_bounds is not None:
            lo, hi = keep_bounds
            for k in range(3):
                if (abs(v.co[k] - lo[k]) < 1e-6 and (k, 0) not in release) or                    (abs(v.co[k] - hi[k]) < 1e-6 and (k, 1) not in release):
                    co[k] = v.co[k]
                else:
                    co[k] = min(max(co[k], lo[k]), hi[k])
        v.co = co


def _solve3(ns, offset):
    from mathutils import Matrix
    m = Matrix((ns[0], ns[1], ns[2]))
    if abs(m.determinant()) < 1e-6:
        avg = (ns[0] + ns[1] + ns[2]).normalized()
        return avg * offset
    return m.inverted() @ Vector((offset, offset, offset))


def _bm_face_items(bm, island):
    bm.normal_update()
    for f in bm.faces:
        tris = []
        vs = [v.co.copy() for v in f.verts]
        for i in range(1, len(vs) - 1):
            tris.append([vs[0], vs[i], vs[i + 1]])
        yield (f, island[f], tris, f.normal.copy())


def resolve_coplanar(bm, offset=None, passes=8, keep_bounds=True):
    """Grow (or, at the outer bbox, shrink) the smaller island of every
    same-facing coplanar pair until none are left. Returns (fixed, left)."""
    if not bm.faces:
        return 0, 0
    lo = Vector((min(v.co.x for v in bm.verts), min(v.co.y for v in bm.verts), min(v.co.z for v in bm.verts)))
    hi = Vector((max(v.co.x for v in bm.verts), max(v.co.y for v in bm.verts), max(v.co.z for v in bm.verts)))
    if offset is None:
        offset = min(max((hi - lo).length * 0.002, OUT_MIN), OUT_MAX)
    bounds = (lo, hi) if keep_bounds else None
    fixed = 0
    for step in range(passes):
        # pass k moves by (k+1) x offset: two parts moved in different passes never land in one plane again
        step_offset = offset * (step + 1)
        island = _island_of(bm)
        area = defaultdict(float)
        for f in bm.faces:
            area[island[f]] += f.calc_area()
        faces = _faces_from_tris(_bm_face_items(bm, island), ground=_on_ground(lo.z))
        moves = {}                      # island -> (sign, release)
        for fa, fb, same, _a, _c in _pairs(faces):
            if not same or fa.island == fb.island:
                continue
            small, big = (fa, fb) if area[fa.island] <= area[fb.island] else (fb, fa)
            if small.island in moves or big.island in moves:
                continue                # next pass sees the moved geometry
            # the shared plane on the outer bbox: the small (detail) part can't grow
            # out of it -> pull the big part's face in instead (bbox still = detail)
            n = small.normal
            bound = None
            for k in range(3):
                if abs(n[k]) > 0.99:
                    side = 1 if n[k] > 0 else 0
                    edge = hi[k] if side else lo[k]
                    if abs(small.hi[k] - edge) < PLANE_EPS and abs(small.lo[k] - edge) < PLANE_EPS:
                        bound = (k, side)
            if bound is None or not keep_bounds:
                moves[small.island] = (1.0, ())
            else:
                moves[big.island] = (-1.0, (bound,))
        if not moves:
            break
        by_island = defaultdict(set)
        for f in bm.faces:
            if island[f] in moves:
                by_island[island[f]].update(f.verts)
        for j, (i, vs) in enumerate(sorted(by_island.items())):
            sign, release = moves[i]
            # parts moved in the same pass get slightly different amounts (else two shrunk
            # neighbours meet in one plane again)
            amount = step_offset + offset * 0.3 * (j % 4)
            push_out(list(vs), amount * sign, keep_bounds=bounds, release=release)
        fixed += len(moves)
    bm.normal_update()
    island = _island_of(bm)
    left = sum(1 for _fa, _fb, same, _a, _c in _pairs(_faces_from_tris(_bm_face_items(bm, island), ground=_on_ground(lo.z)))
               if same and _fa.island != _fb.island)
    return fixed, left


def resolve_and_log(bm, name, keep_bounds=True):
    """finalize_single / finalize_child hook: resolve_coplanar + one log line when it moved anything.
    Child meshes keep their own bbox too (keep_bounds=False grew the warehouse door leaves ~1 cm)."""
    fixed, left = resolve_coplanar(bm, keep_bounds=keep_bounds)
    if fixed or left:
        print(f"[validate] overlap fix {name}: moved {fixed} part(s), {left} pair(s) left inside one part")
    return fixed, left


def resolve_objects(objects, passes=6):
    """Same-facing coplanar pairs BETWEEN objects of one hierarchy (root vs child,
    child vs child - finalize_* only sees one bmesh). Moves the island on the child
    side (both children: the smaller one) out by the resolve_coplanar offset, inside
    the hierarchy's world bbox. Returns the number of parts moved."""
    import bmesh
    names = {o.name for o in objects}
    meshes = [o for o in objects if o.type == 'MESH']
    groups = defaultdict(list)
    for o in meshes:
        groups[_root(o, names).name].append(o)
    moved = 0
    for root_name, members in groups.items():
        if len(members) < 2:
            continue
        pts = [o.matrix_world @ v.co for o in members for v in o.data.vertices]
        if not pts:
            continue
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        offset = min(max((hi - lo).length * 0.002, OUT_MIN), OUT_MAX)
        for step in range(passes):
            bms, islands, area = {}, {}, defaultdict(float)
            items = []
            for o in members:
                bm = bmesh.new()
                bm.from_mesh(o.data)
                bm.transform(o.matrix_world)
                bm.normal_update()
                isl = _island_of(bm)
                bms[o.name], islands[o.name] = bm, isl
                for f in bm.faces:
                    area[(o.name, isl[f])] += f.calc_area()
                for f, i, tris, n in _bm_face_items(bm, isl):
                    items.append((o.name, (o.name, i), tris, n))
            faces = _faces_from_tris(items, ground=_on_ground(lo.z))
            moves = {}
            for fa, fb, same, _a, _c in _pairs(faces, skip=lambda a, b: a.island == b.island or _excluded(a.label, b.label)):
                if not same:
                    continue
                if fa.label == fb.label:            # left over / created inside one part by an earlier move
                    pick = fa if area[fa.island] <= area[fb.island] else fb
                elif fa.label == root_name:
                    pick = fb
                elif fb.label == root_name:
                    pick = fa
                else:
                    pick = fa if area[fa.island] <= area[fb.island] else fb
                other = fb if pick is fa else fa
                if pick.island in moves or other.island in moves:
                    continue
                moves[pick.island] = True
            if not moves:
                for bm in bms.values():
                    bm.free()
                break
            for o in members:
                bm = bms[o.name]
                isl = islands[o.name]
                vs = set()
                for f in bm.faces:
                    if (o.name, isl[f]) in moves:
                        vs.update(f.verts)
                if vs:
                    push_out(list(vs), offset * (step + 1), keep_bounds=(lo, hi))
                    bm.transform(o.matrix_world.inverted())
                    bm.to_mesh(o.data)
                    o.data.update()
                bm.free()
            moved += len(moves)
    if moved:
        print(f"[validate] overlap fix (between parts): moved {moved} part(s)")
    return moved

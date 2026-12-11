"""Small detail kit for machine / turret generators (batch 38 wt-f, user
2026-11-21 "포탑도 모델링 퀄리티 올려야" - 각진 상자 느낌 + 디테일 부족).

Every helper adds plain primitives into a shared bmesh (no booleans - the
same kit-bash rule as geo.py) and paints them with a material index, so a
generator can sprinkle bolts, chamfered plates, cables, vent slats and
hand rails without repeating the loops. Tri costs are in each docstring so a
generator can stay inside its budget.

Coplanar rule (common/overlap.py, batch 37): details that sit ON a surface
are sunk a little (SINK) into it, so their bottom face is hidden inside the
parent instead of lying in the same plane facing the same way.
"""
import math

import bmesh
from mathutils import Vector

from . import geo
from . import materials as materials_mod

SINK = 0.004    # how far a surface detail sinks into its parent (m)


def _p(verts, idx):
    materials_mod.set_material_index(verts, idx)
    return verts


def chamfer_box(bm, size, location, idx, bevel=0.02, euler=None):
    """Box with every edge chamfered once (12 -> 44 tris). The cheapest way to
    lose the 'raw cube' look. bevel is clamped to 40 % of the thinnest side."""
    b = min(bevel, 0.4 * min(size))
    if euler is None:
        verts = geo.add_box(bm, size, location=location)
    else:
        verts = geo.add_box_rotated(bm, size, location=location, euler=euler)
    _p(verts, idx)
    if b > 1e-4:
        geo.bevel_added_edges(bm, verts, b, idx, segments=1)
    return verts


def bolt(bm, location, axis, idx, radius=0.016, height=0.014, segments=6):
    """One hex bolt head standing on a surface: `location` = point on the
    surface, `axis` = outward normal (any vector). 6 segments = 20 tris."""
    n = Vector(axis).normalized()
    start = Vector(location) - n * SINK
    end = Vector(location) + n * height
    return _p(geo.add_cylinder_between(bm, radius, radius * 0.9, start, end, segments=segments), idx)


def bolt_ring(bm, center, radius, count, idx, normal=(0.0, 0.0, 1.0), phase=0.0,
              bolt_radius=0.016, height=0.014, segments=6):
    """`count` bolt heads on a circle (plane through `center` with `normal`),
    facing along `normal`. count x 20 tris (6 segments)."""
    n = Vector(normal).normalized()
    # two vectors spanning the plane
    ref = Vector((1.0, 0.0, 0.0)) if abs(n.x) < 0.9 else Vector((0.0, 1.0, 0.0))
    u = n.cross(ref).normalized()
    v = n.cross(u).normalized()
    c = Vector(center)
    for k in range(count):
        a = phase + 2.0 * math.pi * k / count
        p = c + (u * math.cos(a) + v * math.sin(a)) * radius
        bolt(bm, p, n, idx, radius=bolt_radius, height=height, segments=segments)


def bolt_row(bm, start, end, count, normal, idx, bolt_radius=0.014, height=0.012, segments=6):
    """`count` bolts evenly from start to end (inclusive) on a surface facing
    `normal`. count x 20 tris."""
    s, e = Vector(start), Vector(end)
    for k in range(count):
        t = 0.5 if count == 1 else k / (count - 1)
        bolt(bm, s.lerp(e, t), normal, idx, radius=bolt_radius, height=height, segments=segments)


def plate(bm, size, location, idx, bevel=0.008, euler=None):
    """Thin armour / access plate (chamfered box). Same as chamfer_box with a
    small bevel - name kept for reading generators."""
    return chamfer_box(bm, size, location, idx, bevel=bevel, euler=euler)


def cable(bm, points, idx, radius=0.018, segments=6):
    """Hose / cable through a list of points (cylinder per segment, joints
    overlap). (len(points) - 1) x ~2*segments tris (open joints capped)."""
    pts = [Vector(p) for p in points]
    for a, b in zip(pts, pts[1:]):
        _p(geo.add_cylinder_between(bm, radius, radius, a, b, segments=segments), idx)


def ring(bm, center, radius, thickness, width, idx, axis='z', segments=12):
    """Collar / band around a round part: a short cylinder of radius
    `radius + thickness` and length `width` on the given axis ('x' 'y' 'z').
    ~4*segments tris."""
    c = Vector(center)
    d = {'x': Vector((1, 0, 0)), 'y': Vector((0, 1, 0)), 'z': Vector((0, 0, 1))}[axis] * (width * 0.5)
    r = radius + thickness
    return _p(geo.add_cylinder_between(bm, r, r, c - d, c + d, segments=segments), idx)


def vent_slats(bm, center, size, count, idx, axis='x', normal='y', depth=0.02):
    """`count` slats (thin boxes) across a rectangle - an engine grille / vent.
    size = (w, h) of the vent area; slats run along `axis`, stacked along the
    remaining in-plane axis; `normal` = which axis the vent faces ('x' 'y'
    with sign handled by center). count x 12 tris."""
    w, h = size
    cx, cy, cz = center
    pitch = h / count
    for k in range(count):
        off = -h * 0.5 + pitch * (k + 0.5)
        if normal == 'y':
            if axis == 'x':
                sz, loc = (w, depth, pitch * 0.45), (cx, cy, cz + off)
            else:
                sz, loc = (pitch * 0.45, depth, w), (cx + off, cy, cz)
        elif normal == 'x':
            if axis == 'y':
                sz, loc = (depth, w, pitch * 0.45), (cx, cy, cz + off)
            else:
                sz, loc = (depth, pitch * 0.45, w), (cx, cy + off, cz)
        else:   # 'z' - slats on a top face
            if axis == 'x':
                sz, loc = (w, pitch * 0.45, depth), (cx, cy + off, cz)
            else:
                sz, loc = (pitch * 0.45, w, depth), (cx + off, cy, cz)
        _p(geo.add_box(bm, sz, location=loc), idx)


def handle(bm, a, b, standoff, normal, idx, radius=0.012, segments=6):
    """U grab handle from a to b (both on a surface), standing `standoff` off
    the surface along `normal`. 3 bars, ~36 tris."""
    n = Vector(normal).normalized()
    pa, pb = Vector(a) - n * SINK, Vector(b) - n * SINK
    qa, qb = Vector(a) + n * standoff, Vector(b) + n * standoff
    cable(bm, [pa, qa, qb, pb], idx, radius=radius, segments=segments)


def ammo_belt(bm, start, end, count, idx, link=(0.05, 0.03, 0.05)):
    """Ammunition belt = a row of small boxes (cartridges) from start to end.
    count x 12 tris."""
    s, e = Vector(start), Vector(end)
    d = e - s
    yaw = math.atan2(d.y, d.x)
    pitch = -math.atan2(d.z, math.hypot(d.x, d.y))
    for k in range(count):
        t = (k + 0.5) / count
        p = s.lerp(e, t)
        _p(geo.add_box_rotated(bm, link, location=tuple(p), euler=(0.0, pitch, yaw)), idx)


# --- appended batch 38 wt-f (heavy turrets: mortar / howitzer / rocket) ---------

def _basis(axis):
    """Unit axis + two unit vectors spanning the plane normal to it."""
    n = Vector(axis).normalized()
    ref = Vector((1.0, 0.0, 0.0)) if abs(n.x) < 0.9 else Vector((0.0, 1.0, 0.0))
    u = n.cross(ref).normalized()
    v = n.cross(u).normalized()
    return n, u, v


def lathe(bm, profile, center, axis, idx, segments=12, cap_start=True, cap_end=True,
          closed=False, wobble=None, phase=0.0):
    """Surface of revolution: `profile` = [(radius, offset along axis), ...]
    rings around `axis` through `center`. Quads between rings, n-gon caps on the
    first / last ring (or `closed` = last ring joins the first - a torus-like
    loop such as a hand-wheel rim). `wobble` = {ring_index: dr} alternates
    +dr / -dr per vertex on that ring (tyre tread lugs for free).
    Tris = 2 x segments x bands + (segments - 2) per cap."""
    n, u, v = _basis(axis)
    c = Vector(center)
    rings = []
    for ri, (r, off) in enumerate(profile):
        ring = []
        for k in range(segments):
            a = phase + 2.0 * math.pi * k / segments
            rr = r
            if wobble and ri in wobble:
                rr = r + (wobble[ri] if k % 2 == 0 else -wobble[ri])
            ring.append(bm.verts.new(c + n * off + (u * math.cos(a) + v * math.sin(a)) * rr))
        rings.append(ring)
    pairs = list(zip(rings, rings[1:]))
    if closed:
        pairs.append((rings[-1], rings[0]))
    for ra, rb in pairs:
        for k in range(segments):
            j = (k + 1) % segments
            bm.faces.new((ra[k], ra[j], rb[j], rb[k]))
    if not closed:
        if cap_start:
            bm.faces.new(list(reversed(rings[0])))
        if cap_end:
            bm.faces.new(rings[-1])
    verts = [vt for ring in rings for vt in ring]
    return _p(verts, idx)


def sandbag(bm, center, length, width, height, yaw, idx, slump=0.12):
    """Burlap sandbag = flattened hexagonal pillow along local X (fat middle,
    ends squashed flat + slumped like a tied sack). `center` = bottom-centre on the surface it lies on
    (sunk SINK). yaw in radians. 32 tris."""
    hw, hh = width * 0.5, height * 0.5 / math.sin(math.pi / 3.0)   # flat hex top/bottom -> full height = height
    cz = center[2] + height * 0.5 - SINK
    cy, sy = math.cos(yaw), math.sin(yaw)
    rings = []
    for x, sw, sh, dz in ((-length * 0.5, 0.86, 0.5, -height * slump), (0.0, 1.0, 1.0, 0.0),
                          (length * 0.5, 0.86, 0.5, -height * slump)):
        ring = []
        for k in range(6):
            a = math.pi / 3.0 * k
            ly, lz = math.cos(a) * hw * sw, math.sin(a) * hh * sh + dz
            ring.append(bm.verts.new((center[0] + x * cy - ly * sy, center[1] + x * sy + ly * cy, cz + lz)))
        rings.append(ring)
    for ra, rb in zip(rings, rings[1:]):
        for k in range(6):
            j = (k + 1) % 6
            bm.faces.new((ra[k], ra[j], rb[j], rb[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    return _p([vt for ring in rings for vt in ring], idx)


def beam(bm, a, b, width, height, idx, bevel=0.015):
    """Chamfered box-section beam from point a to point b (length along a->b,
    `width` horizontal, `height` in the vertical plane through a->b). 44 tris
    (12 with bevel=0)."""
    s, e = Vector(a), Vector(b)
    d = e - s
    yaw = math.atan2(d.y, d.x)
    pitch = -math.atan2(d.z, math.hypot(d.x, d.y))
    size = (d.length, width, height)
    mid = tuple((s + e) * 0.5)
    if bevel > 0.0:
        return chamfer_box(bm, size, mid, idx, bevel=bevel, euler=(0.0, pitch, yaw))
    return _p(geo.add_box_rotated(bm, size, location=mid, euler=(0.0, pitch, yaw)), idx)


def shell(bm, base, axis, radius, length, idx_body, idx_tip=None, segments=6, tip_frac=0.38):
    """Artillery round / rocket: cylinder case + tapered ogive nose along `axis`
    from `base`. 2 parts, ~8 x segments - 8 tris (6 segments = 40)."""
    n = Vector(axis).normalized()
    p0 = Vector(base)
    p1 = p0 + n * length * (1.0 - tip_frac)
    p2 = p0 + n * length
    _p(geo.add_cylinder_between(bm, radius, radius, p0, p1, segments=segments), idx_body)
    _p(geo.add_cylinder_between(bm, radius * 0.97, radius * 0.22, p1 - n * 0.002, p2, segments=segments),
       idx_body if idx_tip is None else idx_tip)


def handwheel(bm, center, axis, radius, idx, rim=0.014, segments=6, knob=True):
    """Hand wheel (elevation / traverse): thin square-section rim (closed lathe)
    + two crossed spokes + a crank knob on the rim. ~84 tris at 6 segments."""
    n, u, v = _basis(axis)
    c = Vector(center)
    lathe(bm, [(radius + rim, -rim), (radius + rim, rim), (radius - rim, rim), (radius - rim, -rim)],
          c, n, idx, segments=segments, closed=True, phase=math.pi / segments)
    for w in (u, v):
        cable(bm, [c - w * radius, c + w * radius], idx, radius=rim * 0.8, segments=4)
    if knob:
        k0 = c + u * radius
        cable(bm, [k0, k0 + n * radius * 0.7], idx, radius=rim * 1.1, segments=4)


def sweep_hits(fixed_bm, moving_bm, pivot, pitches_deg, yaws_deg=(0.0,)):
    """Pitch-sweep clearance: rotates a copy of `moving_bm` (built pitch 0,
    front -Y, origin = pitch axis) up by each pitch about X at `pivot` and
    BVH-tests it against `fixed_bm`, at every yaw in `yaws_deg` (about Z
    through the pivot). Returns [(pitch, yaw, overlapping tri pairs)] for every
    pose that touches - [] = clear. Neither bmesh is changed."""
    from mathutils import Matrix
    from mathutils.bvhtree import BVHTree
    fixed = BVHTree.FromBMesh(fixed_bm)
    hits = []
    for y in yaws_deg:
        for p in pitches_deg:
            m = moving_bm.copy()
            mat = (Matrix.Translation(Vector(pivot)) @ Matrix.Rotation(math.radians(y), 4, 'Z')
                   @ Matrix.Rotation(-math.radians(p), 4, 'X'))
            bmesh.ops.transform(m, matrix=mat, verts=m.verts)
            pairs = fixed.overlap(BVHTree.FromBMesh(m))
            m.free()
            if pairs:
                hits.append((p, y, len(pairs)))
    return hits


def align_ngon(verts, segments, center=(0.0, 0.0), face_angle=-math.pi / 2):
    """Turn a Z-axis n-gon (add_cylinder verts) about its axis so a FLAT FACE
    (not a corner) points at `face_angle` (default -Y = front) - hatches and
    plates can then sit on a known face. 0 tris."""
    cx, cy = center
    ref = max(verts, key=lambda v: (v.co.x - cx) ** 2 + (v.co.y - cy) ** 2)
    a0 = math.atan2(ref.co.y - cy, ref.co.x - cx)
    d = (face_angle + math.pi / segments) - a0
    c, s = math.cos(d), math.sin(d)
    for v in verts:
        x, y = v.co.x - cx, v.co.y - cy
        v.co.x, v.co.y = cx + x * c - y * s, cy + x * s + y * c
    return verts


def chamfer_cylinder(bm, radius, start, end, idx, bevel=0.015, segments=10, ends=(True, True)):
    """Capped cylinder from start to end whose rim edges are chamfered once
    (ends = (start rim, end rim)). 10 segments: 36 tris + 20 per chamfered rim."""
    verts = _p(geo.add_cylinder_between(bm, radius, radius, start, end, segments=segments), idx)
    s, e = Vector(start), Vector(end)
    axis = (e - s).normalized()
    length = (e - s).length
    want = []
    bm.edges.index_update()   # stable order (see geo.bevel_added_edges)
    for edge in sorted({ed for v in verts for ed in v.link_edges}, key=lambda ed: ed.index):
        t = [axis.dot(v.co - s) for v in edge.verts]
        for k, plane in ((0, 0.0), (1, length)):
            if ends[k] and abs(t[0] - plane) < 1e-5 and abs(t[1] - plane) < 1e-5:
                # rim edge = on the end plane AND on the outer radius (cap n-gon border)
                if all(abs((v.co - s - axis * axis.dot(v.co - s)).length - radius) < 1e-4 for v in edge.verts):
                    want.append(edge)
    b = min(bevel, 0.4 * radius, 0.4 * length)
    if want and b > 1e-4:
        bm.faces.index_update()
        bmesh.ops.recalc_face_normals(bm, faces=sorted({f for v in verts for f in v.link_faces}, key=lambda f: f.index))   # create_cone normals can point inwards -> bevel would grow the part
        bmesh.ops.bevel(bm, geom=want, offset=b, segments=1, affect='EDGES', material=idx)
    return verts

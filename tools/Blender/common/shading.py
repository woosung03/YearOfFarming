"""Smooth-by-angle normals + baked vertex colour (AO, ground contact, tint) - batch 7 wt-c (c2, c3).

Three.js gets these through the glb:
  normals      - faces smooth, edges sharper than SMOOTH_ANGLE marked sharp (glTF exporter splits
                 the corner normals there). 40 deg: a 10-sided cylinder (36 deg) and an icosphere
                 read round, a box edge (90 deg) and a 45 deg chamfer stay crisp (a smoothed
                 chamfer would tilt the whole big face beside it).
  COLOR_0      - one CORNER FLOAT_COLOR attribute "Col" (linear grey, multiplies the material
                 base colour in Three.js: GLTFLoader turns material.vertexColors on). Built from
                 ambient occlusion (BVH hemisphere rays + the ground plane z 0), a ground-contact
                 darkening and an optional per-face tint jitter (common/vertex_tint.py idea).
Emissive glow is not touched (vertex colour only multiplies the diffuse colour).

Every mesh object of one export gets "Col" or none does (validate checks it): Three.js
mergeGeometries (12월 헛간 재질별 합침, 허브 문) needs the same attributes on every part.
"""
import math
import random
import zlib

import bpy
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

SMOOTH_ANGLE = 40.0      # deg (계획 c3 "~35" - 40 = 10각 원통까지 매끈, 45° 모따기는 각 유지)
COLOR_NAME = "Col"

# AO defaults [초안] - linear multipliers (linear 0.6 ~ sRGB 0.8)
AO_RAYS = 16
AO_STRENGTH = 0.55       # fully enclosed corner -> 1 - 0.55
AO_FLOOR = 0.42          # never darker than this (linear)
GROUND_DARK = 0.72       # multiplier right at z 0 (contact shadow) ...
GROUND_RISE = 0.12       # ... back to 1 at this fraction of the model height (clamped 0.05..0.6 m)
EPS = 1e-4


# ------------------------------------------------------------------ normals --

def smooth_by_angle(obj, angle_deg=SMOOTH_ANGLE):
    """All faces smooth, edges between faces more than angle_deg apart (and open
    boundary edges) sharp. Mesh API only - keeps shape keys and vertex order."""
    mesh = obj.data
    n_poly = len(mesh.polygons)
    if n_poly == 0:
        return 0
    mesh.polygons.foreach_set("use_smooth", [True] * n_poly)
    edge_faces = {}
    for poly in mesh.polygons:
        for ek in poly.edge_keys:
            edge_faces.setdefault(ek, []).append(poly.index)
    cos_lim = math.cos(math.radians(angle_deg))
    sharp = [False] * len(mesh.edges)
    n_sharp = 0
    for e in mesh.edges:
        fs = edge_faces.get(e.key, [])
        s = True
        if len(fs) == 2:
            n0, n1 = mesh.polygons[fs[0]].normal, mesh.polygons[fs[1]].normal
            s = n0.dot(n1) < cos_lim
        sharp[e.index] = s
        n_sharp += s
    attr = mesh.attributes.get("sharp_edge")
    if attr is None:
        attr = mesh.attributes.new("sharp_edge", 'BOOLEAN', 'EDGE')
    attr.data.foreach_set("value", sharp)
    mesh.update()
    return n_sharp


def mark_sharp(obj, vertex_pairs):
    """Mark the edges between these vertex index pairs sharp (after smooth_by_angle)."""
    mesh = obj.data
    want = {tuple(sorted(p)) for p in vertex_pairs}
    attr = mesh.attributes.get("sharp_edge") or mesh.attributes.new("sharp_edge", 'BOOLEAN', 'EDGE')
    n = 0
    for e in mesh.edges:
        if tuple(sorted(e.vertices)) in want:
            attr.data[e.index].value = True
            n += 1
    mesh.update()
    return n


# ---------------------------------------------------------------- AO bake --

def _hemisphere(n_rays):
    """Cosine-weighted directions around +Z (Fibonacci spiral) - the average of hit/miss
    over these is the cosine-weighted occlusion."""
    out = []
    golden = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(n_rays):
        u = (i + 0.5) / n_rays
        r = math.sqrt(u)
        a = golden * i
        out.append(Vector((r * math.cos(a), r * math.sin(a), math.sqrt(max(0.0, 1.0 - u)))))
    return out


def _basis(n):
    a = Vector((1.0, 0.0, 0.0)) if abs(n.x) < 0.9 else Vector((0.0, 1.0, 0.0))
    t = n.cross(a).normalized()
    return t, n.cross(t)


def _world_tris(objs):
    verts, polys = [], []
    for o in objs:
        m = o.matrix_world
        base = len(verts)
        verts.extend(m @ v.co for v in o.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in o.data.polygons)
    return verts, polys


def _bvh(objs):
    verts, polys = _world_tris(objs)
    return BVHTree.FromPolygons(verts, polys, epsilon=0.0) if polys else None


def _bounds(objs):
    pts = [o.matrix_world @ v.co for o in objs for v in o.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def bake_vertex_color(objs, *, ao=True, optional=(), rays=AO_RAYS, dist=None, strength=AO_STRENGTH,
                      floor=AO_FLOOR, ground=True, ground_dark=GROUND_DARK, ground_rise=None,
                      tint=0.0, tint_scale=6.0, extra=None):
    """Write "Col" on every mesh object in objs.

    optional: names of parts that are only sometimes shown (barn crates, open doors) - they
        are occluded by the others but never darken them.
    dist: AO ray length (m); default 12 % of the model diagonal, 0.08..1.6 m.
    ground: the plane z 0 occludes and the bottom ground_rise metres get darker.
    tint: per-face grey jitter amplitude (0 = off), smooth noise at tint_scale (1/m) + random.
    extra: optional fn(obj, poly, corner_co) -> multiplier (wood grain, painted edges).
    Returns {name: (min, mean)} of the written values.
    """
    meshes = [o for o in objs if o.type == 'MESH' and len(o.data.polygons)]
    if not meshes:
        return {}
    bpy.context.view_layer.update()
    lo, hi = _bounds(meshes)
    diag = (hi - lo).length
    if dist is None:
        dist = min(1.6, max(0.08, 0.12 * diag))
    if ground_rise is None:
        ground_rise = min(0.6, max(0.05, GROUND_RISE * (hi.z - lo.z)))
    base = [o for o in meshes if o.name not in optional]
    tree_base = _bvh(base) if ao else None
    dirs = _hemisphere(rays)
    stats = {}
    for o in meshes:
        tree = tree_base
        if ao and o.name in optional:
            tree = _bvh(base + [o])
        mesh = o.data
        old = mesh.color_attributes.get(COLOR_NAME)
        if old is not None:
            mesh.color_attributes.remove(old)
        attr = mesh.color_attributes.new(name=COLOR_NAME, type='FLOAT_COLOR', domain='CORNER')
        mw = o.matrix_world
        nmat = mw.to_3x3().inverted_safe().transposed()
        seed = zlib.crc32(o.name.encode("utf-8"))
        rng = random.Random(seed)
        offset = Vector(((seed & 0xFF) * 0.37, ((seed >> 8) & 0xFF) * 0.53, ((seed >> 16) & 0xFF) * 0.71))
        cache = {}
        vals = []
        for poly in mesh.polygons:
            n = (nmat @ poly.normal).normalized()
            c = mw @ poly.center
            t_face = 1.0
            if tint > 0.0:
                nz = noise.noise(c * tint_scale + offset)
                t = 0.5 + 0.5 * (0.7 * max(-1.0, min(1.0, nz * 1.6)) + 0.3 * (rng.random() * 2.0 - 1.0))
                t_face = 1.0 - 2.0 * tint * max(0.0, min(1.0, t)) + tint   # mean 1
            tb, bb = _basis(n)
            for li in poly.loop_indices:
                vi = mesh.loops[li].vertex_index
                p = mw @ mesh.vertices[vi].co
                key = (vi, round(n.x, 3), round(n.y, 3), round(n.z, 3))
                v = cache.get(key)
                if v is None:
                    occ = 0.0
                    if ao:
                        # start a hair off the surface, pulled toward the face centre (no self hit on the edge)
                        org = p + (c - p) * 0.02 + n * max(EPS, 0.002 * dist)
                        hits = 0
                        for d0 in dirs:
                            d = tb * d0.x + bb * d0.y + n * d0.z
                            hit = False
                            if ground and d.z < -1e-6 and org.z > -1e-4:
                                hit = (-org.z / d.z) < dist
                            if not hit and tree is not None:
                                loc, hn, _i, _d = tree.ray_cast(org, d, dist)
                                # a back face first = the corner is buried inside another kit-bashed part
                                # (hidden) - do not let it darken the visible face it shares
                                hit = loc is not None and hn.dot(d) < 0.0
                            hits += hit
                        occ = hits / len(dirs)
                    v = 1.0 - strength * occ
                    if ground:
                        k = max(0.0, min(1.0, p.z / ground_rise))
                        k = k * k * (3.0 - 2.0 * k)
                        v *= ground_dark + (1.0 - ground_dark) * k
                    cache[key] = v
                w = v * t_face
                if extra is not None:
                    w *= extra(o, poly, p)
                w = max(floor, min(1.0, w))
                attr.data[li].color = (w, w, w, 1.0)
                vals.append(w)
        mesh.color_attributes.active_color_name = COLOR_NAME
        mesh.color_attributes.render_color_index = mesh.color_attributes.active_color_index
        stats[o.name] = (min(vals), sum(vals) / len(vals))
    return stats


def clear_vertex_color(objs):
    """Drop every colour attribute (models that must stay without COLOR_0)."""
    for o in objs:
        if o.type != 'MESH':
            continue
        for a in list(o.data.color_attributes):
            o.data.color_attributes.remove(a)

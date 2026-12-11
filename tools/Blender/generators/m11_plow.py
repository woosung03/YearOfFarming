"""11월 쇄신 - 쟁기 (갈아엎기).

Used by: stages/m11.js (scale 6.4 - ~16 m long, the 11월 night focus). Slides along +X across
the old crop rows.
Shape: hand plow - iron share (pointed wedge) + curved moldboard on the viewer side, wooden sole,
       standard post, long beam reaching forward with a clevis + hitch ring, handle rising
       backward with a cross grip and a brace.
Batch 7 c4 ③: wood parts round 10-12 sided (smooth by angle) or chamfered, moldboard = a real
       curved plate (twisting forward), iron straps + bolts at the joints, a coulter blade in
       front of the share, AO baked to vertex colour. Same bbox / origin / travel axis as before.
Origin: ground under the sole/standard joint (z 0). Travel direction = +X (Blender +X = Three.js +X).
Front of the model for the viewer = Blender -Y (moldboard side) -> Three.js +Z.
Bounding box x -1.15..1.35, y -0.27..0.23, z 0..0.99 (2.5 x 0.5 x 0.99 m).

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item m11_plow
     (Linux: tools/Blender/build_linux.sh m11_plow)
"""
import math

import bmesh
from mathutils import Vector

from common import detail, geo, materials
from common.generator import finalize_single, run_generator
from common.palette import DOOR_WOOD, STEEL, STEEL_DARK, mat

PLOW_WOOD = "#7A5A3A"   # local color (palette.py locked for this worktree)
W_WOOD, W_GRIP, W_IRON, W_BLADE = range(4)


def _i(verts, i):
    materials.set_material_index(verts, i)
    return verts


def cyl(bm, r0, r1, a, b, idx, seg=12):
    return _i(geo.add_cylinder_between(bm, r0, r1, a, b, segments=seg), idx)


def moldboard(bm, idx, nu=6, nv=4, thick=0.016):
    """Curved moldboard plate behind the share on the -Y side: a sheet that starts flat at the
    share and twists outward / over (soil turning), with thickness. nu x nv quads per side."""
    def point(u, v):
        # u 0..1 along X (share -> rear), v 0..1 up the plate
        x = 0.46 - 0.44 * u
        z = 0.02 + 0.26 * v
        out = 0.04 + 0.17 * u * (0.35 + 0.65 * v * v)     # bulges outward (-Y) toward the rear top
        y = -0.06 - out
        return Vector((x, y, z))

    def normal(u, v):
        du = point(min(1, u + 1e-3), v) - point(max(0, u - 1e-3), v)
        dv = point(u, min(1, v + 1e-3)) - point(u, max(0, v - 1e-3))
        n = du.cross(dv).normalized()
        return n if n.y < 0 else -n

    outer, inner = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv
            p, n = point(u, v), normal(u, v)
            outer.append(bm.verts.new(p))
            inner.append(bm.verts.new(p - n * thick))
    W = nu + 1
    for j in range(nv):
        for i in range(nu):
            a, b, c, d = j * W + i, j * W + i + 1, (j + 1) * W + i + 1, (j + 1) * W + i
            bm.faces.new((outer[a], outer[b], outer[c], outer[d]))
            bm.faces.new((inner[d], inner[c], inner[b], inner[a]))
    # rim
    ring = [j * W for j in range(nv + 1)] + [nv * W + i for i in range(1, nu + 1)] + \
           [j * W + nu for j in range(nv - 1, -1, -1)] + [i for i in range(nu - 1, 0, -1)]
    for k in range(len(ring)):
        a, b = ring[k], ring[(k + 1) % len(ring)]
        bm.faces.new((outer[b], outer[a], inner[a], inner[b]))
    return _i(outer + inner, idx)


def build():
    bm = bmesh.new()
    # 0 wood ---------------------------------------------------------------
    detail.chamfer_box(bm, (0.9, 0.12, 0.08), (-0.2, 0.0, 0.045), W_WOOD, bevel=0.016)            # sole
    detail.chamfer_box(bm, (0.08, 0.08, 0.6), (0.08, 0.0, 0.36), W_WOOD, bevel=0.014)             # standard
    beam = [(-0.62, 0.0, 0.66), (0.35, 0.0, 0.64), (0.95, 0.0, 0.56), (1.28, 0.0, 0.45)]
    radii = [0.042, 0.046, 0.044, 0.04]
    for (a, b), (ra, rb) in zip(zip(beam, beam[1:]), zip(radii, radii[1:])):
        cyl(bm, ra, rb, a, b, W_WOOD, seg=12)
    for p, r in zip(beam[1:-1], radii[1:-1]):     # knuckles hide the joints of the bent beam
        _i(geo.add_uv_sphere(bm, r * 1.02, p, u_segments=12, v_segments=6), W_WOOD)
    cyl(bm, 0.035, 0.03, (-0.6, 0.0, 0.06), (-1.08, 0.0, 0.98), W_WOOD, seg=12)                   # handle
    cyl(bm, 0.025, 0.025, (-1.06, -0.2, 0.96), (-1.06, 0.2, 0.96), W_GRIP, seg=10)                # grip
    for y in (-0.195, 0.195):                                                                      # grip end caps
        _i(geo.add_uv_sphere(bm, 0.028, (-1.06, y, 0.96), u_segments=10, v_segments=5), W_GRIP)
    cyl(bm, 0.022, 0.022, (-0.5, 0.0, 0.62), (-0.62, 0.0, 0.3), W_GRIP, seg=8)                    # brace

    # 2 iron: share wedge, coulter, straps, bolts, clevis + hitch ring --------
    _i(geo.add_prism(bm, [(0.22, 0.004), (0.66, 0.004), (0.24, 0.16)], 'y', -0.1, 0.1), W_IRON)
    moldboard(bm, W_BLADE)
    # coulter: knife blade hanging from the beam in front of the share
    detail.chamfer_box(bm, (0.06, 0.016, 0.5), (0.62, 0.0, 0.36), W_BLADE, bevel=0.005, euler=(0.0, -0.35, 0.0))
    # iron straps around the beam at the standard and coulter joints
    for c, r, ax in (((0.08, 0.0, 0.645), 0.046, "x"), ((0.62, 0.0, 0.61), 0.046, "x")):
        detail.ring(bm, c, r, 0.006, 0.05, W_IRON, axis=ax, segments=12)
    detail.chamfer_box(bm, (0.1, 0.13, 0.03), (0.08, 0.0, 0.1), W_IRON, bevel=0.006)               # standard foot plate
    for x in (0.045, 0.115):
        detail.bolt(bm, (x, -0.065, 0.1), (0.0, -1.0, 0.0), W_IRON, radius=0.011, height=0.01, segments=6)
    for x in (-0.5, -0.1, 0.15):
        detail.bolt(bm, (x, -0.06, 0.045), (0.0, -1.0, 0.0), W_IRON, radius=0.01, height=0.008, segments=6)
    # clevis plates at the beam end + hitch ring
    for y in (-0.03, 0.03):
        detail.chamfer_box(bm, (0.12, 0.008, 0.06), (1.3, y, 0.43), W_IRON, bevel=0.003, euler=(0.0, 0.33, 0.0))
    detail.ring(bm, (1.33, 0.0, 0.4), 0.05, 0.012, 0.02, W_IRON, axis='y', segments=12)
    return finalize_single(bm, "m11_plow", [
        mat("m11_wood", PLOW_WOOD),
        mat("m11_grip", DOOR_WOOD),
        mat("m11_iron", STEEL_DARK),
        mat("m11_blade", STEEL),
    ])


run_generator("m11_plow", build, expected_dims=(2.5, 0.499, 0.9922), dim_tolerance=0.03, max_tris=2500,
              ao=True, ao_opts={"tint": 0.04, "tint_scale": 4.0},
              required_nodes=["m11_plow"], max_materials=4)

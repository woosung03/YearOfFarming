"""Per-face vertex-color brightness jitter ("hand-painted low-poly", batch 2026-11-06f wt-f).

texture-filter-research.md §6 T1 / §7-1 17: each face gets a grayscale value in
[1 - 2a, 1] (mean 1 - a) written to a CORNER-domain FLOAT_COLOR attribute. The
Unity shader FarmDefense/LitDetail multiplies albedo by vertexColor.r * 1/(1 - a),
so the palette hex stays the average and faces vary by about +-a.

The value mixes a smooth 3D noise of the face center (neighbouring faces drift
together -> soft blotches, not confetti) with a small per-face random part.
Deterministic: seeded from the object name, so re-running a generator gives the
same colors.

AMPLITUDE is a COPY of Tuning.DetailVertexTintAmplitude (C# =
Assets/_Project/Scripts/Core/Common/Tuning.Detail.cs) - EditorBuild
DetailAssetTests checks they match. [초안]
"""
import zlib
import random

from mathutils import Vector, noise

AMPLITUDE = 0.04          # [초안] mirror of Tuning.DetailVertexTintAmplitude
NOISE_SCALE = 0.9         # 1/m - blotch size ~1 m
NOISE_WEIGHT = 0.7        # rest = per-face random
ATTRIBUTE_NAME = "Tint"


def apply_vertex_tint(obj, amplitude=AMPLITUDE):
    """Write the jitter to obj's mesh (replaces an existing "Tint" attribute)."""
    mesh = obj.data
    old = mesh.color_attributes.get(ATTRIBUTE_NAME)
    if old is not None:
        mesh.color_attributes.remove(old)
    attr = mesh.color_attributes.new(name=ATTRIBUTE_NAME, type='FLOAT_COLOR', domain='CORNER')

    seed = zlib.crc32(obj.name.encode("utf-8"))
    rng = random.Random(seed)
    offset = Vector(((seed & 0xFF) * 0.37, ((seed >> 8) & 0xFF) * 0.53, ((seed >> 16) & 0xFF) * 0.71))

    for poly in mesh.polygons:
        n = noise.noise(poly.center * NOISE_SCALE + offset)          # ~[-1, 1]
        t = 0.5 + 0.5 * (NOISE_WEIGHT * max(-1.0, min(1.0, n * 1.6)) + (1.0 - NOISE_WEIGHT) * (rng.random() * 2.0 - 1.0))
        t = max(0.0, min(1.0, t))
        v = 1.0 - 2.0 * amplitude * t
        for li in poly.loop_indices:
            attr.data[li].color = (v, v, v, 1.0)

    mesh.color_attributes.active_color_name = ATTRIBUTE_NAME
    mesh.color_attributes.render_color_index = mesh.color_attributes.active_color_index
    return attr

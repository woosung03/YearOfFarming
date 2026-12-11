"""Month door - one per sector in the hub, on the sector center line facing the yard
(design-camera §2 문 진입, src/hub/doors.js). The camera descends to its front, the
leaf swings open away from the yard and the camera passes through the doorway light.

Used by: src/hub/doors.js (models/door.glb, cloned 8 times, scaled by CONFIG.door.scale).
Origin = ground center under the doorway (z 0). Front = Blender -Y -> Three.js +Z;
the runtime turns +Z toward the yard center.
Parts (Blender object names = runtime names):
  door_frame    posts + lintel + small roof cap + threshold step (root)
  door_leaf     the door leaf, origin = hinge (x = -OW/2), opens toward +Y (away from the yard)
  door_glow     one quad filling the doorway just behind the leaf, facing -Y
                (material swapped at runtime for the month light)
Bounding box (frame): x -1.1..1.1, y -0.3..0.3, z 0..3.3.

Run: powershell -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item door
"""
import bmesh

from common import geo, materials
from common.child_mesh import finalize_child
from common.generator import finalize_single, run_generator
from common.palette import BARN_ROOF, BARN_TRIM, DOOR_WOOD, FENCE_POST, WINDOW_GLOW, mat

OW, OH = 1.4, 2.6            # doorway opening width, height
POST = 0.2                   # post width (x)
FD = 0.24                    # frame depth (y)
LINTEL_H = 0.26
LEAF_T = 0.06
LEAF_Y = 0.05                # leaf center y (behind the frame center, so it opens away)
GLOW_Y = 0.11                # glow quad y (behind the closed leaf, inside the frame depth)
TOP = OH + LINTEL_H          # lintel top
CAP_H = 0.44                 # roof cap height above the lintel
W_ALL = 2.2                  # cap / threshold overall width
STEP = (1.9, 0.6, 0.08)      # threshold step (x, y, z)

CHILDREN = []


def box(bm, size, loc, idx):
    v = geo.add_box(bm, size, loc)
    materials.set_material_index(v, idx)


def build_frame_bm():
    bm = bmesh.new()
    for sx in (-1, 1):
        box(bm, (POST, FD, TOP), (sx * (OW / 2 + POST / 2), 0.0, TOP / 2), 0)
    box(bm, (OW + 2 * POST + 0.2, FD + 0.04, LINTEL_H), (0.0, 0.0, OH + LINTEL_H / 2), 0)
    # roof cap: shallow gable prism along Y, slightly deeper than the frame
    prof = [(-W_ALL / 2, TOP), (W_ALL / 2, TOP), (0.0, TOP + CAP_H)]
    v = geo.add_prism(bm, prof, 'y', -0.3, 0.3)
    materials.set_material_index(v, 1)
    box(bm, STEP, (0.0, 0.0, STEP[2] / 2), 2)
    return bm


def build_leaf(root):
    bm = bmesh.new()
    lw, lh = OW - 0.04, OH - 0.04
    x0 = -OW / 2 + 0.02
    box(bm, (lw, LEAF_T, lh), (x0 + lw / 2, LEAF_Y, 0.02 + lh / 2 + STEP[2] / 2), 0)
    # front battens (yard side = -Y): top, bottom, diagonal-free middle rail
    for z in (0.35, OH / 2, OH - 0.35):
        box(bm, (lw - 0.16, 0.04, 0.16), (x0 + lw / 2, LEAF_Y - LEAF_T / 2 - 0.02, z), 1)
    return finalize_child(bm, "door_leaf", [mat("door_wood", DOOR_WOOD), mat("door_trim", BARN_TRIM)],
                          root, pivot=(-OW / 2, LEAF_Y, 0.0))


def build_glow(root):
    bm = bmesh.new()
    z0 = STEP[2]
    a = bm.verts.new((-OW / 2, GLOW_Y, z0))
    b = bm.verts.new((OW / 2, GLOW_Y, z0))
    c = bm.verts.new((OW / 2, GLOW_Y, OH))
    d = bm.verts.new((-OW / 2, GLOW_Y, OH))
    bm.faces.new((a, b, c, d))       # CCW seen from -Y -> normal faces -Y (the yard)
    return finalize_child(bm, "door_glow", [mat("door_glow", WINDOW_GLOW)], root)


def build_door():
    root = finalize_single(build_frame_bm(), "door_frame",
                           [mat("door_frame", BARN_TRIM), mat("door_cap", BARN_ROOF), mat("door_step", FENCE_POST)])
    kids = [build_leaf(root), build_glow(root)]
    CHILDREN[:] = [k.name for k in kids]
    total = sum(max(len(p.vertices) - 2, 0) for o in [root] + kids for p in o.data.polygons)
    print(f"[validate] door total: {total} tris (budget 400) in {1 + len(kids)} meshes")
    if total > 400:
        raise ValueError(f"door total {total} tris > 400")
    return root


run_generator("door", build_door, expected_dims=(W_ALL, 0.6, TOP + CAP_H), max_tris=300,
              export_names=["door_frame", "door_leaf", "door_glow"],
              required_nodes=["door_frame", "door_leaf", "door_glow"])   # src/hub/doors.js (no AO: hub merges by material)

"""Overlap (z-fight) check on finished FBX files - for models that have no generator
(designer deliveries in Assets/_Project/Models/Designer/) or to re-check an export.
Report only - designer models are not edited here (batch 37 wt-g).

Run (repo root, Git Bash):
  "/c/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --factory-startup \
    --python-exit-code 1 --python tools/Blender/common/check_fbx.py -- <a.fbx> [b.fbx ...]
"""
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from common import overlap  # noqa: E402


def main():
    paths = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    total = 0
    for p in paths:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=p)
        objs = list(bpy.context.scene.objects)
        tris = sum(len(o.data.polygons) for o in objs if o.type == 'MESH')
        print(f"[check] {Path(p).name}: {len([o for o in objs if o.type == 'MESH'])} meshes, {tris} faces")
        total += overlap.report(objs, Path(p).name)
    print(f"[check] total same-facing overlap pairs {total}")


main()

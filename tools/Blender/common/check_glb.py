"""Overlap (z-fight) check on finished glb files - for models without a generator
or to re-check an export. Report only.

Run (repo root, Git Bash):
  "/c/Program Files/Blender Foundation/Blender 4.5/blender.exe" --background --factory-startup     --python-exit-code 1 --python tools/Blender/common/check_glb.py -- <a.glb> [b.glb ...]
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
        bpy.ops.import_scene.gltf(filepath=p)
        objs = list(bpy.context.scene.objects)
        faces = sum(len(o.data.polygons) for o in objs if o.type == 'MESH')
        print(f"[check] {Path(p).name}: {len([o for o in objs if o.type == 'MESH'])} meshes, {faces} faces")
        total += overlap.report(objs, Path(p).name)
    print(f"[check] total same-facing overlap pairs {total}")


main()

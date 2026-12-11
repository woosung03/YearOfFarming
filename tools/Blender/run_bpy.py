"""Linux / no-GUI entry point: run one generator through the `bpy` Python module
(pip package bpy 4.5.x) instead of the Blender executable.

Does the same as build_asset.ps1 + run_blender.ps1 do on Windows:
  --factory-startup      -> bpy.ops.wm.read_factory_settings(use_empty=False)
  --python-expr sys.path -> tools/Blender on sys.path
  --python <generator>   -> runpy.run_path(generators/<item>.py)
  --python-exit-code 1   -> exit 1 when the generator raises (ValidationError ...)
Output = the same models/<item>.glb the Windows path writes.

Run (repo root):  <python with bpy> tools/Blender/run_bpy.py <item> [--thumb]
Usually through tools/Blender/build_linux.sh. One process per item (bpy keeps
materials / datablocks between runs in one process).
"""
import os
import runpy
import sys
import traceback
from pathlib import Path

HERE = Path(__file__).resolve().parent


def main(argv):
    args = [a for a in argv if not a.startswith("--")]
    if len(args) != 1:
        print("usage: run_bpy.py <item> [--thumb]")
        return 2
    item = args[0]
    script = HERE / "generators" / f"{item}.py"
    if not script.exists():
        print(f"No generator script found at '{script}'.")
        return 1
    if "--thumb" in argv:
        os.environ["YEAROFFARMING_THUMB"] = "1"

    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=False)
    if str(HERE) not in sys.path:
        sys.path.insert(0, str(HERE))
    print(f"[bpy] Blender {bpy.app.version_string} - {item}")
    try:
        runpy.run_path(str(script), run_name="__main__")
    except SystemExit as e:
        return int(e.code or 0)
    except Exception:
        traceback.print_exc()
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

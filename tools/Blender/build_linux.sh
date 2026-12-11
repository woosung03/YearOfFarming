#!/usr/bin/env bash
# Linux counterpart of build_all.sh: builds every (or the named) generator with the `bpy`
# Python module (pip bpy 4.5.x, same LTS line as Blender 4.5.12) - no Blender exe, no PowerShell.
# Same output as the Windows path: models/<item>.glb (+ tools/Blender/out/thumbs/<item>.png).
# Usage: BPY_PYTHON=/path/to/python tools/Blender/build_linux.sh [item ...]
#        (LOG_DIR=/some/tmp ...; THUMB=0 to skip thumbnails)
set -u
cd "$(dirname "$0")/../.."
PY="${BPY_PYTHON:-python3}"
LOG_DIR="${LOG_DIR:-${TMPDIR:-/tmp}/yearoffarming-blender-logs}"
mkdir -p "$LOG_DIR"
items=("$@")
if [ ${#items[@]} -eq 0 ]; then
  for f in tools/Blender/generators/*.py; do items+=("$(basename "$f" .py)"); done
fi
thumb=()
[ "${THUMB:-1}" = "1" ] && thumb=(--thumb)
fail=0
for item in "${items[@]}"; do
  log="$LOG_DIR/$item.log"
  "$PY" tools/Blender/run_bpy.py "$item" "${thumb[@]}" > "$log" 2>&1
  code=$?
  echo "== $item exit=$code"
  grep -E "^\[validate\]|^\[VALIDATION FAILED\]|^\[export\]|^\[thumb\]|Error" "$log" | sed 's/^/   /'
  [ $code -ne 0 ] && fail=1
done
exit $fail

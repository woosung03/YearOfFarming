#!/usr/bin/env bash
# Build every (or the named) generator and summarise. Full logs -> $LOG_DIR (default: system temp).
# Usage: tools/Blender/build_all.sh [item ...]   (LOG_DIR=/some/tmp tools/Blender/build_all.sh)
set -u
cd "$(dirname "$0")/../.."
LOG_DIR="${LOG_DIR:-${TMPDIR:-/tmp}/yearoffarming-blender-logs}"
mkdir -p "$LOG_DIR"
items=("$@")
if [ ${#items[@]} -eq 0 ]; then
  for f in tools/Blender/generators/*.py; do items+=("$(basename "$f" .py)"); done
fi
fail=0
for item in "${items[@]}"; do
  log="$LOG_DIR/$item.log"
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File tools/Blender/build_asset.ps1 -Item "$item" > "$log" 2>&1
  code=$?
  echo "== $item exit=$code"
  grep -E "^\[validate\]|^\[VALIDATION FAILED\]|^\[export\]|Error" "$log" | sed 's/^/   /'
  [ $code -ne 0 ] && fail=1
done
exit $fail

"""Naming-convention helpers shared by all generator scripts.

Convention (blender-model skill):
  - Object/mesh name: <item> or <item>_<part>, letters/digits/underscore,
    e.g. Calibration, barn_body, barn_door_L, m03_sprout. The runtime finds
    parts by these names (getObjectByName).
  - Export filename: <item>_<state>.glb if the item has states, else <item>.glb.
"""
import re

_PART_NAME_RE = re.compile(r'^[A-Za-z][A-Za-z0-9]*(_[A-Za-z0-9]+)*$')


def is_valid_object_name(name: str) -> bool:
    return bool(_PART_NAME_RE.match(name))


def export_filename(item: str, state: str | None = None) -> str:
    return f"{item}_{state}.glb" if state else f"{item}.glb"

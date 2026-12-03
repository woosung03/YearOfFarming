"""Naming-convention helpers shared by all generator scripts.

Convention (see house-rules-golden-volcano plan):
  - Object/mesh name: PascalCase <Item>, or <Item>_<Part> for multi-part items.
  - Export filename: <Item>_<State>.fbx if the item has states, else <Item>.fbx.
"""
import re

_PART_NAME_RE = re.compile(r'^[A-Z][A-Za-z0-9]*(_[A-Z][A-Za-z0-9]*)*$')


def is_valid_object_name(name: str) -> bool:
    return bool(_PART_NAME_RE.match(name))


def export_filename(item: str, state: str | None = None) -> str:
    return f"{item}_{state}.fbx" if state else f"{item}.fbx"

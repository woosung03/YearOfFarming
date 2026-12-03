"""Flat-color materials for Farmdefense generated models.

Farmdefense (unlike House Rules) SHIPS these colors: the FBX importer runs with
Material Import Mode = "Import via MaterialDescription" (see
Assets/_Project/Scripts/Game/Editor/GeneratedModelsPostprocessor.cs), so URP's
FBX material-description preprocessor turns each slot into a URP/Lit material
whose Base Color = this Principled BSDF Base Color. Slot order = material index.

Colors come from design-color-palette (world colors / semantic colors). Write
them as sRGB hex via hex_rgba(); Blender node colors are linear, and the URP
importer converts the FBX DiffuseColor back to sRGB, so the hex round-trips.
"""
import bpy


def get_or_create_flat_material(name, color_rgba=(0.8, 0.8, 0.8, 1.0)):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        if bsdf is not None:
            bsdf.inputs["Base Color"].default_value = color_rgba
            bsdf.inputs["Roughness"].default_value = 0.85
            bsdf.inputs["Metallic"].default_value = 0.0
    return mat


def assign_material(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def set_material_index(verts, index):
    """Set material_index on every BMFace touching any of verts. Intended to be
    called right after a geo.add_*() call, before any later add_*() call welds
    or shares vertices with this geometry, so the face set stays scoped to just
    the primitive that was created (mirrors the kit-bashing approach in geo.py -
    see its module docstring).
    """
    faces = set()
    for v in verts:
        faces.update(v.link_faces)
    for f in faces:
        f.material_index = index


def srgb_to_linear(c):
    """One sRGB channel (0..1) -> linear (0..1), the standard IEC 61966-2-1 curve."""
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(hex_str, alpha=1.0):
    """'#RRGGBB' (sRGB, as written in design-color-palette) -> linear RGBA tuple
    for get_or_create_flat_material / finalize_single."""
    h = hex_str.lstrip('#')
    if len(h) != 6:
        raise ValueError(f"hex_rgba: expected #RRGGBB, got {hex_str!r}")
    rgb = [srgb_to_linear(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)]
    return (rgb[0], rgb[1], rgb[2], alpha)

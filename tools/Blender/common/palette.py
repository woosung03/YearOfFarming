"""YearOfFarming model colors (sRGB hex) - one place for every generator.

Sources:
  - SKY_* / season ground: design-sky-season §2 (hex given there = PALETTE;
    ground hex values are [초안] picks for the named colors)
  - barn: design-barn (붉은 헛간, 페인트 바램 = runtime/state)
  - everything else: model-only neutrals [초안]
Runtime (Three.js) colors live in src/config.js; when a color exists in both,
config.js mirrors this file.
New colors go here first (blender-model skill §1).
"""
from .materials import hex_rgba

# --- sky keyframes (PALETTE, design-sky-season) - for reference / props ------
SKY_03_PEACH = "#F6C9A8"
SKY_03_BLUE = "#BFD6E8"
SKY_04_GREY = "#9AA0A6"
SKY_05_AMBER = "#D9A86C"
SKY_06_HEAT = "#FFE9C2"
SKY_09_DUSK_A = "#E07B4C"
SKY_09_DUSK_B = "#5A4A7A"
SKY_10_VIOLET = "#6E4A8E"
SKY_11_NAVY = "#0E1A33"
SKY_12_DAWN_A = "#1B2A55"
SKY_12_DAWN_B = "#F2A6A0"
SKY_12_DAWN_C = "#FFD98A"

# --- ground (yard common + season per sector, [초안] hex) ---------------------
YARD_DIRT = "#8A6E52"        # 마당 공통 흙
PATH_DIRT = "#7A5E44"        # 방사형 흙길 (마당보다 한 톤 어둡게)
GROUND_03 = "#A8C878"        # 새싹 연두
GROUND_04 = "#9C8466"        # 마른 흙
GROUND_05 = "#6F7A4E"        # 탁한 초록
GROUND_06 = "#3F6E35"        # 진초록
GROUND_09 = "#C9A24A"        # 황금
GROUND_10 = "#8A5A34"        # 낙엽 갈색
GROUND_11 = "#B8C2C8"        # 서리
GROUND_12 = "#EEF1F4"        # 눈

# --- barn (design-barn) -------------------------------------------------------
BARN_RED = "#A8322A"         # 새로 지은 붉은 헛간 벽 (3월). 9월 바램 = runtime tint
BARN_TRIM = "#F2EDE2"        # 흰 테두리·X자 문살
BARN_ROOF = "#403D3D"        # 어두운 지붕
DOOR_WOOD = "#664229"
WINDOW_GLOW = "#FFD98A"      # 창 발광 (emission은 runtime)
WINDOW_DARK = "#2A2622"      # 꺼진 창
LOCK_IRON = "#4A4844"        # 10월 자물쇠
BLUEPRINT = "#3E5F8A"        # 11월 청사진 (유일한 파랑)

# --- farm props [초안] ----------------------------------------------------------
FENCE_WOOD = "#D1C2A3"       # 낮은 나무 울타리 가로대
FENCE_POST = "#9C8A6C"
SIGN_WOOD = "#B09470"        # 밭 입구 팻말
SIGN_INK = "#3A2E24"         # 팻말 글씨·도장 테두리
STAMP_RED = "#B8402F"        # 수확 도장 인주
CRATE_PINE = "#B09470"       # 짐 상자 (5월 헛간 앞, 10월 빈 상자)
HAY = "#C2A25E"
SEED = "#6B4A2E"
SPROUT = "#7FB24A"
LANTERN_GLASS = "#FFF2C8"    # 4월 랜턴 (발광 = runtime)
STEEL = "#7C8086"            # 6월 기계 톱니
STEEL_DARK = "#3A3C40"
SNOW = "#F4F6F8"

# --- calibration ----------------------------------------------------------------
CAL_BODY = "#C8C8C8"
CAL_FRONT = "#E05A3A"        # -Y (Blender front) -> +Z in Three.js
CAL_RIGHT = "#3A7AE0"        # +X


def mat(name, hex_str):
    """(material_name, linear rgba) tuple for finalize_single."""
    return (name, hex_rgba(hex_str))

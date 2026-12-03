"""Farmdefense model colors (sRGB hex) - one place for every generator.

Source = .claude/skills/design-color-palette (world colors + semantic-color
rules). Rules that matter for models:
  - green is reserved for corn state -> never on tools/installations/vehicles
  - red = danger/destruction only (warehouse accent) -> not on models
  - orange = warning/fire (fuel tanks, pesticide hazard bands, flame parts)
  - gold = money/harvest/special (tractor = harvests corn)
  - blue = UI/player signal (placement preview) -> not on models
  - installations in their normal state are neutral (cf. Tuning.FenceColor
    #A8A8A0, Tuning.BellColor #5C5C58); worn/broken tints are runtime colors.

Values marked PALETTE are copied from the skill; the rest are model-only
neutrals ([초안], design-art-assets "Claude 로우폴리 모델").
"""
from .materials import hex_rgba

# --- semantic (PALETTE) ------------------------------------------------------
WARNING_ORANGE = "#E8A33A"   # PALETTE ColorNetWorn / FenceColorWorn - warning
FLAME_ORANGE = "#FF7A1A"     # PALETTE ColorFlame - fire
GOLD = "#D9A43A"             # PALETTE ColorWarehouseEntrance - harvest/special
LIGHT_WARM = "#FFF2C8"       # PALETTE ColorGunTracer - emitted light
PAPER_WHITE = "#F2EDE2"      # PALETTE ColorWarehouseTrim - painted white

# --- neutrals (model-only, [초안]) -------------------------------------------
STEEL_DARK = "#3A3C40"       # gun steel, nozzles
STEEL = "#7C8086"            # bare metal frames, pipes
GALVANIZED = "#A8A8A0"       # = PALETTE FenceColor (installation metal)
CONCRETE = "#9A958A"         # installation base pads
RUBBER = "#26262A"           # tires, grips, hoses
WOOD_STOCK = "#6E4A2C"       # gun stocks / forends
TIMBER = "#7A6248"           # weathered watchtower timber
BRASS = "#B08A48"            # sprinkler head
BURLAP = "#B59A6A"           # seed sack (batch 2026-11-06c wt-h)
BLADE = "#B4B8BC"            # honed edges - sickle blade, hammer face (batch 2026-11-06c wt-h)

# --- buildings (PALETTE, 배치 2026-11-06c wt-a) -------------------------------
# Warehouse red is the one model exception to "red not on models": the warehouse
# IS the defended target (design-color-palette: 창고 = 지킬 대상 강조).
WAREHOUSE_RED = "#A8322A"    # PALETTE ColorWarehouse - defended target (barn walls, silo cap/bands/door)
BARN_ROOF = "#403D3D"        # dark roof (old Tuning ColorBarnRoof, removed 06d - hex source = here)
HOUSE_WALL = "#EBE6D6"       # PALETTE ColorHouseWall (0.92, 0.90, 0.84)
HOUSE_ROOF = "#4D525C"       # PALETTE ColorHouseRoof (0.30, 0.32, 0.36)
DOOR_WOOD = "#664229"        # PALETTE ColorDoor (0.40, 0.26, 0.16)

# --- farm props / horizon (배치 2026-11-06d wt-c, [초안]) ----------------------
# Scenery, not installations: no red (except the faded barn red the skill gives
# decorative barns), no blue. Tree green is a dark, desaturated olive so it never
# reads as corn-leaf state green (#4F8A2E) - design-color-palette 녹 = 옥수수 전용.
FENCE_WOOD = "#D1C2A3"       # PALETTE ColorFence (0.82, 0.76, 0.64) - farm board fence rails
FENCE_POST = "#9C8A6C"       # weathered post, darker than the rails
POLE_WOOD = "#5A4636"        # creosoted utility pole
PORCELAIN = "#C9CCC8"        # pole insulators
HAY = "#C2A25E"              # round bale straw (darker than gold #D9A43A, not ear yellow)
HAY_END = "#A08448"          # bale end face (rolled core)
BARN_FADED = "#7E4A3E"       # decorative barn faded red (old Tuning ColorBarnWall, removed 06d) - less vivid than the warehouse
CONCRETE_LIGHT = "#C4BEB2"   # grain elevator concrete
TANK_WHITE = "#D9D6CC"       # water tower tank
TREE_DARK = "#3F4C3A"        # windbreak cedar
TREE_OLIVE = "#56603F"       # windbreak broadleaf
TRUNK = "#4A3A2C"            # tree trunks


def mat(name, hex_str):
    """(material_name, linear rgba) tuple for finalize_single."""
    return (name, hex_rgba(hex_str))


# --- farm machines (배치 2026-11-06h wt-b, [초안]) ------------------------------
# Auto gun turret = neutral steel (installation rule). Harvester + planter =
# farm-machine yellow = GOLD (harvest/special - same family as the tractor).
# No "tractor green": green = corn state only (design-color-palette).
CORN_KERNEL = "#F2C230"      # PALETTE ColorCornEar - harvester grain pile (corn content, not a machine signal)
AMMO_STEEL = "#55534D"       # ammo can / sensor housing (warm dark grey, G not dominant)
SEED_TAN = "#C9B27C"         # seed visible in the planter hopper window
# --- defense installations (batch 2026-11-06h wt-c, [초안]) ------------------
# Screen net / electric fence / alarm bell. Neutral like the other installations;
# the bell stays dark iron (Tuning.BellColor - gold/brass reads as money, avoided).
NET_GAUZE = "#E8E4D8"        # PALETTE ColorNet (alpha 0.40 at runtime) - preview only, runtime swaps ScreenNet.mat in
BELL_IRON = "#5C5C58"        # PALETTE BellColor - cast-iron bell
FENCE_WIRE = "#A8A8A0"       # = PALETTE FenceColor (galvanised wire)
ROPE = "#B59A6A"             # bell pull rope (= BURLAP tone)
# --- props: delivery crate + house computer (배치 2026-11-06h wt-d, [초안]) ---
# Neutral wood and 90s beige plastic. The CRT glass is near-black: its glow is a
# runtime emission (ComputerScreenFx), not a base color - no green/blue phosphor.
CRATE_PINE = "#B09470"       # delivery crate planks (lighter than timber, not hay/gold)
CRATE_GAP = "#5E4A36"        # dark gaps between planks
CRT_BEIGE = "#D8CFB4"        # 90s beige plastic (monitor, tower, keyboard case)
CRT_BEIGE_DARK = "#B3AA8F"   # keycaps, vents, monitor stand
CRT_GLASS = "#23272A"        # CRT screen glass (emission slot)


# --- delivery truck (배치 2026-11-06h wt-d 2단계, [초안]) ----------------------
# Plain white small delivery pickup. Brake lights = warning amber (red is
# reserved for danger/warehouse) - the glow is a runtime emission.
TRUCK_WHITE = "#E6E1D3"      # body paint (off-white, not PAPER_WHITE trim)
TRUCK_GLASS = "#2E3338"      # windshield / side windows
BRAKE_AMBER = "#B8742E"      # brake/tail lens (off state; lit = runtime emission)


# --- whitebox -> model (배치 2026-11-06i wt-e, [초안]) ---------------------------
# Parts the runtime repaints by state keep their "full / idle" Tuning colour as
# the base, so the FBX reads right even before the first paint.
SPRAY_LID = "#C9CED6"        # spray tower tank lid = Tuning SprayTowerColor (empty = WARNING_ORANGE at runtime)
REPAIR_GREY = "#7A8692"      # repair post cabinet = Tuning AutoRepairColor
REPAIR_LAMP = "#FBEFD1"      # repair post beacon lens = Tuning AutoRepairColorWorking (state paint at runtime)
# --- crop duster biplane (경비행기, feature/crop-duster 2026-11-06, [초안]) --------
# Farm-machine yellow like the tractor / harvester (gold = harvest/special). No red
# stripes (red = warehouse/danger), no green (corn only). Hopper lid = WARNING_ORANGE
# (pesticide hazard), metal = STEEL_DARK, glass = TRUCK_GLASS - no new hex.
CROP_DUSTER_PAINT = GOLD
# --- vehicles (배치 19 wt-c, [초안]) ---------------------------------------------
# Army-surplus paint without green (green = corn state only): desert tan for the
# humvee, a darker warm drab (R >= G > B) for the old tank = Tuning ColorHumveeBody / ColorTankBody.
VEHICLE_TAN = "#8A7F5E"      # humvee body
VEHICLE_DRAB = "#5E5A4C"     # old tank hull / turret
TRACK_STEEL = "#34322F"      # tank tracks (darker than STEEL_DARK, warm)
# --- Texas environment (배치 27 wt-e, [초안]) ------------------------------------
# Scenery, not installations. Cactus = dusty sage, darker and far less saturated than
# corn leaf #4F8A2E (same reading as the windbreak olive - design-color-palette 녹 =
# 옥수수 전용 rule applies to UI/installations). Tumbleweed = pale dry straw-brown,
# greyer than HAY so it never reads as harvest gold. Mesquite = TREE_OLIVE + TRUNK,
# ranch water tower = CRATE_PINE / TIMBER / STEEL, radio = WOOD_STOCK / BURLAP /
# LIGHT_WARM (dial glow = runtime) - no new hex for those.
CACTUS = "#5E6B48"           # prickly pear pads / column cactus (dusty sage)
CACTUS_DARK = "#4A5538"      # cactus ribs / pad edges (shade of CACTUS)
TUMBLEWEED = "#9E8866"       # dry tumbleweed twigs
# --- ruined farms outside the map (배치 37 wt-c) ---------------------------------
# Every neighbour farm was wiped out by the swarm: dead corn = dusty grey-brown,
# greyer than withered leaf #B89A55 so it never reads as harvest gold; rust =
# brown (red stays danger/warehouse only); no green anywhere outside the farm
# (design-color-palette "폐허 농장"). Barn walls keep BARN_FADED.
RUIN_STALK = "#9C8A64"       # dead standing corn stalk (= Tuning B37RuinsStalkColor)
RUIN_STALK_DARK = "#7A6A4E"  # fallen / shaded dead stalk (= Tuning B37RuinsFallenColor)
RUIN_PAINT = "#B8B2A2"       # weathered house / truck paint (dirty off-white)
RUIN_DARK = "#2E2A26"        # caved-in holes, empty windows, interiors, tyres
RUST = "#6E5440"             # rusted steel (brown, not red)
RUIN_TRACTOR = "#8A7448"     # sun-faded tractor paint (washed-out mustard, not gold)
DEAD_WOOD = "#7D766A"        # bare dead tree bark (stripped windbreak)
DEAD_CEDAR = "#5E5850"       # dead cedar spire (darker grey-brown)
# --- county fair butter cow (배치 53 b53-d, design-skilltree-economy county-fair.md §5) ---
# Sculpted butter = pale cream-yellow: paler / less saturated than corn ear CORN_KERNEL #F2C230
# and GOLD #D9A43A (so it never reads as harvest gold or corn), warmer than LIGHT_WARM.
# = design-color-palette 월드 색 "버터 소" 줄 · Tuning.B53ButterColor.
BUTTER = "#F4DC8E"           # butter cow / sculptures
BUTTER_SHADE = "#E0C06A"     # butter base slab, melt drips / puddle (a step darker, wet)

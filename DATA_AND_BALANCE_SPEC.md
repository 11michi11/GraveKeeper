# Map, Data & Balance Specification — GraveKeeper

This document defines the hand-crafted graveyard topology, pathfinding rules, complete MVP content rosters, baseline numerical balance, and versioned save schemas. All numerical values are **v1 baseline targets** designed to live in data-driven TypeScript config modules (`src/data/`) for rapid playtest tuning.

---

## 1. Hand-Crafted Graveyard Map & Pathfinding

### 1.1 Radial Hub-and-Wings Topology
The graveyard is a single hand-crafted **square tilemap** (**`64×64` logical world units per square**, rendered with **`128×128 px` hi-res pixel-art textures** for rich 32-bit detail; suggested bounds **`96 × 96` squares** = `6144 × 6144` world units) anchored by a **large central Chapel building (visual `8×6` roof/spire, solid stone foundation `8×4`)** inside a spacious **Chapel Courtyard (`20×16` squares)**, with **5 gated Graveyard Zones** radiating outward around it.

- **Organic Environmental Framing:** Non-walkable `WALL` and perimeter areas are richly dressed with dark gothic cypress/orchard trees, mossy boulders, weathered stumps, overgrown mossy turf, and each Zone's cohesive perimeter walls & locked wrought-iron gates. **No static structure or prop renders a synthetic shadow underneath it** (only moving characters render a subtle ground shadow).
- **Viewport-to-Zone Scale:** At native `1.0×` camera zoom on a `1280×720` screen (~`20×11` visible squares), even **Zone 1** (`~28×19` squares spanning north of the Courtyard) extends comfortably beyond a single screen, encouraging active exploration and camera follow from Day 1.
  - **Automatic zoom:** `min(1, shorter screen side / 656)`, so at least about `10` squares are visible from top to bottom. A phone of `832×354` gets `0.54` (`24×10` squares).
  - **Mouse wheel (desktop):** multiplies the automatic zoom by `0.75` (farthest) to `1.5` (closest), `1.0` at first. Gun range and darkness do not change with the zoom.

```text
                    +----------------------------+
                    |      Zone 5 (30 plots)     |
                    |     [Outer Catacombs]      |
                    +-------------||-------------+
                                  ||
     +--------------------+  +----+----+  +--------------------+
     |       Zone 4       |  | Zone 1  |  |       Zone 2       |
     |    (25 plots)      |==|(10 plts)|==|    (15 plots)      |
     |   [West Ossuary]   |  +----+----+  |   [East Orchard]   |
     +---------+----------+       ||      +----------+---------+
               |          +-------+-------+          |
               +==========|   CHAPEL      |==========+
                          |  [8x4 Base]   |
                          |  + Courtyard  |
                          | (2x2/3x2 Stn) |
                          +-------+-------+
                                  ||
                    +-------------+--------------+
                    |      Zone 3 (20 plots)     |
                    |     [South Crypts]         |
                    +----------------------------+
```
*(Double bars `||` / `==` denote wrought-iron zone gates that open permanently once the preceding zone is 100% filled.)*

### 1.2 Tile Types, Multi-Square Landmarks & Layout Rules
Every **`64×64 px`** square has one primary `TileType`:
- `CHAPEL_FLOOR`: Walkable courtyard flooring inside the spacious **`20×16` Chapel Courtyard (`x = 38..57, y = 40..55`, North–South true centerline `x = 48.0`, even parity)**, locked to the **Rustic Cloister Yard (Option B — [`docs/art-references/ref_courtyard_option_b.jpg`](docs/art-references/ref_courtyard_option_b.jpg))** design: darker, rustically worn warm-brown cloister brickwork (`tile_chapel_floor`) base bays paired with prominent brighter warm sandstone bordered walkways (`tile_chapel_walkway`, chiseled cut-stone curb edging) spanning the `4×2` **Chapel Entrance Apron** (`x = 46..49, y = 48..49`, center `48.0`, framed symmetrically by front lanterns at `(45, 48)` and `(50, 48)`), the central `3×3` carved circular cross/sunburst **Medallion Plaza** (`chapel_medallion.png`) centered on exact world centerline **`(48.0, 51.5)`** (`x = 46.5..49.5, y = 50.0..53.0`, top-left `(46.5, 50.0)`, sitting dead-center beneath the Chapel doors and cross spire), and the `2×3` **South Grand Boulevard** (`x = 47..48, y = 53..55`, center `48.0`, framed symmetrically by south lanterns at `(45, 55)` and `(50, 55)`) leading straight into the `2×1` **South Zone 3 Gate** (`x = 47..48, y = 56`, `gate_locked_h2.png`, center `48.0`, aligned 1:1 with Zone 3's `47..48` central cobblestone spine), plus direct walkways to all 5 daytime stations (zero cramping, zero dead-end walkway stubs) and all 4 Courtyard Zone exits (`N/E/S/W`, aligned cleanly with each gateway width — including the `4×1` **North Archway** at `x = 46..49, y = 39`, center `48.0` — and blended into outer Zone cobblestones/dirt via weathered stone gateway thresholds), accented by subtle flat non-blocking sanctuary cosmetics (fallen autumn oak leaves and flush iron rainwater drain grates).
- `CHAPEL_BUILDING`: Impassable stone foundation footprint (`8×4` squares = `512×256 px`) of the grand central gothic Chapel landmark (slate roof, stained-glass rose window, buttresses, bell tower), placed at **`x = 44..51, y = 44..47`** (center `48.0`). Its visual sprite remains anchored identically (`chapelBottomY` at `y = 48`, rising across `8×6` tiles up through the upper roofline/spire), opening the visible courtyard flooring behind the Chapel (`y = 42..43`, total `4` north rows `y = 40..43`) for walking with smooth **translucent roof occlusion** (`alpha ~0.48`) whenever the Keeper walks behind the upper roofline/spire. Blocks movement and projectiles across the `8×4` foundation.
- `STATION`: **Multi-square** interactive station footprints well-spaced around the `20×16` Chapel Courtyard (`x = 38..57, y = 40..55`) with zero cramping and zero dead-end walkway stubs (clicking/tapping *any* square of a station opens its Action Dialog; blocks movement and projectiles): **Walk Behind, Not Through:** only the front row (`STATION_BASE_ROWS = 1`) of each station footprint, its base, is solid for movement and projectiles. The row behind it is roof, arch, or altar top and stays walkable, like the back of the Chapel; the station turns translucent while the Keeper stands behind it. The whole footprint can still be clicked/tapped. This rule applies to every future multi-square structure.
  - **Blacksmith Forge (`blacksmith`, `3×2` — `(39..41, 42..43)`):** `192×128 px` — furnace, anvil, bellows, canopy.
  - **Weapons Master Pavilion (`weapons_master`, `3×2` — `(54..56, 42..43)`):** `192×128 px` — weapon racks, archery target, training post.
  - **Sacrificial Altar Shrine (`sacrificial_altar`, `2×2` — `(39..40, 52..53)`):** `128×128 px` — dark obsidian shrine (dormant until unlocked).
  - **Chapel Altar Portico (`chapel_altar`, `2×2` — `(43..44, 52..53)`):** `128×128 px` — ornate sanctuary altar positioned cleanly on the southwest Courtyard plaza, well spaced from the Chapel steps, Medallion Plaza, and Sacrificial Altar.
  - **Chapel Bell Arch (`chapel_bell`, `2×2` — `(55..56, 52..53)`):** `128×128 px` — tall stone belfry arch with hanging brass bell.
- `ALLEY`: Walkable interior tile inside unlocked zones; valid for free placement of **Iron Spikes** and **Lantern Posts**. All 5 Zones share unified `tile_path_*` and `tile_dirt_*` textures visually differentiated into:
  - **Main Paths:** Worn cobblestone / stone-flagstone avenues linking the Courtyard, Zone gates, and grave plot clusters.
  - **Mossy Dirt / Earth:** Overgrown dark earth and sparse mossy grass filling the walkable spaces between main paths, blended organically into adjacent cobblestone edges and corners via the approved feathered transitions ([`docs/art-references/ref_path_dirt_transitions.jpg`](docs/art-references/ref_path_dirt_transitions.jpg), resolved by `src/game/core/groundTransitions.ts`).
  - **Walkable Floor Decals:** Flat, non-blocking gothic detail overlays (**skulls, bones, ferns/foliage, fallen leaves, weeds, pebbles, cracked stone**) placed across paths and dirt without obstructing movement or defense placement.
- `PLOT`: Square covered by a grave plot of a specific `zoneId` (`1–5`). **Grave Sizes:** `1×2` tiles (1 wide, 2 long) is the standard grave; `2×2` large graves are mixed in as landmarks, and `1×2` graves outnumber them in every Zone. All squares of a grave share one `plotId` and act as one plot: one funeral, one zombie, one selectable target. Size does not affect cost, tier, or zombie stats. Zone 1 has `7` standard and `3` large graves, Zone 2 `12`/`3`, Zone 3 `13`/`7`, Zone 4 `18`/`7`, Zone 5 `24`/`6` (`74`/`26` in total). Empty & occupied plots are solid low-ground obstacles for movement while allowing projectiles to pass over. **Graves in Rows:** graves stand inside walled sections and line up in rows or columns with other graves or monuments; monuments are mixed in among the graves. Every grave stands at least `3` tiles (Chebyshev distance) from any cobblestone avenue and at least `2` tiles from the Zone's border wall. **Free-Standing Graves & Monuments:** every grave and every 1×1 small structure has walkable ground on all `8` surrounding tiles. Neither may sit in a gap between two walls that end there, and no wall end may point straight at a small structure from `2` tiles away (it would look like a missing piece of wall). Single wall blocks with no wall neighbor are not left standing.
- `WALL`: Impassable zone-themed architectural wall or **1×1 small structure** (weathered statues, obelisks, broken pillars, shrines, sarcophagi, skull cairns, obsidian obelisks, and iron braziers) shaping the walled burial sections and Courtyard/Zone perimeters. **Blocks both movement and projectiles.** To eliminate sharp mid-wall material transitions, the central **Chapel Courtyard perimeter** uses weathered parish stone (`stone_wall`) and **each Zone uses one single consistent `wallVariant`** across its entire interior and perimeter (configured via `ZoneThemeConfig.wallVariant` in `src/data/zones.ts`; zero mid-zone wall mixing). Structural walls auto-tile with every adjacent structural wall and with `GATE` tiles.
  - **Shared 1-Tile Boundary Wall & No Parallel Different-Variant Walls:** Adjacent areas (Chapel Courtyard ↔ Zone, or Zone ↔ Zone) share a **single 1-tile boundary wall**. Two structural walls of **different `wallVariant`s** MUST NEVER run **parallel side-by-side** (a horizontal run stacked vertically against a horizontal run of another variant, or a vertical run stacked horizontally against a vertical run of another variant). Walls inside a Zone never touch a wall of another variant; at least one walkable tile separates them. Different variants meet only on the outer Zone borders, where they are drawn joined, so no false gap ever shows between them.
  - **Strict Courtyard Side Ownership & Floor Borders:** Only **true structural walls (`WALL` with `!smallStructure`)** act as flush non-feathered floor borders and use split quadrant neighbor underlays (`resolveWallSplitUnderlay`); in `resolveWallSplitUnderlay`, `'chapel'` flooring may **NEVER** bleed onto the outward Zone-facing half of Courtyard perimeter walls (`y = 39` north half, `y = 56` south half, `x = 37` west half, `x = 58` east half) or outside the Courtyard footprint. Free-standing 1×1 `smallStructure` monuments sit over normal feathered walkable ground (`tile_dirt_*` + `tile_path_blob`) and never suppress cobblestone feathering or stamp square unfeathered cobblestone patches beneath them.
  - Preloaded/archived 1-tile-thick iron barriers (`wall_iron_fence`, `wall_iron_grate`) remain available for standalone enclosures or gate framing if needed, rather than being spliced mid-wall into Zone masonry (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)).
- `GATE`: Impassable until `zoneId` unlocks (blocks movement and projectiles while locked), then converts to walkable `ALLEY`. The hand-crafted map (`src/data/mapLayout.ts`) defines **exact 10 multi-tile locked gateways** (`23` total `GATE` tiles across `10` spans; **zero 1-square gates exist on the map**) plus the always-open **Zone 1 North Archway** (`4×1` at `x = 46..49, y = 39`, center `48.0`):
  - **7 × Horizontal `2×1`** (`256×128 px` → `public/assets/tiles/gate_locked_h2.png`) — Courtyard South → Zone 3 `(47..48, 56)` (center `48.0`, aligned 1:1 with Zone 3's `47..48` central cobblestone spine) plus all 6 Zone-to-Zone passages: Zone 1↔2 `(59..60, 39)`, Zone 2↔3 `(62..63, 62)`, Zone 1↔4 `(35..36, 39)`, Zone 3↔4 `(32..33, 62)`, Zone 1↔5 west `(36..37, 19)`, and Zone 1↔5 east `(58..59, 19)`.
  - **1 × Horizontal `3×1`** (`384×128 px` → `public/assets/tiles/gate_locked_h3.png`) — Zone 1 North → Zone 5 center `(47..49, 19)`.
  - **2 × Vertical `1×3`** (`128×384 px` → `public/assets/tiles/gate_locked_v3.png`) — Courtyard East → Zone 2 `(58, 47..49)` and Courtyard West → Zone 4 `(37, 47..49)`.
  - Connected `GATE` tiles are grouped into typed `GateSpan` records by `src/game/core/gateLayout.ts` and rendered as **ONE cohesive multi-tile wrought-iron double-gate sprite** per gateway anchored only by the carved stone end-pillars, with **ZERO brick wall/curb underneath the swinging iron bars** (pure ground/cobblestone visible beneath and between the bars so the gate physically swings open when unlocked; locked to [`docs/art-references/ref_gates_multitile.jpg`](docs/art-references/ref_gates_multitile.jpg)). Every gateway—both the always-open **Zone 1 North Archway** (flanking wall ends `(45, 39)` and `(50, 39)` framed by `wall_stone_wall` end-piece pillars) and all **10 Zone gates**—is permanently framed by carved gothic stone end-pillars anchoring flanking wall ends and capping floor transition corners; unlocking a Zone hides only the iron doors, chain and padlock (door regions of `gate_locked_*`), leaving the two wall-matched end-pillars in place.

#### Burial Sections, Per-Zone Themes & Projectile Cover
- **Hand-Drawn Zone Plans:** Every Zone interior is drawn one character per square in `src/data/zonePlans.ts`; touching `P` squares form one grave. Each Zone consists of walled burial sections joined by straight avenues, with differing section sizes, staggered avenues, and varied entrances.
- **Obstacle Density** (`WALL`, `PLOT`, and 1×1 small structures as a share of the Zone interior) and minimum monument count:

  | Zone | Density range | Minimum monuments |
  | :--- | :--- | :--- |
  | 1 | 18–24% | 3 |
  | 2 | 18–24% | 8 |
  | 3 | 20–26% | 8 |
  | 4 | 22–28% | 8 |
  | 5 | 24–30% | 8 |

- **No One-Way Traps:** Closing off any single opening never cuts a grave off from the Chapel Courtyard. Dead ends are allowed but not required.
- **Avenues Run Up to Section Walls:** No strip of dirt or grass lies between an avenue and a section wall; grass meets an avenue only at section openings and in unwalled ground.
- **No Blocked Diagonals:** Two obstacles never touch only at their corners, so every gap that looks passable is passable.
- **No Large Empty Fields:** No fully open `4×4` patch of dirt.
- **Wall Craft:** Every `PLOT` and `GATE` is reachable from the Chapel Courtyard. **No solid `2×2` blocks:** no `2×2` square anywhere on the map may consist entirely of `WALL`/`PLOT` tiles (a single `2×2` grave is the only exception), so every wall is exactly one tile thick. **Wall Ends:** a path runs flush along a wall and up to its corners; only at a wall tip with dirt on both sides does the path feather, so the dirt continues around the tip. Where dirt and path meet around a wall corner, the underlay shows dirt (no square cobble patches). **Monument Spacing:** 1×1 small structures in the same Zone stay at least `3` tiles apart (Chebyshev distance), so they never form evenly spaced rows.
- **Main Avenues & Corridors:** Primary paths connecting the Chapel Courtyard to Zone gates remain **2–3 squares wide**; no avenue is ever a single square wide. Openings into burial sections are **1–2 squares wide**.
- **Projectile Blocking:** All solid structures (`WALL`, `CHAPEL_BUILDING`, `STATION`, locked `GATE`, and 1×1 decorative structures) **block player firearms and Blight Spitter bile projectiles** on impact, making wall corners meaningful combat cover.
- **Per-Zone Visual Themes (Single Consistent `wallVariant` per Zone; Zero Mid-Zone Wall Mixing):**
  - **Chapel Courtyard Perimeter:** `stone_wall` — classic weathered parish stone framing the warm sandstone sanctuary hub and its Zone gates.
  - **Zone 1 (North — Old Parish Yard):** `wallVariant: 'hedge'` (`smallStructures`: `statue`, `obelisk`) — cohesive vine-draped parish stone walls across all of Zone 1, accented by weathered statues & parish obelisks.
  - **Zone 2 (East — East Orchard):** `wallVariant: 'garden_wall'` (`smallStructures`: `shrine`, `statue`) — cohesive ivy-draped estate garden walls, gnarled orchard trees & mossy boulders, wayside stone shrines & weathered statues.
  - **Zone 3 (South — South Crypts):** `wallVariant: 'crypt_wall'` (`smallStructures`: `sarcophagus`, `broken_pillar`, `brazier`) — cohesive heavy carved crypt masonry, carved stone sarcophagi, cracked fluted stone pillars & glowing iron braziers.
  - **Zone 4 (West — West Ossuary):** `wallVariant: 'ossuary_wall'` (`smallStructures`: `skull_cairn`, `broken_pillar`, `brazier`) — cohesive bone-lined ossuary walls with irregular 1–2 plain-bay skull spacing (`wall_ossuary_wall` + `wall_ossuary_wall_plain`), stacked skull cairns, broken pillars & iron braziers.
  - **Zone 5 (Far North — Outer Catacombs):** `wallVariant: 'catacomb_wall'` (`smallStructures`: `obsidian_obelisk`, `brazier`, `statue`) — cohesive skull-free dark sculpted basalt catacomb walls, rune-carved obsidian obelisks, ember braziers & grim weathered statues.
  - *(Note: `wall_iron_fence` and `wall_iron_grate` remain preloaded/archived 1-tile-thick barrier assets in `public/assets/tiles/` for standalone enclosures or gate framing if needed, rather than being spliced mid-wall into Zone masonry.)*

### 1.3 Grid Pathfinding (BFS Flow-Field)
- During the Night phase, the game maintains a single **BFS distance flow-field** computed outward from the Gravekeeper's current square across all currently walkable squares (`CHAPEL_FLOOR`, `ALLEY`, open `GATE`).
- **Update cadence:** Recomputed whenever the player moves to a new square (throttled to max ~5 Hz), costing `< 0.5 ms` on a `96×96` grid even on mobile.
- **Trap & Lantern Walkability:** `ALLEY` squares containing **Iron Spikes** or **Lantern Posts** remain fully walkable with **no extra pathfinding penalty**, guaranteeing zombies march directly through chokepoint defenses rather than routing around them.
- **Local Separation:** Zombies follow the flow-field gradient toward the player plus lightweight boid separation so swarms don't collapse onto one exact pixel.

---

## 2. Graveyard Zones & Difficulty Progression

Filling all plots in Zone `N` immediately opens Zone `N+1`, increments `unlockedZone`, unlocks new station inventory/skills, and raises the baseline zombie power for newly dug **un-upgraded** plots.

| Zone | Plots Added | Cumulative Plots | Base Zombie HP / DMG Mult (Un-upgraded Plot) | Archetype Spawn Weights (Shambler / Ghoul / Spitter / Brute) | Unlocks on Entry |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | 10 | 10 | `1.00×` / `1.00×` | `65% / 25% / 10% / 0%` | Revolver; Shovel Sweep & Sanctuary Ward; Spikes & Lanterns Lv1; Funeral Speed Lv1; Plot Tier 1 (**Earth Grave**) |
| **2** | 15 | 25 | `1.20×` / `1.10×` | `45% / 30% / 18% / 7%` | **Blunderbuss**; Evade Roll & Hallowed Chains; Spikes/Lanterns Lv2; Funeral Speed Lv2; Plot Tier 2 (**Stone Headstone**) |
| **3** | 20 | 45 | `1.45×` / `1.25×` | `30% / 28% / 25% / 17%` | **Crossbow**; Fan Volley & Consecrated Bolt; Spikes/Lanterns Lv3; Funeral Speed Lv3; Plot Tier 3 (**Stone Tomb**) |
| **4** | 25 | 70 | `1.75×` / `1.40×` | `20% / 25% / 30% / 25%` | Tier 4 Firearm & Defense upgrades; Gravebreaker Shot & Lantern Flare; Plot Tier 4 (**Reinforced Crypt**) |
| **5** | 30 | 100 | `2.10×` / `1.60×` | `15% / 25% / 28% / 32%` | Tier 5 Max upgrades; Endgame skills (**Lead Tempest** & **Divine Judgment**); Plot Tier 5 (**Hallowed Vault**) |

*(Existing graves retain the zone multiplier from when they were buried, rewarding players who upgraded early plots while making fresh outer-zone graves noticeably more dangerous.)*

---

## 3. Funerals, Clock, Plots & Economy

### 3.1 Daylight Clock & Funeral Speed Upgrades
- Day window: **`08:00` → `22:00`** (`14` available hours).
- Mandatory minimum: **`1` funeral/day** (waived only if all 100 plots are filled).

| Funeral Tool Level | Unlock Zone | Gold Cost | Time per Funeral | Max Funerals / Day |
| :---: | :---: | :---: | :---: | :---: |
| **Lv 0** (Rusty Spade — Start) | 1 | — | **4.0 h** | 3 (`12h` used) |
| **Lv 1** (Iron Spade) | 1 | 80 Gold | **3.5 h** | 4 (`14h` used) |
| **Lv 2** (Tempered Shovel) | 2 | 180 Gold | **3.0 h** | 4 (`12h` used) |
| **Lv 3** (Master Grave-Spade) | 3 | 340 Gold | **2.5 h** | 5 (`12.5h` used) |
| **Lv 4** (Undertaker's Reliquary Spade) | 4 | 550 Gold | **2.0 h** | 7 (`14h` used) |

The player owns **one spade** from the start and upgrades it level by level in the Blacksmith's Upgrade tab. Spades are never on sale, and the own spade can never be sold. Rare variants: section 4.3.

### 3.2 Funeral Payouts & Plot Tiers (5 Tiers, 1 per Zone)
Base funeral payout scales slightly by zone (`Zone 1: 30 Gold / 15 Faith`, `+10 Gold / +5 Faith` per higher zone). One new Plot Tier unlocks with each Zone (`1..5`). Player-facing dialogs hide raw percentages and display only the qualitative strength wording below.

| Plot Tier | Unlock Zone | Extra Gold Cost | Player Description | Internal Zombie Weakening (`HP / DMG / SPD`) | Asset Notes |
| :--- | :---: | :---: | :--- | :---: | :--- |
| **Tier 1: Earth Grave** | 1 | `0 Gold` | *"Standard burial"* | `0% HP, 0% DMG, 0% SPD` | `tile_grave_{1x2,2x2}_t1.png` |
| **Tier 2: Stone Headstone** | 2 | `25 Gold` | *"Slightly weakens the risen dead"* | **-15% HP, -10% DMG, -8% SPD** | `tile_grave_{1x2,2x2}_t2.png` |
| **Tier 3: Stone Tomb** | 3 | `55 Gold` | *"Considerably weakens the risen dead"* | **-30% HP, -20% DMG, -16% SPD** | `tile_grave_{1x2,2x2}_t3.png` |
| **Tier 4: Reinforced Crypt** | 4 | `95 Gold` | *"Significantly weakens the risen dead"* | **-45% HP, -30% DMG, -24% SPD** | `tile_grave_{1x2,2x2}_t4.png` |
| **Tier 5: Hallowed Vault** | 5 | `150 Gold` | *"Massively weakens the risen dead"* | **-60% HP, -40% DMG, -32% SPD** | `tile_grave_{1x2,2x2}_t5.png` |

### 3.3 Global Upfront Resource Rule, Grave Consecration & Sacrificial Altar
- **Global Upfront Resource Rule:** The player **must already possess all required Gold, Faith, and/or Relics before performing any action**, even when that action generates resources (e.g., funeral rewards are never credited toward paying the same funeral's plot tier Gold cost or Faith consecration cost).
- **Consecrate During Funeral (3-Way Choice: None / Faith / Relic):** Directly inside the `Perform Funeral` dialog, the player may spend **`35 Faith`** (`+10 Faith` per higher Zone tier of the grave, paid upfront) OR **`1 Relic`** (paid upfront) → grave starts Consecrated (spawns **0 zombies** permanently).
- **Consecrate Existing Grave (Day):** Spend **`1 Relic`** OR **`35 Faith`** (`+10 Faith` per zone tier of the grave, paid upfront) → permanently disables spawning.
- **Sacrificial Altar:**
  - Unlock cost: **`40 Faith`**, paid at the Sacrificial Altar itself (available from Zone 1).
  - Conversion rate: **`1 Relic → 25 Faith`**.

---

## 4. Keeper Stats, Firearms & Rare Drops

### 4.1 Gravekeeper Base Stats & Mana Progression
- **Base HP:** `100` (restored to 100% at Dawn); **`0.6 s` post-hit invulnerability frames** on enemy/projectile hit (brief hit flash + subtle screen shake) so alley packs cannot instant-kill in one frame.
- **Move Speed:** `288 px/s` (`4.5 squares/s` on the `64×64 px` grid).
- **Base Max Mana:** `60` (restored to 100% at Dawn).
- **Max Mana Upgrades (Chapel Altar — Faith):** 5 levels (`+25 Max Mana` per level → up to `185 Max Mana`; costs `25 / 50 / 85 / 130 / 190 Faith`).

### 4.2 Gothic Firearms (Blacksmith — Gold)
All firearms feature **infinite continuous firing** (no reload lock, **no auto-aim** — desktop holds Left Mouse Button toward the mouse cursor; mobile drags the right thumb stick past its outer threshold to fire continuously in the stick's aim direction). The starter **Revolver** is active in Milestone 4; **Blunderbuss** & **Crossbow** unlock via the Blacksmith in Milestone 5. Each firearm can be upgraded across **5 levels** (`+15% damage` per level, max level capped by `unlockedZone`). **Every gun has its own level:** a normal gun and its rare variant are upgraded separately (same prices). Knockback is per shot; pellets share it equally.

| Firearm | Unlock Zone | Buy Cost | Base DMG | Fire Rate | Projectiles / Behavior | Range |
| :--- | :---: | :---: | :---: | :---: | :--- | :---: |
| **Revolver** *(Starter)* | 1 | Free | `14` | `3.2 /s` | 1 accurate fast round | `640 px` (10 squares) |
| **Blunderbuss** | 2 | `160 Gold` | `9 × 5` | `1.3 /s` | 5-pellet `36°` cone + light knockback | `352 px` (5.5 squares) |
| **Crossbow** | 3 | `280 Gold` | `34` | `1.5 /s` | 1 high-velocity bolt, pierces up to `2` enemies | `832 px` (13 squares) |

### 4.3 Rare Zombie-Dropped Weapons & Tools (Unique Modifiers)
Dropped rarely by slain zombies. The Blacksmith never offers them for sale, but upgrades them and buys spare guns back. They are equipped on the Keeper Screen. A found rare gun can be equipped at once at level 1, even if its normal gun is not on sale or owned yet. Each rare item replaces/enhances its base weapon or funeral tool with a unique passive modifier:

| Rare Item | Slot | Unique Passive Modifier |
| :--- | :--- | :--- |
| **5 rare spades** | Spade | See the table below. |
| **Silver-Lined Revolver** | Firearm | `+25%` bonus damage vs. **Dread Brutes** and **Blight Spitters**. |
| **Hellfire Blunderbuss** | Firearm | Pellets apply a 2s burn (`6 DPS`) and `+30%` knockback. |
| **Sanctified Crossbow** | Firearm | Bolts pierce `+2` extra enemies and deal `+20%` holy bonus damage inside Lantern light. |

**Rare spades**: one variant for each spade level. It is used **instead of** the own spade, has the funeral time of its level minus `0.5 h`, and one extra bonus. Its level is fixed: it cannot be upgraded, so a better own spade can overtake it. It drops only once its Zone is open, and not again while it is owned or lies on the ground.

| Rare Spade | Variant of | Drops from Zone | Funeral | Bonus | Value |
| :--- | :--- | :---: | :---: | :--- | :---: |
| **Blessed Spade** | Lv 0 Rusty Spade | 1 | `3.5 h` | Zombies from its graves have `15%` less HP (stacks with Plot Tiers) | `120 Gold` |
| **Gilded Undertaker's Shovel** | Lv 1 Iron Spade | 1 | `3.0 h` | `+20%` Gold & Faith from its funerals | `200 Gold` |
| **Relic Hunter's Shovel** *(new)* | Lv 2 Tempered Shovel | 2 | `2.5 h` | Zombies from its graves drop Relics more often (`+10` percentage points) | `320 Gold` |
| **Pallbearer's Grave-Spade** *(new)* | Lv 3 Master Grave-Spade | 3 | `2.0 h` | Zombies from its graves are `15%` slower (minimum speed still applies) | `480 Gold` |
| **Saint's Reliquary Spade** *(new)* | Lv 4 Undertaker's Reliquary Spade | 4 | `1.5 h` | Zombies from its graves have `15%` less HP and deal `15%` less damage | `700 Gold` |

### 4.4 Owned Items, Value & Selling
- Every owned gun is its own item with its own level (`1–5`), so several copies of a gun can have different levels. One gun is carried per night.
- **Starting items** (the Revolver and the own spade) can never be sold, whatever their level. Items in use cannot be sold either, but they can be upgraded.
- **Tier** means the item's level. **Inventory order:** items in use, rare items, highest Zone, highest level, then supplies. The inventory has no size limit; guns and spades take one slot each, potions and defenses stack (defenses per level).
- **Sale price** of every item: **`50%` of its value**, rounded down. Value = purchase price plus all upgrade costs paid. Dropped items have a fixed value instead of a purchase price. A spike or lantern is worth the shop price of its level.
- Sale prices of guns:

| Gun (Lv 1) | Sale Value |
| :--- | :--- |
| **Blunderbuss** | `80 Gold` |
| **Crossbow** | `140 Gold` |
| **Silver-Lined Revolver** | `100 Gold` |
| **Hellfire Blunderbuss** | `160 Gold` |
| **Sanctified Crossbow** | `220 Gold` |

---

## 5. Complete MVP Skill Roster (5 Martial + 5 Spirit)

Players have **4 customizable skill slots**. **1 Martial** and **1 Spirit** skill unlock per zone (**10 total skills**), scaling significantly in power for higher zones. Each learned skill can also be upgraded (`Lv 1 → Lv 3`) at its respective station.

**Skill Upgrades (`Lv 1 → Lv 3`):**
- **Damage skills:** `+25%` of the base damage per level (burning ground included).
- **Sanctuary Ward:** `+25%` of the base shield (`35 / 44 / 53 HP`) and of the base duration (`10 / 12.5 / 15 s`) per level.
- **Evade Roll:** cooldown `-1 s` per level.
- **Hallowed Chains:** hold `+0.5 s` per level (`2.5 / 3.0 / 3.5 s`). At **Lv 3** the chains also deal **`20 DMG` per second** to every caught zombie while the hold lasts (3 hits, `60 DMG`).

**Walls:** Martial shots (*Fan Volley*, *Gravebreaker Shot*, *Lead Tempest*) are stopped by walls like bullets. Spirit skills pass through walls. *Evade Roll* passes through zombies but not walls. *Gravebreaker Shot* ends at the first wall. The bullets of *Lead Tempest* come from where the Keeper stood when casting: a zombie behind a wall as seen from there is not hit. **Learning a skill** puts it into the first free slot automatically.

**Aimed skills:** Cast ranges from the Keeper to the centre of the circle: *Hallowed Chains* `560 px`, *Lantern Flare* `600 px`, *Lead Tempest* `640 px`, *Divine Judgment* `680 px`. A circle hits every zombie whose ground shadow touches it. A line starts at the Keeper's chest, like bullets, and hits every zombie whose body it touches. Damage over time lands every `0.5 s`, for *Hallowed Chains* every `1 s`. Lantern Post light raises skill damage as usual. All running effects end at Dawn, on death and with a new run.

**Landing:** Circle skills fall from the sky and work from the moment they land, on the zombies that are inside then. Mana and cooldown are spent when casting.
- *Hallowed Chains* and *Lantern Flare* land `0.25 s` after casting. Their durations start then.
- *Lead Tempest:* the first of its 10 hits lands `0.3 s` after casting, the last after `3.0 s`.
- *Divine Judgment:* spears of light fall for `0.6 s`, then the pillar strikes with the `180 DMG` and the stun. The burning ground (`4.0 s`) starts with the pillar.
- **The projectiles are only for show:** damage depends on standing in the circle at the time of a hit, never on being touched by a projectile. For *Lead Tempest* walls still protect.

### 5.1 Martial Skills (Weapons Master — Gold)

| Unlock Zone | Skill Name | Targeting | Learn Cost | Cooldown | Mana | MVP Effect (Lv 1 Baseline) |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **1** | **Shovel Sweep** | Instant (Aim Cone) | `45 Gold` | `4.0 s` | `0` | `140°` melee arc (`128 px` reach); `24 DMG` + strong knockback. |
| **2** | **Evade Roll** | Instant (Move Dir) | `110 Gold` | `5.5 s` | `0` | Quick `224 px` dash with `0.35 s` invulnerability frames; passes through enemies. |
| **3** | **Fan Volley** | Instant (Aim Cone) | `210 Gold` | `7.0 s` | `10` | Fires a rapid 7-shot spread (`60°`) dealing `18 DMG` per shot with mild knockback. |
| **4** | **Gravebreaker Shot** | **Pause-to-Aim (Line)** | `340 Gold` | `9.5 s` | `15` | High-caliber piercing line (`896 px` long, `40 px` wide); `95 DMG` to all zombies in line and a push as strong as *Shovel Sweep*, which ignores knockback resistance (Brutes). |
| **5** *(Endgame)* | **Lead Tempest** | **Pause-to-Aim (AoE Circle)** | `520 Gold` | `14.0 s` | `20` | Unleashes a `3.0 s` hail of silvered fire in a `224 px` radius (`220 total DMG` in 10 hits). Each hit pushes a little (`~20 px`) away from the casting spot, so zombies stay in the circle, and stops walking for `0.15 s`. Brutes resist half of the push. The Keeper can walk and shoot meanwhile. |

### 5.2 Spirit Skills (Chapel Altar — Faith)

| Unlock Zone | Skill Name | Targeting | Learn Cost | Cooldown | Mana | MVP Effect (Lv 1 Baseline) |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **1** | **Sanctuary Ward** | Instant (Self Buff) | `25 Faith` | `10.0 s` | `20` | Grants a `35 HP` holy shield and `+20%` move speed for `10.0 s`. The cooldown starts only when the shield is gone (time over or broken); until then the ward cannot be cast again. The speed lasts for the full time, also after the shield broke. |
| **2** | **Hallowed Chains** | **Pause-to-Aim (AoE Circle)** | `55 Faith` | `9.0 s` | `25` | Roots undead in a `176 px` radius for `2.5 s`, then slows them by `40%` for `3.0 s`. No damage before Lv 3. Held zombies cannot move or be pushed, but can still attack. Only zombies inside at the moment of casting are caught. |
| **3** | **Consecrated Bolt** | **Pause-to-Aim (Line)** | `105 Faith` | `8.0 s` | `30` | Fires a piercing radiant beam (`832 px`, `64 px` wide) dealing `80 Holy DMG` to all struck enemies. |
| **4** | **Lantern Flare** | **Pause-to-Aim (AoE Circle)** | `175 Faith` | `11.0 s` | `35` | Ignites a `192 px` zone for `4.5 s`, dealing `36 DPS` holy burn and weakening enemy damage (hits and bile) by `25%`. Works on every zombie inside, also on those that walk in later. |
| **5** *(Endgame)* | **Divine Judgment** | **Pause-to-Aim (AoE Circle)** | `280 Faith` | `16.0 s` | `50` | Calls a pillar of dawn (`256 px` radius): `180 instant Holy DMG`, `2.0 s` stun (no moving, no attacking), plus `40 DPS` consecrated ground for `4.0 s`, also for zombies that walk in later. |

---

## 6. Defenses & Consumables (Blacksmith — Gold)

### 6.1 Free-Placed Defenses (Non-Pickable, With Durability)
Once placed on an `ALLEY` square via the Daytime Building Bar, defenses **cannot be picked up**. They wear down during Night combat and are destroyed when durability reaches `0` (freeing the square again). Each spike and lantern is an item with its own level (`1–5`), and one level raises both of its numbers. The shop always sells exactly one version of each: level = `unlockedZone`. Held ones are upgraded one piece and one level at a time, up to `unlockedZone`; the cost is the difference between the two shop prices. Placed ones keep their level.

| Shop price | Lv 1 | Lv 2 | Lv 3 | Lv 4 | Lv 5 |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Iron Spikes** | `35` | `55` | `80` | `110` | `145` |
| **Lantern Post** | `50` | `75` | `105` | `140` | `180` |

| Defense | Lv 1 Price | Base Effect | Durability Model | Each Level Adds |
| :--- | :---: | :--- | :--- | :--- |
| **Iron Spikes** | `35 Gold` | Deals `12 DMG` to each zombie on the tile every `0.6 s` & slows zombies by `35%` while on tile. | **20 hits** (loses `1` durability per zombie hit; breaks at `0`). | `+8` hits and `+5` damage. |
| **Lantern Post** | `50 Gold` | Illuminates `192 px` radius (`3 squares`); zombies inside take `+20%` damage and move `20%` slower. | **3 Nights** (burns `1` oil/durability per survived night; burns out at `0`). | `+1` night and `+48 px` light radius. |

### 6.2 Potions (Blacksmith — Gold)
- **HP Potion:** `25 Gold` — Restores **`45 HP`** immediately (`Q` on desktop / left potion tap button on mobile). Potions are only used at Night and never wasted at full HP/Mana.
- **Mana Potion:** `25 Gold` — Restores **`45 Mana`** immediately (`E` on desktop / right potion tap button on mobile).

---

## 7. Enemy Archetypes, Staggered Spawning & Loot Tables

### 7.1 Zombie Archetype Base Stats (Zone 1, Un-upgraded Plot)

All zombie base movement speeds are tuned to stay at **`<= 50%`** of the Gravekeeper's **`288 px/s`** speed so packs are clearly kiteable through narrow alleys:

| Archetype | Base HP | Speed | Contact / Attack DMG | Behavior |
| :--- | :---: | :---: | :---: | :--- |
| **Shambler** | `36` | `115 px/s` *(~40% of Keeper)* | `10` (melee) | Standard pursuer; pressures in numbers. |
| **Ghoul** | `24` | `144 px/s` *(50% of Keeper)* | `8` (fast melee) | Fast rusher, clearly kiteable; punishes standing still. |
| **Blight Spitter** | `32` | `100 px/s` *(~35% of Keeper)* | `12` (ranged bile, `320 px/s` proj) | Stops at `~384 px` (`6 squares`) line-of-sight to fire telegraphed bile (`2.2 s` cooldown). |
| **Dread Brute** | `115` | `82 px/s` *(~28% of Keeper)* | `22` (heavy melee) | High-HP juggernaut; resists knockback by `50%`. |

**Body sizes** (at zoom 1; all types are drawn with their feet on the ground shadow):

| Archetype | Drawn, front view | Floor radius (walls, contact, queues) | Bullet target (width x height) |
| :--- | :---: | :---: | :---: |
| **Shambler** | `34x64 px` | `16 px` | `44x72 px` |
| **Ghoul** | `46x52 px` | `16 px` | `40x62 px` |
| **Blight Spitter** | `63x82 px` | `20 px` | `60x92 px` |
| **Dread Brute** | `78x115 px` | `26 px` | `76x122 px` |

- **Floor radius** is smaller than the drawn width on purpose: every type must fit through an opening `1` square (`64 px`) wide, and arms may overlap a neighbour or wall a little.
- **Right below a wall**, the upper part of a Brute (about `35 px`) cannot be hit, because the wall stops the bullet first. Shots at chest height always hit.

#### Effective Zombie Stat Formula
$$\text{FinalHP} = \text{BaseHP} \times \text{ZoneMult}_{\text{HP}} \times (1 - \text{PlotWeakening}_{\text{HP}}) \times (1 - \text{ToolWeakening}_{\text{HP}})$$
$$\text{FinalSpeed} = \max\Big(0.35 \times \text{BaseSpeed},\; \text{BaseSpeed} \times (1 - \text{speedWeakeningPct}) \times \prod(1 - \text{ActiveSlow}_{\text{i}})\Big)$$
*(The same multiplicative weakening pattern applies to HP, damage, and movement speed, clamped to a minimum floor of `0.35×` base stats so upgraded plots and stacked slows never produce zero-damage or frozen enemies.)*

- **Modifiable Zombie Movement Speed:** Zombie movement speed is a **modifiable stat** reduced by upgraded **Plot Tiers** (`speedWeakeningPct`: `0% / -8% / -16% / -24% / -32%`), **Lantern Post light** (`-20%`, Milestone 6), **Iron Spikes** (`-35%`, Milestone 6), and **AoE slow skills** (such as *Hallowed Chains* `-40%` and future AoE slow effects in Milestone 5).

### 7.2 Staggered Cluster Spawn Algorithm
At the start of Night (`22:00`):
1. Collect all occupied, unconsecrated graves (`activeGraves`). If `activeGraves.length === 0`, Night resolves immediately at Dawn.
2. Group `activeGraves` into spatial **nearby clusters** (3–6 graves per burst, prioritizing graves in adjacent pockets) so zombies emerge in cohesive local pockets instead of one chaotic instant flood.
3. Release bursts sequentially every **`4.5 s`** (or immediately when fewer than `3` living zombies remain on the field, keeping pacing snappy).
4. Each erupting grave plays a **`1.5 s` ground rumble + glowing crack telegraph** before spawning its assigned zombie.

### 7.3 Zombie Drop Tables (No Gold Drops)

| Archetype | Relic Drop Chance | Healing Soul Chance (`+15 HP`) | Rare Weapon / Tool Chance |
| :--- | :---: | :---: | :---: |
| **Shambler** | `10%` | `8%` | `0.5%` |
| **Ghoul** | `12%` | `10%` | `0.8%` |
| **Blight Spitter** | `18%` | `12%` | `1.5%` |
| **Dread Brute** | `40%` | `22%` | `5.0%` |

- Rare **guns** can drop any number of times. A rare **spade** is rolled only when its Zone is open and it is neither owned nor lying on the ground. A sold one can drop again.

---

## 8. Persistence & Save Schemas (`localStorage`)

Three independent keys isolate run state, arcade records, and user preferences:
- `gravekeeper_run_v1` — Active run save (cleared on Game Over).
- `gravekeeper_records_v1` — High scores & run history stats.
- `gravekeeper_settings_v1` — Audio & UX preferences.

### 8.1 Save-on-Demand & Dawn Auto-Save Semantics
- **At Dawn:** Automatically writes `gravekeeper_run_v1` with `phase: "day"`, `clockHours: 8`, full HP/Mana.
- **Save on Demand (During Day):** Immediately writes the exact current Day state (clock, resources, graves, traps, skills, inventory).
- **Save on Demand (During Night — Option A):** Writes the immutable **Start-of-Night checkpoint** captured when the player triggered `BEGIN_NIGHT` (full pre-night HP/Mana/loadout, `phase: "night_start"`). Reloading cleanly restarts the current night from `22:00` without mid-wave serialization glitches.

### 8.2 Schema Definitions (Conceptual Data Contracts)

#### `RunSaveV1` (`gravekeeper_run_v1`)
- `schemaVersion`: `1`
- `savedAtIso`: string
- `phase`: `"day" | "night_start"`
- `dayNumber`: number (`1+`)
- `nightsSurvived`: number (`0+`)
- `clockHours`: number (`8.0` – `22.0`)
- `funeralsDoneToday`: number
- `unlockedZone`: `1 | 2 | 3 | 4 | 5`
- `sacrificialAltarUnlocked`: boolean
- `resources`: `{ gold: number, faith: number, relics: number }`
- `potions`: `{ hp: number, mana: number }`
- `defenseInventory`: `{ ironSpikes: number[5], lanternPosts: number[5] }` (count per level)
- `keeper`:
  - `equippedGunId`: number
  - `equippedToolId`: string
  - `guns`: Array of `{ id: number, weaponId: string, level: number }` (rare variants and copies included)
  - `ownedRareItems`: `string[]` (rare spades only)
  - `funeralSpeedLevel`: number
  - `maxManaLevel`: number
  - `learnedSkills`: `Record<string, { level: number }>`
  - `skillLoadout`: `[string | null, string | null, string | null, string | null]`
- *(`defenseUpgrades` removed: the level belongs to each item)*
- `graves`: Array of `{ plotId: string, zoneId: number, plotTier: 1 | 2 | 3 | 4 | 5, consecrated: boolean, archetypeId: string, rareToolId: string | null }`
- `placedDefenses`: Array of `{ tileX: number, tileY: number, type: "iron_spikes" | "lantern_post", level: number, remainingDurability: number }`
- `runStats`: `{ totalFunerals: number, gravesConsecrated: number, zombiesSlain: number }`

#### `RecordsV1` (`gravekeeper_records_v1`)
- `schemaVersion`: `1`
- `bestNightsSurvived`: number
- `totalRunsPlayed`: number

#### `SettingsV1` (`gravekeeper_settings_v1`)
- `schemaVersion`: `1`
- `masterVolume`: number (`0..1`)
- `sfxVolume`: number (`0..1`)
- `musicVolume`: number (`0..1`)
- `screenShakeEnabled`: boolean

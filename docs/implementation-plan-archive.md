> Archive: full copy of [IMPLEMENTATION_PLAN.md](../IMPLEMENTATION_PLAN.md) as of 2026-12-25, before finished milestones were shortened.

# Implementation Plan — GraveKeeper

This plan translates [TECHNICAL_SPEC.md](../TECHNICAL_SPEC.md), [ART_DIRECTION_SPEC.md](../ART_DIRECTION_SPEC.md), [GAME_DESIGN_SPEC.md](../GAME_DESIGN_SPEC.md), [UI_AND_CONTROLS_SPEC.md](../UI_AND_CONTROLS_SPEC.md), and [DATA_AND_BALANCE_SPEC.md](../DATA_AND_BALANCE_SPEC.md) into **7 vertical, playable milestones**.

Each milestone produces a runnable build, preserves clean separation between pure TypeScript core logic (`src/game/core/`, `src/storage/`) and Phaser/Preact presentation, and finishes with automated unit tests (**Vitest**) plus manual desktop & mobile verification.

---

## Milestone Roadmap Overview

```mermaid
flowchart LR
    M1["M1: Scaffold,<br/>Data & Bridge"] --> M2["M2: Radial Map,<br/>Camera & Input"]
    M2 --> M3["M3: Day Loop,<br/>Funerals & Zones"]
    M3 --> M4["M4: Night Combat,<br/>BFS & Dawn Loop"]
    M4 --> M5["M5: Stations, 10 Skills<br/>& Pause-to-Aim"]
    M5 --> M6["M6: Defenses,<br/>Lighting & Audio"]
    M6 --> M7["M7: Saves, PWA<br/>& Polish"]
```

---

## Milestone 1: Project Scaffold, Data Modules & UI Bridge
**Goal:** Establish the Vite + TypeScript + Phaser 3 + Preact + Vitest workspace, crisp `32×32 px` pixel-art rendering pipeline, static data configs, and the typed Preact ↔ Phaser bridge.

### Deliverables
- **Tooling & Config:** `package.json`, `tsconfig.json`, `vite.config.ts` (including `vite-plugin-pwa` base setup), Vitest configuration, and directory scaffold matching `TECHNICAL_SPEC.md`.
- **Static Data Layer (`src/data/`):** Strongly typed data definitions for all 5 zones, 3 firearms, 5 rare drops, 10 skills (5 Martial + 5 Spirit), 4 zombie archetypes, 5 plot tiers, funeral speed levels, defenses, and potions from `DATA_AND_BALANCE_SPEC.md`.
- **Bridge Layer (`src/bridge/`):** Typed Event Bus and reactive HUD/Dialog snapshot store connecting Phaser simulation state to Preact components without 60 FPS DOM churn.
- **Rendering & Pixel Art Baseline:** `BootScene`, `PreloadScene`, and `GameplayScene` configured with `pixelArt: true`, `roundPixels: true`, `Phaser.Scale.RESIZE`, and DPR cap (`Math.min(devicePixelRatio, 2)`). Initial bootstrap placeholder atlas used only for M1 bring-up (superseded by the purpose-made hi-bit PNG pipeline in [ART_DIRECTION_SPEC.md](../ART_DIRECTION_SPEC.md)).
- **UI Shell (`src/ui/`):** Root Preact overlay (`pointer-events: none`), Title Screen shell, minimal HUD layout frame, and Mobile Portrait → **"Rotate Device to Landscape"** lock overlay.

### Exit Criteria
- `npm run build` and `npm test` pass with zero TypeScript errors.
- Game boots to Title Screen and transitions into the Phaser viewport with crisp pixel rendering.
- Resizing to mobile portrait displays the rotate overlay and pauses gameplay cleanly.

---

## Milestone 2: Hand-Crafted Radial Graveyard Map, Hi-Res 32-bit Dark Gothic Pixel Art, Camera & Unified Input
**Goal:** Deliver high-resolution 32-bit Dark Gothic Pixel Art (`128×128 px` texel density per `64×64` logical square, real PNG sprites & 4-way character sprite sheets in `public/assets/sprites/`, grounded static structures without synthetic drop shadows, rich main paths + mossy dirt + gothic floor decals), build the spacious **`96×96`** radial graveyard centered on a **large `8×6` Chapel building** with **multi-square (`2×2` / `3×2`) daytime stations** and 5 gated **Zones** (`10 / 15 / 20 / 25 / 30` plots = 100 total, hand-drawn walled burial sections joined by avenues, where even Zone 1 spans well beyond a single screen), plus smooth camera follow, tile collision, centered bottom HP/Mana + skill bar HUD, and unified Desktop + Mobile twin-stick controls.

### Deliverables
- **Hi-Res Dark Gothic Pixel-Art Assets (`public/assets/tiles/` & `public/assets/sprites/`) & Data (`src/data/`):**
  - Governed by **[ART_DIRECTION_SPEC.md](../ART_DIRECTION_SPEC.md)** and the canonical references in `docs/art-references/`.
  - Preloaded transparent PNG pixel-art sprites for the **Grand Gothic Chapel (`8×6`)**, all **5 multi-square daytime stations (`3×2` / `2×2`)**, **Lantern Posts**, and **environmental props** (gnarled oak trees, cypresses, mossy boulders). **No synthetic ground shadows under static structures or props.**
  - **4-Way Animated Character Sprite Sheet:** `4×4` (`Down`/`Left`/`Right`/`Up` × 4 frames, `128×160 px`/cell) walk + idle sprite sheet for the **Gravekeeper** (`public/assets/sprites/keeper_spritesheet.png`, with subtle runtime ground shadow beneath moving characters only).
  - Purpose-made `128×128 px` PNG terrain, walls, 1×1 monuments, walkable floor decals, gates, plots/graves, and iron spikes baked into `32×32` `RenderTexture` chunks in `GraveyardRenderer` (retiring legacy procedural `src/game/assets/generateTerrainTextures.ts`).
  - Sync all pixel speeds/ranges in `src/data/` to the `64×64` logical square grid (`DATA_AND_BALANCE_SPEC.md`) and standardize naming to **Zones** (`zoneId`, `unlockedZone`).
- **Hand-Crafted Radial Map (`src/data/mapLayout.ts` + `src/game/map/`):**
  - Large central **Chapel Building (visual `8×6`, solid stone foundation `8×4` at `x = 44..51, y = 44..47`, center `48.0`, `chapelBottomY` at `y = 48`)** framed by a spacious **Chapel Courtyard (`20×16`, `x = 38..57, y = 40..55`, North–South true centerline `x = 48.0`, even parity)** with `4` walkable north rows (`y = 40..43`, opening `y = 42..43` behind the Chapel with smooth **translucent roof occlusion** `alpha ~0.48` when the Keeper walks behind the upper roofline/spire) to the `4×1` **North Archway** (`x = 46..49, y = 39`, center `48.0`), `8` full front plaza rows (`y = 48..55`), a `4×2` **Chapel Entrance Apron** (`x = 46..49, y = 48..49`, front lanterns `(45, 48)` & `(50, 48)`), central `3×3` **Medallion Plaza** centered on exact world centerline **`(48.0, 51.5)`** (`x = 46.5..49.5, y = 50.0..53.0`, top-left `(46.5, 50.0)`), a `2×3` **South Grand Boulevard** (`x = 47..48, y = 53..55`, south lanterns `(45, 55)` & `(50, 55)`) straight into the `2×1` **South Zone 3 Gate** (`x = 47..48, y = 56`, `gate_locked_h2.png`, aligned 1:1 with Zone 3's `47..48` central cobblestone spine), and all 5 well-spaced multi-square stations (**Blacksmith `3×2` `(39..41, 42..43)`**, **Weapons Master `3×2` `(54..56, 42..43)`**, dormant **Sacrificial Altar `2×2` `(39..40, 52..53)`**, **Chapel Altar `2×2` `(43..44, 52..53)`**, **Chapel Bell `2×2` `(55..56, 52..53)`**).
  - 5 radially arranged, gated **Zones** (`Old Parish Yard`, `East Orchard`, `South Crypts`, `West Ossuary`, `Outer Catacombs`) with **hand-drawn walled burial sections** using **one single consistent `wallVariant` per Zone** (`hedge`, `garden_wall`, `crypt_wall`, `ossuary_wall`, `catacomb_wall`; Chapel Courtyard perimeter `stone_wall`) paired with 1×1 small structures, avenues at least `2` squares wide, `1–2` square section openings, and exact plot counts (`10, 15, 20, 25, 30`).
  - Tilemap renderer showing zone-themed obstacles, locked wrought-iron gates, empty plots, main paths vs. mossy dirt, floor decals, the Chapel landmark, and multi-square stations.
- **HUD Vitals Placement (`src/ui/`):**
  - Prominent **HP (left) & Mana (right)** bars stacked centered directly above the bottom action bar, matching the exact total width of the full action bar (`[HP Pot] [S1–S4] [MP Pot]`), left-to-right fill with centered numeric labels, and responsive height (`24–28 px` desktop / `18–20 px` mobile landscape).
- **Unified Input System (`src/input/`):**
  - `InputManager` emitting per-frame `InputState` (`move`, `aim`, `isFiring`, `skillTriggers`, `pause`).
  - **Desktop Adapter:** `WASD`/Arrows + world-space mouse aim + left-click fire + hotkeys (`1–4`, `Q`, `E`, `Esc`).
  - **Mobile Multi-Touch Adapter:** Independent floating Left Move Stick + Right Aim/Fire Stick (deadzone `0.15`, outer fire threshold `0.65`, Right Stick disabled during Day) + auto-switch between touch and mouse hints.
  - **Optional Gamepad Adapter:** Standard dual-stick mapping into `InputState`.
- **Daytime Square & Multi-Square Selection:** Hover border highlight (desktop) and tap detection (mobile) converting screen coordinates to `(tileX, tileY)`, highlighting the full footprint when targeting any square of a multi-square station.

### Exit Criteria
- Unit tests verify exact plot counts (`10 / 15 / 20 / 25 / 30` = 100), multi-square station footprints, central Chapel placement, and full alley connectivity when gates open.
- Gravekeeper walks smoothly through spacious alleys with camera follow and accurate collision against walls, Chapel building, locked gates, plots, and stations on both desktop (`WASD`) and mobile touch (virtual stick).

### Active Graphics Overhaul Backlog (M2.5 — Full Purpose-Made PNG Migration)
Tracks replacement of all placeholder/Canvas2D graphics to achieve full compliance with **[ART_DIRECTION_SPEC.md](../ART_DIRECTION_SPEC.md)** (under the mandatory **Sample-and-Approve Gate for All New Graphics** in `README.md` Rule #9):

#### Completed in M2.5
- [x] **Gravekeeper Hi-Bit Spritesheet:** Replaced placeholder `public/assets/sprites/keeper_spritesheet.png` with clean transparent RGBA `4×4` (`512×640 px`, `128×160 px`/cell) sheet matching [`docs/art-references/ref_keeper_spritesheet.jpg`](art-references/ref_keeper_spritesheet.jpg) (zero chroma fringe, aligned foot anchors, no baked ground shadow).
- [x] **Ground Tiles (`public/assets/tiles/`):** Produced seamless `128×128 px` PNGs for `tile_chapel_floor` (warmer/safer dressed sandstone sanctuary flagstones), `tile_path_0..1`, `tile_dirt_0..1`, and `tile_turf_0..1` following the blended Option A + Option B figure-ground rule (`ref_terrain_clean.jpg` + `ref_terrain_rich.jpg`).
- [x] **1×1 Small Structures (`public/assets/tiles/`):** Produced transparent RGBA `128×128 px` PNGs for all 8 `struct_*` monuments (`statue`, `obelisk`, `shrine`, `brazier`, `broken_pillar`, `skull_cairn`, `sarcophagus`, `obsidian_obelisk`) matching [`docs/art-references/ref_late_zones_monuments.jpg`](art-references/ref_late_zones_monuments.jpg).
- [x] **Plots, Grave Tiers, Spikes & Decals:** Produced `128×128 px` transparent RGBA PNGs for `tile_plot_empty`, `tile_grave_t1..t3`, `tile_grave_consecrated`, all 8 `decal_*` floor decals (`public/assets/tiles/`), and `defense_spikes.png` (`public/assets/sprites/`) matching [`docs/art-references/ref_graves_spikes_decals.jpg`](art-references/ref_graves_spikes_decals.jpg).
- [x] **Retire Procedural Terrain Generator:** Rebuilt `PreloadScene` and `GraveyardRenderer` from scratch to load pre-rendered PNGs + 47-tile blob auto-tiling (`src/game/core/wallAutoTile.ts` + `tests/wallAutoTile.test.ts`), and deleted `src/game/assets/generateTerrainTextures.ts`.
- [x] **Shambler Zombie Hi-Bit Spritesheet (M4 Ready):** Delivered `public/assets/sprites/zombie_shambler_spritesheet.png` (`512×640 px`, anchored by [`docs/art-references/ref_zombie_shambler_spritesheet.jpg`](art-references/ref_zombie_shambler_spritesheet.jpg)).
- [x] **Desktop Responsive UI Scaling:** Added `--u` viewport scaling in `src/ui/styles.css` for 1080p (16:9) and 1440p (16:9 & 21:9 ultrawide), leaving mobile landscape untouched.
- [x] **Hand-Crafted Wall Tops, Vertical Runs & `2×2+` Solid Roofs + Irregular Ossuary Skull Spacing + 1-Tile-Thick Iron Barrier Assets:** Replaced legacy wall-top textures across all 8 `WallVariant` sheets (`public/assets/tiles/wall_*.png`) plus companion `public/assets/tiles/wall_ossuary_wall_plain.png` using the 5 archived approved reference boards ([`docs/art-references/ref_single_walls_z1.jpg`](art-references/ref_single_walls_z1.jpg), [`docs/art-references/ref_single_walls_iron.jpg`](art-references/ref_single_walls_iron.jpg), [`docs/art-references/ref_single_walls_z2_z5.jpg`](art-references/ref_single_walls_z2_z5.jpg), [`docs/art-references/ref_solid_2x2_z1_z3.jpg`](art-references/ref_solid_2x2_z1_z3.jpg), [`docs/art-references/ref_solid_2x2_z4_z5.jpg`](art-references/ref_solid_2x2_z4_z5.jpg)). Implemented slim ~`50px`-wide single-wall coping runs, raised outer coping parapets enclosing recessed hand-painted stone roofs on `2×2+` bastions, `shouldUseOssuarySkullVariant(x, y)` in `src/game/core/wallAutoTile.ts` for irregular 1–2 plain-bay spacing between ossuary skull alcoves, strictly skull-free dark basalt arcades on `wall_catacomb_wall`, and kept `wall_iron_fence` / `wall_iron_grate` strictly as preloaded/archived 1-tile-thick barrier assets (never `2×2+` solid blocks or spliced mid-wall into Zone masonry). *(Zone 1 `wall_hedge.png` subsequently redesigned below per `ref_z1_vine_stone_wall.jpg`.)*

#### Final M2.5 Visual Polish & Remaining M4 Assets
- [x] **Single Consistent Wall Variant per Zone & Same-Variant Wall Auto-Tile Connectivity:** Update `ZoneThemeConfig` (`src/data/zones.ts`) from `primaryWall`/`secondaryWall` to a single `wallVariant` per Zone (`stone_wall` for Chapel Courtyard perimeter; `hedge` for Zone 1, `garden_wall` for Zone 2, `crypt_wall` for Zone 3, `ossuary_wall` for Zone 4, `catacomb_wall` for Zone 5), remove mid-zone wall mixing in `src/data/mapLayout.ts`, and update `src/game/core/wallAutoTile.ts` + `tests/wallAutoTile.test.ts` for structural wall connectivity (since extended so touching walls of any variant join, see the burial-section layout below).
- [x] **Zone 1 Wall Redesign (`wall_hedge.png` — Completed):** Locked to [`docs/art-references/ref_z1_vine_stone_wall.jpg`](art-references/ref_z1_vine_stone_wall.jpg). Replaced the legacy green bush-carpet top on `public/assets/tiles/wall_hedge.png` (`1024×768 px`, 47-tile blob sheet) with **weathered parish gothic stone coping, recessed irregular stone roof flagstones on `2×2+` bastions, and ashlar stone masonry walls densely overgrown with ~50% creeping dark-green ivy vines, woody tendrils, and moss**.
- [x] **3-Variant Multi-Tile Orientation-Aware Locked Gates (`gate_locked_h2.png`, `gate_locked_h3.png`, `gate_locked_v3.png` — Completed):** Locked to [`docs/art-references/ref_gates_multitile.jpg`](art-references/ref_gates_multitile.jpg) (replacing and deleting legacy `tile_gate_locked.png`). Covers all **10 map gateways** (`23` total `GATE` tiles across `10` spans; zero 1-square gates) in `src/data/mapLayout.ts` (**7 × Horizontal `2×1`** `256×128 px` Courtyard S → Z3 `(47..48, 56)` & all 6 Zone-to-Zone passages, **1 × Horizontal `3×1`** `384×128 px` Z1 N → Z5 center `(47..49, 19)`, **2 × Vertical `1×3`** `128×384 px` Courtyard E → Z2 `(58, 47..49)` & Courtyard W → Z4 `(37, 47..49)`) with **ONE cohesive multi-tile wrought-iron double-gate sprite per gateway** anchored by carved stone end-pillars and **ZERO brick wall/curb underneath the swinging iron bars**. Added pure `src/game/core/gateLayout.ts` (`GateSpan` grouping) + `tests/gateLayout.test.ts`, and rebuilt `PreloadScene` / `GraveyardRenderer` cleanly from scratch to spawn one sprite per multi-tile gateway.
- [x] **Chapel Courtyard Flooring — Rustic Cloister Yard (Option B — Completed):** Locked to [`docs/art-references/ref_courtyard_option_b.jpg`](art-references/ref_courtyard_option_b.jpg). Produced and integrated modular assets in `public/assets/tiles/`: `tile_chapel_floor.png` (`128×128 px` seamless opaque darker rustic warm-brown cloister brickwork base), `tile_chapel_walkway.png` (`512×512 px`, `4×4` grid of 16 cardinal `N|E|S|W` `128×128 px` frames for bright warm sandstone bordered station walkways with chiseled curb edging), `chapel_medallion.png` (`384×384 px` RGBA `3×3` tile flush carved gothic cross/sunburst central plaza ornament), and `decal_courtyard_drain.png` + `decal_courtyard_leaves.png` (`128×128 px` RGBA non-blocking sanctuary floor cosmetics), baked into `GraveyardRenderer`'s static chunks (with flush depth-1 central medallion).
- [x] **Organic Ground-Type Edge Transitions (`path` ↔ `dirt` — Completed):** Locked to [`docs/art-references/ref_path_dirt_transitions.jpg`](art-references/ref_path_dirt_transitions.jpg). Produced and integrated `public/assets/tiles/tile_path_blob.png` (`1024×768 px`, `8×6` grid of 47 canonical 8-neighbor `128×128 px` RGBA frames — feathered cool-slate cobblestone road with protruding/chipped border flagstones, creeping olive moss, and scattered pebbles), implemented pure neighbor-aware `src/game/core/groundTransitions.ts` + `tests/groundTransitions.test.ts`, and stamped `tile_path_blob.png` over `tile_dirt_*` directly into `GraveyardRenderer`'s static `32×32` chunks with zero runtime draw-call overhead.
- [x] **Spacious Chapel Courtyard Layout & True-Centerline Symmetry (`src/data/mapLayout.ts`):** Inside the `20×16` Courtyard (`x = 38..57, y = 40..55`, aligned to North–South true centerline **`x = 48.0`**, even parity), place the `8×6` Chapel Building at **`x = 44..51, y = 42..47`** (center `48.0`, preserving a clean `2`-tile northern promenade `y = 40..41` to the `4×1` North Archway `(46..49, 39)` while opening `8` full front plaza rows `y = 48..55`), lay the `4×2` **Chapel Entrance Apron** (`x = 46..49, y = 48..49`, center `48.0`, framed symmetrically by front lanterns `(45, 48)` & `(50, 48)`), center the `3×3` **Medallion Plaza** on exact world centerline **`(48.0, 51.5)`** (`x = 46.5..49.5, y = 50.0..53.0`, top-left `(46.5, 50.0)`, dead-center beneath the Chapel doors and cross spire), run the `2×3` **South Grand Boulevard** (`x = 47..48, y = 53..55`, center `48.0`, framed symmetrically by south lanterns `(45, 55)` & `(50, 55)`) straight to the `2×1` **South Zone 3 Gate** (`x = 47..48, y = 56`, `gate_locked_h2.png`, center `48.0`, aligned 1:1 with Zone 3's `47..48` central cobblestone spine), space all 5 stations cleanly with zero cramping and zero dead-end walkway stubs (`blacksmith` `3×2` `(39..41, 42..43)`, `weapons_master` `3×2` `(54..56, 42..43)`, `sacrificial_altar` `2×2` `(39..40, 52..53)`, `chapel_altar` `2×2` relocated to **`(43..44, 52..53)`**, `chapel_bell` `2×2` `(55..56, 52..53)`), and align Courtyard walkways cleanly with all 4 `N/E/S/W` gateway widths.
- [x] **Split Neighbor-Floor Underlay Beneath Transparent Walls & Wall-Flush Path Transitions (`GraveyardRenderer` & `src/game/core/groundTransitions.ts`):** Stop stamping unrelated `tile_turf` grass underneath transparent RGBA structural `WALL` tiles; inspect each wall tile's cardinal neighbors (`N, E, S, W`) during static chunk baking to render **split half/quadrant floor underlays** matching the exact floor on each side of the wall (so wall masonry itself acts as the physical border between floor types with zero stray grass strips), and update `src/game/core/groundTransitions.ts` + `tests/groundTransitions.test.ts` so `path` cobblestones running adjacent to walls extend **flush into the wall side** rather than pulling back into narrow dirt slivers.
- [x] **Universal Floor-Type Transitions — Courtyard Gateway Thresholds & Edge Curbs (`tile_courtyard_threshold.png` & `tile_courtyard_edge.png` — Completed):** Locked to [`docs/art-references/ref_courtyard_zone_transitions.jpg`](art-references/ref_courtyard_zone_transitions.jpg). Produced and integrated purpose-made hi-bit `512×128 px` (4 directional `128×128 px` frames) weathered stone gateway thresholds (`tile_courtyard_threshold.png`) and Courtyard border curbs (`tile_courtyard_edge.png`) aligned to all 4 Chapel Courtyard ↔ Zone gateways (`N/E/S/W`), blending warm sandstone & cloister brickwork organically into cold damp graveyard cobblestones & moss and baked directly into `GraveyardRenderer`'s static chunks with zero extra runtime draw calls.
- [x] **Universal Floor Blending Beneath 1×1 Monuments, Shared 1-Tile Boundary Wall & Strict Courtyard Side Ownership (`groundTransitions.ts`, `mapLayout.ts`, `GraveyardRenderer`):** Enforce that every boundary between two open/walkable floor types—**including tiles directly underneath 1×1 `smallStructure` monuments** (statues, obelisks, shrines, braziers, broken pillars, skull cairns, sarcophagi, obsidian obelisks)—renders with organic feathered transitions (`tile_dirt_*` + `tile_path_blob`), with only true structural walls (`WALL` with `!smallStructure`) acting as flush non-feathered floor borders and split quadrant neighbor underlays; enforce the **shared 1-tile boundary wall / no parallel side-by-side differing `wallVariant` runs** rule across `mapLayout.ts` (walls inside a Zone never touch another variant; variants meet only on the outer Zone borders); and enforce **Strict Courtyard Side Ownership** in `resolveWallSplitUnderlay` so `'chapel'` flooring never bleeds onto the outward Zone-facing half of Courtyard perimeter walls (`y = 39` north half, `y = 56` south half, `x = 37` west half, `x = 58` east half) or outside the Courtyard footprint.
- [x] **Single-Tile-Thick Walls (No Solid `2×2` Walls):** No `2×2` square of `WALL`/`PLOT` tiles anywhere, and one connected walkable area per Zone. Layout approved by the user.
- [x] **Hand-Drawn Burial-Section Layout (`src/data/zonePlans.ts`, approved by the user):** All 5 Zones are walled burial sections joined by avenues, with graves in rows, monuments mixed in, at least two ways to every grave, no blocked diagonals, and touching walls of different variants drawn joined. Graves stand at least 3 tiles from avenues and 2 from the Zone edge, and avenues run right up to section walls.
- [x] **Grave Sizes (approved by the user):** `1×2` standard graves and `2×2` large graves (74 / 26) replace the `1×1` plots in all 5 Zones.
- [ ] **Grave Art for `1×2` and `2×2`:** Bespoke Nano Banana art via Sample-and-Approve; enlarged `1×1` PNGs are placeholders until then.
- [x] **Free-Standing Graves & Monuments:** Graves and small structures have walkable ground on all 4 sides and never read as part of a wall line.
- [x] **Final Gateway Pillar Art & Option B Unified Walls + Pillars Cohesion Pass (Nano Banana / Gemini — Completed):** Locked to [`docs/art-references/ref_gateway_pillars.jpg`](art-references/ref_gateway_pillars.jpg) and [`docs/art-references/ref_option_b_unified_walls.jpg`](art-references/ref_option_b_unified_walls.jpg) under the **Highest Visual Cohesion** rule. Regenerated all 6 live single-tile wall families (`wall_stone_wall.png`, `wall_hedge.png`, `wall_garden_wall.png`, `wall_crypt_wall.png`, `wall_ossuary_wall.png` + `wall_ossuary_wall_plain.png`, `wall_catacomb_wall.png`, packed cleanly into canonical `1024×768` 47-tile slots) together with **`public/assets/tiles/gate_pillars.png`** (`896×128 px`, `7×1` strip of `128×128 px` frames `0..6`) from the exact same cohesive Nano Banana sheets (eliminating older stitched wall seams and palette/grain drift), kept `gate_locked_h2/h3/v3.png` untouched (iron doors tucked cleanly behind horizontal pillars and hidden on Zone unlock), extended `wallAutoTile.ts` so Zone 1 North Archway flanking walls `(45, 39)` and `(50, 39)` connect flush into the archway pillars, and preserved `gatePillar` collision on vertical Courtyard gate pillar tiles per [ART_DIRECTION_SPEC.md](../ART_DIRECTION_SPEC.md) Section 5.1 & 6.2.
- [x] **Locked-Zone Animated Cold-Slate Mist (`zoneMist.ts` + `ZoneMistRenderer.ts` — Completed):** Pure core module `src/game/core/zoneMist.ts` (unit-tested in `tests/zoneMist.test.ts`) + `src/game/map/ZoneMistRenderer.ts` rendering the 4-pass Cold Slate hi-bit (`2 px` `NEAREST`, Light Bayer 4×4 dithering, 3 opposing NE/SW/NW vapor decks at `1.5×` drift speed) locked-zone fog sea, protruding 1×1 monument and interior wall coping tops with soft vertical base-fade, upper translucent vapor veil, floating spectral pixel motes, and ~`1.6 s` swirling wispy dissolve on Zone unlock (zero runtime work once unlocked).
- [ ] **Remaining Nano Banana Assets (Pending Sample-and-Approve, Dec 25 Reset):** Deliver transparent RGBA `4×4` zombie spritesheets for `zombie_ghoul_spritesheet.png`, `zombie_blight_spitter_spritesheet.png`, and `zombie_dread_brute_spritesheet.png` *(in M4, all 4 archetypes use full distinct stats/AI/projectiles with `Ghoul`, `Blight Spitter`, and `Dread Brute` temporarily rendered via distinct scaled & tinted placeholder variants of approved `zombie_shambler_spritesheet.png` — Option A pending Dec 25 quota reset)*, bespoke 4-way **Gravekeeper shooting animation spritesheet** `keeper_shoot_spritesheet.png` (`4×4` hi-bit matching `keeper_spritesheet.png`), bespoke grave tier sprites `tile_grave_t4.png` (Reinforced Crypt) and `tile_grave_t5.png` (Hallowed Vault) *(temporarily reusing `tile_grave_t3.png`)*, and the bespoke PWA app icon.

---

## Milestone 3: Day Phase Loop, Funerals, Square Action Picker & Zone Unlocks *(Done)*
**Goal:** Deliver the complete daytime management loop—interacting with squares within reach (`<= 2.5` tiles) to perform funerals directly, advance the clock, upgrade plots with upfront Gold payment, consecrate graves, signpost Dusk, and unlock zones.

### Deliverables
- **Pure Core Systems (`src/game/core/`):**
  - `dayLoop.ts`: `08:00–22:00` clock arithmetic, funeral duration by tool level/rare modifier, Dusk detection (`clockHours + duration > 22`), and mandatory 1-funeral check (waived when all 100 plots are filled).
  - `graves.ts`: Plot occupancy, plot tiers (`1–5`, 1 unlocked per Zone), random zone-weighted zombie archetype assignment, consecration (Relic or Faith), zone completion detection (`unlockedZone: 1 → 5`).
  - `economy.ts`: Global Upfront Resource Rule — upfront Gold/Faith/Relic balance validation across all actions (including Tier 2 `25 Gold`, Tier 3 `55 Gold`, Tier 4 `95 Gold`, Tier 5 `150 Gold` and Faith consecration before burial rewards are credited), and funeral payouts scaled by zone and tool modifiers.
- **Daytime Interaction Proximity (`<= 2.5` tiles), 1-Step Direct Funeral Dialog & Tile Action Picker (`src/ui/dialogs/`):**
  - Clicking/tapping a plot, occupied grave, alley, station, or locked gate during Day requires the Gravekeeper to be within **`2.5` tiles** (measured from the Gravekeeper's position to the closest edge/square of the target tile or multi-square station footprint). Clicking/tapping an out-of-range target displays a non-blocking `"Move closer to interact"` toast, and desktop hover highlights visually differentiate in-range vs. out-of-range targets.
  - Clicking/tapping an in-range **Empty Grave Plot** opens the **`Perform Funeral` Dialog directly (1-step)** — showing only unlocked Plot Tiers (`1–5`, qualitative wording only, clean prices), 3-way consecration choice (None / Faith / Relic, upfront), clock preview (`08:00 → 12:00`), and Gold/Faith payout preview — rather than an intermediate 1-button picker.
  - Other in-range daytime targets open the contextual Tile Action Picker (`Occupied Grave`, `Alley`, `Locked Gate`) or dedicated `Station` dialog, including occupied unconsecrated grave inspection and post-burial consecration (Faith or Relic).
- **Zone Unlock Flow:** Filling the final plot of Zone `N` unlocks the gate tiles to Zone `N+1`, hides only the iron doors, chain, and padlock (`GATE_DOOR_REGIONS` of `gate_locked_*`), leaving the permanent wall-matched `gate_pillars` sprites intact, smoothly dissolves the newly unlocked Zone's Cold Slate mist (~`1.6 s` swirling wispy erosion), updates walkable collision, and fires a toast notification (*"Zone 2 Unlocked!"*).
- **Top HUD, Dusk Signposting & Begin Night / Chapel Bell Trigger:**
  - Live clock, phase badge, Gold/Faith/Relics counters, Nights Survived, and **Begin Night** button (plus Chapel Bell square) enabled once `canStartNight` is true (`>= 1` funeral complete, or waived when all 100 plots are filled).
  - Once remaining daylight is less than the current funeral duration (`clockHours + duration > 22`), no further funerals can be started, a subtle **Dusk toast** notifies the player (*"Dusk reached — ring the Chapel Bell or press Begin Night when ready"*), and the HUD **Begin Night** button visually highlights/pulses.
  - Clicking **Begin Night** or ringing the **Chapel Bell** (once `canStartNight` is true) now launches live **Milestone 4 Night Combat**.

### Exit Criteria
- Comprehensive Vitest suite covering clock bounds, funeral speed tiers, upfront plot tier Gold payment, Dusk detection (`>= 20:00`), interaction proximity (`<= 2.5` tiles), mandatory funeral gating, consecration rules (Faith & Relic upfront), multi-day transitions, Zone `1 → 5` unlocks, and the 100-plot filled edge case.
- Player can manually perform funerals via the 1-step direct `Perform Funeral` Dialog within `2.5` tiles, observe clock advancement and Dusk signposting, consecrate graves, place defenses via the Daytime Building Bar (single-placement auto-exit), trigger the Milestone 3 `Begin Night` / Chapel Bell placeholder summary toast, and physically walk through newly opened Zone 2 gates.

#### M3 Pass 2 Refinement Checklist
- [x] **5 Plot Tiers (`1–5`, 1 per Zone) & Simplified `Perform Funeral` Dialog:** Earth Grave (`0 Gold`), Stone Headstone (`25 Gold`), Stone Tomb (`55 Gold`), Reinforced Crypt (`95 Gold`), Hallowed Vault (`150 Gold`); show only unlocked tiers with *"Unlock more zones to see better options."* when `unlockedZone < 5`, hide raw weakening percentages (qualitative wording only), clean prices without redundant `"Need X gold upfront"` text, and remove all debug coordinate footers / internal tile type labels from player-facing dialogs.
- [x] **Global Upfront Resource Rule & 3-Way Consecration During Funeral:** Enforce upfront Gold/Faith/Relic validation across all actions (funeral rewards never pay for the same funeral); offer **None / Faith (`35` + `10/zone`) / Relic (`1`)** consecration directly inside `Perform Funeral`.
- [x] **Dialog Rules (`DialogFrame`):** Red X instead of Cancel/Close, one tap on a grave performs the funeral, and no scrolling on landscape phones (rules in `UI_AND_CONTROLS_SPEC.md` Section 6).
- [x] **Dusk Threshold (`>= 20:00`), Manual Night Start & 3 Animated Lighting Moods:** Night never starts automatically; enable Chapel Bell / **Begin Night** at `>= 20:00`; implement `src/game/core/lighting.ts` + `src/game/map/DayNightLightingRenderer.ts` with smooth crossfades between Day (`08:00–19:59`), Dusk (`>= 20:00`), and Night (warm light pools around Keeper belt lantern, Chapel windows, Courtyard lanterns, Lantern Posts, consecrated grave candles, and braziers).
- [x] **Permanent Cold-Slate Mist on Non-Unlockable `VOID` + Protruding Tops Everywhere:** Extend `zoneMist.ts` / `ZoneMistRenderer.ts` so outer `VOID` areas carry permanent non-dissolving Cold Slate mist merging seamlessly with locked Zones `2–5`, with outer gnarled oak/cypress tree crowns and boulders protruding above the lower fog sea (`tile_turf` 100% hidden).
- [x] **Daytime Building Bar & Single-Placement Auto-Exit:** Keep HP & Mana Vitals bars during Day, hide potions and 4 combat skill slots, display selectable defense slots (Iron Spikes, Lantern Post with inventory counts) entering reach-gated Build Mode (`<= 2.5` tiles) with ghost preview; auto-exit Build Mode after placing one structure; clicking empty `ALLEY` outside Build Mode opens no dialog; switch back to Combat Skill Bar during Night.

---

## Milestone 4: Night Combat, BFS Pathfinding, Firearms, Enemies & Dawn Loop
**Goal:** Make the full Day ↔ Night survival loop playable from start to Game Over.

### Deliverables
- **BFS Flow-Field Pathfinding (`src/game/core/flowField.ts`):**
  - Grid BFS distance field recomputed from the Gravekeeper's tile (throttled ≤ 5 Hz) across walkable tiles (`CHAPEL_FLOOR`, `ALLEY`, open `GATE`), treating traps/lanterns as zero-penalty walkable tiles.
  - Smooth vector sampling + lightweight enemy separation to prevent stacking.
- **Staggered Cluster Spawner (`src/game/core/spawner.ts`):**
  - Groups active unconsecrated graves into nearby clusters (3–6 graves/burst), releases bursts every `4.5 s` (or early when < 3 zombies remain), and plays a `1.5 s` rumble/glow telegraph before eruption.
  - Immediate Dawn resolution if `0` active graves exist.
- **Combat & 4 Enemy Archetypes (`src/game/core/combat.ts`, `src/game/core/loot.ts`, `src/game/systems/NightCombatManager.ts`):**
  - Projectiles, hit particles, floating damage numbers (`1.0 s` rise & fade), always-visible crisp pixel HP bars above all living zombies, and zombies. All solid structures (`WALL`, `CHAPEL_BUILDING`, `STATION`, locked `GATE`, and 1×1 small structures) **block projectiles** (firearms and Blight Spitter bile); low grave `PLOT` tiles allow projectiles to pass over.
  - **Twin-Stick Firing (No Auto-Aim):** Desktop holds Left Mouse Button to fire continuously toward the mouse cursor; mobile drags the right thumb stick past its outer deadzone/fire threshold to auto-fire continuously in the stick's aim direction.
  - **Firearms:** Starter **Revolver** active for M4 (continuous infinite firing). **Blunderbuss** & **Crossbow** unlock in Milestone 5 Blacksmith; defense combat ticks remain in Milestone 6.
  - **Keeper Hit Feedback:** **`0.6 s` post-hit invulnerability frames** (brief hit flash + subtle screen shake) so alley zombie packs cannot instant-kill in one frame.
  - **Off-Screen Last-Zombie Directional Indicator:** When all scheduled spawn bursts have erupted and only **1 living zombie** remains outside the visible camera view, display a crisp screen-edge directional arrow/pip pointing toward it.
  - **Enemies (Option A Pending Dec 25 Reset):** **Shambler**, **Ghoul**, **Blight Spitter** (telegraphed ranged bile), and **Dread Brute** (high HP, knockback resistance) with full distinct stats/AI/projectiles and the multiplicative `Base × Zone × Plot × Tool` stat formula. `Shambler` uses approved `zombie_shambler_spritesheet.png` ([`docs/art-references/ref_zombie_shambler_spritesheet.jpg`](art-references/ref_zombie_shambler_spritesheet.jpg)); `Ghoul`, `Blight Spitter`, and `Dread Brute` temporarily render as distinct scaled & tinted placeholder variants until bespoke Nano Banana sheets pass Sample-and-Approve after the Dec 25 reset.
- **Loot & Dawn Resolution:**
  - Zombies drop **Relics**, **Healing Souls** (`+15 HP` instant heal), and **Rare Weapons/Tools** (*changed in M5:* rare guns can repeat, each rare spade drops once). Never drop Gold.
  - Proximity auto-pickup during combat; auto-magnetize all remaining loot to the Gravekeeper at Dawn.
  - Dawn restores HP & Mana to 100%, increments `nightsSurvived`, resets clock to `08:00`, and reopens daytime stations.
- **Game Over Flow:** Reaching `0 HP` triggers the Game Over summary screen (Nights Survived, stats, Play Again / Main Menu).

### Exit Criteria
- Unit tests for BFS pathfinding around walls/alleys, zombie stat formula + `0.35×` floor clamp, drop table & rare-item deduplication, and Dawn state transitions.
- Playable end-to-end multi-night arcade survival loop on both desktop and mobile controls.

#### M4 Implementation Checklist
- [x] Pure `src/game/core/flowField.ts` (BFS flow-field, ≤ 5 Hz recompute, zero-penalty traps/lanterns) + unit tests.
- [x] Pure `src/game/core/spawner.ts` (spatial clusters 3–6 graves, `4.5 s` cadence / early `< 3` trigger, `1.5 s` telegraph, 0-grave immediate Dawn) + unit tests.
- [x] Pure `src/game/core/combat.ts` (`Base × Zone × Plot × Tool` formula with `0.35×` floor, projectile blocking, `0.6 s` i-frames, knockback) + unit tests.
- [x] Pure `src/game/core/loot.ts` (Relics, Healing Souls, rare gear, zero Gold drops) + unit tests. *(M5 replaced the duplicate rule: rare guns repeat, rare spades drop once.)*
- [x] `src/game/systems/NightCombatManager.ts` (projectiles/enemies/particles/floating damage numbers `1.0 s`, always-visible zombie HP bars, Option A placeholder variants for Ghoul/Spitter/Brute, off-screen last-zombie directional indicator, Revolver continuous twin-stick firing without auto-aim, Dawn loot magnet & restore, Game Over flow).
- [ ] Object pooling for zombies, pickups, and floating text: not built; only needed if crowded nights stutter.
- [x] No duplicate rare drops: an item still lying on the ground cannot drop again. *(Since M5 this applies only to rare spades.)*
- [x] Walk behind stations: only the front base row of each station is solid, like the Chapel.
- [x] Wire live Night Combat launch from Chapel Bell / **Begin Night** in `GameplayScene` and update HUD (`Night N — X Remaining`, `0 Gold` label for Tier 1 Earth Grave).
- [x] Full verification: `vitest`, `tsc --noEmit`, `vite build`.

---

## Milestone 5: Daytime Stations, 10-Skill System & Pause-to-Aim Targeting
**Goal:** Implement all 4 Chapel Courtyard stations, all 10 progressive skills (5 Martial + 5 Spirit), 4-slot customizable loadout, HP/Mana potions, and Pause-to-Aim targeting UX.

### Build Steps (playtest after each)
- [x] **Step 1 — Shops:** all 4 station dialogs, both new guns, rare items, spades, potions, Max Mana, and working Iron Spikes & Lantern Posts (combat effects, wear, upgrades; moved here from Milestone 6). Skills can already be learned, upgraded, and slotted.
- [x] **Step 2 — Instant Skills:** *Shovel Sweep*, *Sanctuary Ward*, *Evade Roll*, *Fan Volley*, cooldowns, and Mana.
- [x] **Step 3 — Keeper Screen:** Equipment and Skills tabs, own copies of guns, selling guns; shops only sell and upgrade.
- [ ] **Step 4 — Aimed Skills:** pause-to-aim and the other 6 skills.

### Deliverables
- **Daytime Station Dialogs (`src/ui/dialogs/`, built on `DialogFrame` and its dialog rules):**
  - **Blacksmith (Gold):** Buy/upgrade/sell Firearms (Revolver, Blunderbuss, Crossbow + zombie-dropped Rare Variants), Funeral Speed upgrades (`Lv 0–4`), HP & Mana Potions, and Iron Spikes / Lantern Posts inventory + blueprint upgrades.
  - **Weapons Master (Gold):** Learn & upgrade (`Lv 1–3`) the **5 Martial skills** unlocked per zone.
  - **Chapel Altar (Faith):** Learn & upgrade (`Lv 1–3`) the **5 Spirit skills** unlocked per zone, upgrade **Max Mana (`Lv 0–5`)**, and unlock the **Sacrificial Altar** (`40 Faith`).
  - **Sacrificial Altar:** Convert **Relics → Faith** (`1 → 25`, Sacrifice 1 or Sacrifice All).
- **Keeper Screen (`PlayerDialog.tsx`):** Equipment tab (gun and rare spade slots, supplies) and Skills tab (4 slots); changes by Day, view-only at Night.
- **Bottom Action Bar (`src/ui/hud/`):**
  - **4 customizable Skill Slots (`S1–S4`)** with cooldown sweeps, Mana indicators, and desktop hotkeys (`1–4`).
  - **2 flanking Potion Buttons** (HP `Q`, Mana `E`) with inventory counters.
- **Pause-to-Aim State Machine & All 10 Skills (`src/game/core/skills.ts`, `NightCombatManager.ts`):**
  - Instant skills: *Shovel Sweep*, *Sanctuary Ward*, *Evade Roll*, *Fan Volley*.
  - Pause-to-Aim skills (`TargetingPaused` freezes combat, renders canvas AoE/line preview; Desktop left-click cast / right-click or `Esc` cancel; Mobile drag-to-place + explicit **Cast / Cancel** buttons): *Hallowed Chains*, *Consecrated Bolt*, *Gravebreaker Shot*, *Lantern Flare*, *Lead Tempest*, *Divine Judgment*.

### Exit Criteria
- Unit tests for zone-gated unlocks (1 Martial + 1 Spirit per zone), Mana/cooldown validation, skill loadout slotting, potion usage, and Relic sacrifice math.
- Manual test confirming Pause-to-Aim cancels cleanly with zero Mana/cooldown spent, and casts accurately on both desktop and mobile Option B controls.

---

## Milestone 6: Free-Placed Defenses, Dark Gothic Lighting & Audio
**Goal:** Add tactical alleyway defenses with durability and upgrades, atmospheric night lighting, and mobile-safe Web Audio feedback.

### Deliverables
- **Defense Placement & Lifecycle (`src/game/core/defenses.ts`) — moved to Milestone 5, Step 1:**
  - Tile Action Picker on empty `ALLEY` squares places **Iron Spikes** or **Lantern Posts** from inventory; occupied defense squares display remaining durability (non-pickable).
  - **Iron Spikes:** `0.6 s` damage/slow tick on zombies walking across tile; decrements durability per hit; breaks at `0` freeing the tile. Upgrade tracks: **Durability** & **Damage** (zone-gated).
  - **Lantern Posts:** Radial weaken (`+20%` damage taken) + slow (`20%`) aura for zombies inside light; decrements `1` oil/durability at Dawn; burns out at `0` freeing the tile. Upgrade tracks: **Durability** & **Light Radius** (zone-gated).
- **Dark Gothic Night Lighting & Visual Polish:**
  - Soft darkness overlay during Night with additive/cutout radial illumination around the Gravekeeper, active Lantern Posts, weapon muzzle flashes, and holy magic skills.
  - Final visual QA pass across all `128×128 px` hi-bit dark gothic PNG tiles, graves (empty, tiers 1–5, consecrated), defenses (`defense_spikes.png`, `defense_lantern.png`), central Chapel, multi-square stations, and `4×4` character/zombie spritesheets per [ART_DIRECTION_SPEC.md](../ART_DIRECTION_SPEC.md) (zero procedural Canvas2D textures remaining).
- **Audio Manager (`src/game/systems/audio.ts`):**
  - Web Audio SFX (revolver/blunderbuss/crossbow shots, shovel sweep, holy magic casts, grave spawn rumble, zombie hit/death, pickup chime, funeral bell, dawn chord) + optional subtle gothic ambient loop.
  - First-gesture mobile Safari/Chrome audio unlock + Master/SFX/Music volume sliders and Screen Shake toggle in Settings.

### Exit Criteria
- Unit tests verifying Iron Spike hit durability expiration, Lantern Post nightly burn-down, and Blacksmith defense upgrade scaling.
- Playtest confirms zombies path directly across alley traps, lantern auras visibly illuminate and weaken zombies at night, and audio unlocks cleanly on mobile browsers.

---

## Milestone 7: Save System (Dawn Auto-Save & Save on Demand), PWA & Release QA
**Goal:** Harden persistence, offline PWA packaging, mobile ergonomics, and end-to-end playability.

### Deliverables
- **Persistence (`src/storage/saveManager.ts`):**
  - Versioned `localStorage` schemas from `DATA_AND_BALANCE_SPEC.md`: `gravekeeper_run_v1`, `gravekeeper_records_v1`, `gravekeeper_settings_v1`.
  - **Dawn Auto-Save:** Automatically saves clean Day start state after Dawn resolution.
  - **Save on Demand (Pause Menu):** Saves exact Day state during Day, or immutable **Start-of-Night checkpoint** (`phase: "night_start"`) during Night.
  - **Continue Run** on Title Screen; active run save automatically cleared on Game Over while preserving High Score & Settings.
  - Safe schema validation & graceful fallback if `localStorage` is corrupted or unavailable.
- **PWA & Production Packaging:**
  - [x] **Mobile PWA Installability & Fullscreen Toggle:** Complete Web App Manifest in `vite.config.ts` (`id`, `start_url`, and `scope` aligned to `base`, `display: "fullscreen"`, `orientation: "landscape"`), `192×192` / `512×512` / `512×512` `maskable` placeholder PNG icons in `public/` (derived from approved `chapel_medallion.png`), iOS standalone meta tags in `index.html` (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-touch-icon`), `vite-plugin-pwa` service worker for offline play, and top-right Fullscreen toggle button (`src/ui/fullscreen.ts`).
  - [ ] **Bespoke Nano Banana App Icon:** Replace placeholder PWA icons once a bespoke icon is sampled and approved (queued with the Dec 25 asset batch).
- **QA, Performance & Balance Pass:**
  - Verify stable 60 FPS under heavy Zone 3–5 zombie counts (pool sizing, zero per-frame allocations).
  - Touch ergonomics audit (`>= 44×44 px` hit targets, zero thumb-stick / bottom-bar overlap, safe-area inset checks).
  - Full run balance tuning (Gold/Faith pacing across Zones 1–5, potion & defense costs, endgame skill impact).

### Exit Criteria
- Unit tests covering `RunSaveV1` round-trip serialization, Start-of-Night checkpoint recovery, Game Over cleanup, and corrupted-save resilience.
- Production `vite build` passes within the `< 2 MB` core bundle target; full playthrough verified on desktop and mobile landscape.

---

## Cross-Cutting Definition of Done (Every Milestone)
1. Pure simulation rules (`src/game/core/`, `src/storage/`) have passing **Vitest** unit tests.
2. Zero TypeScript errors (`tsc --noEmit`) and clean production build (`vite build`).
3. Verified on both **Desktop** (`WASD` + Mouse) and **Mobile Landscape** (touch viewport + safe areas).
4. Specs remain the single source of truth—any balance or architectural adjustment discovered during implementation is reflected back into the relevant `*_SPEC.md` file.

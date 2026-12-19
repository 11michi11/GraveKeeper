# Development Log — GraveKeeper

Chronological log of implementation progress, architectural & art-direction decisions, visual milestones, and verification status.

> **Update rule:** Update this file after **every implementation iteration**, before starting the next one, so work can be recovered after a session crash. Record what changed, what is done / in progress / not started, real verification results, and next steps, and keep the **Current Snapshot** in sync. Log long-running or parallel work as in progress **before** launching it. See [AGENTS.md](AGENTS.md).

---

## Current Snapshot (2026-12-19)

| Milestone | Status | Notes |
| :--- | :--- | :--- |
| **M1 — Scaffold, Data & Bridge** | Done | Vite + TypeScript + Phaser 3 + Preact + Vitest + PWA scaffold, static data, typed bridge. |
| **M2 — Radial Map, Camera & Unified Input** | Done | `96×96` radial graveyard, `8×6` Chapel, 5 multi-square stations, 100 plots across 5 Zones, camera & desktop/mobile input. |
| **M2.5 — Hi-Bit PNG Overhaul & Desktop UI Scaling** | In Progress — 3 visual fixes specced, not implemented (Entry 8) | All hi-bit PNG tiles, 9 hand-crafted 47-tile wall sheets (incl. Zone 1 ~50%-ivy parish stone), 3 multi-tile locked gates, spacious Option B Rustic Cloister Courtyard, Courtyard ↔ Zone gateway thresholds & curbs, split neighbor-floor wall underlays, wall-flush 47-tile `path` ↔ `dirt` blob transitions, Keeper & Shambler sheets, and desktop `--u` scaling complete. **Open:** floor blending beneath 1×1 monuments, shared boundary walls + Courtyard side ownership, and permanent gate-pillars. |
| **M3 — Day Phase Loop, Funerals & Zone Unlocks** | Done | Pure day-loop/economy/graves core, 1-step Funeral & Consecration dialogs, `2.5`-tile proximity gating, live plot texture swaps, automatic Zone gate unlocks, and dusk/Chapel Bell Begin Night hook. |
| **M4 — Night Combat, BFS, Firearms & Enemies** | Next Up | Needs 3 remaining `4×4` zombie spritesheets (`ghoul`, `blight_spitter`, `dread_brute`) via Sample-and-Approve. |
| **M5 — Daytime Stations, 10 Skills & Pause-to-Aim** | Planned | — |
| **M6 — Defenses, Lighting & Audio** | Planned | — |
| **M7 — Saves, PWA & Polish** | Planned | — |

**Latest Verified Build (M3 + M2.5 except the 3 open fixes in Entry 8):**
- `npm run typecheck` (`tsc --noEmit`): **0 errors**
- `npm test` (`vitest run`): **12 test files, 77/77 tests passing**
- `npm run build` (`vite build` + PWA): **Clean build** (`dist/sw.js`, `dist/manifest.webmanifest`)

---

## Entry 8 — 2026-12-19 · M2.5 Visual & Topology Fixes — Specs Updated, Implementation NOT Started (Session Interrupted)

### Status
The previous session ended (quota exhausted) right after launching two parallel tasks: open-gate/pillar PNG extraction and the map/core/test rebuild. **Neither left any output in the repository.** Only the spec updates landed.

| Work item | Status |
| :--- | :--- |
| Spec updates (`ART_DIRECTION`, `TECHNICAL`, `GAME_DESIGN`, `DATA_AND_BALANCE`, `IMPLEMENTATION_PLAN`) | Done |
| Bug 1 — feathered ground beneath 1×1 monuments | Not started |
| Bug 2 — shared 1-tile boundary walls + strict Courtyard side ownership | Not started |
| Bug 3 — `gate_open_h2/h3/v3.png`, `gate_pillar.png` and renderer swap | Not started |

### Findings in the Current Code (measured on `createGraveyardMap()`)
- **Bug 1:** `isPathBlobConnectedNeighbor` (`groundTransitions.ts`) treats every `WALL` as connected, including `smallStructure` monuments. **132** path tiles border a monument and lose their feathering there; `GraveyardRenderer` also still stamps split underlays beneath monuments.
- **Bug 2a:** **13** parallel side-by-side runs (`>= 2` tiles) of differing `wallVariant`s: 6 along the Courtyard perimeter, 7 along Zone ↔ Zone borders.
- **Bug 2b:** `resolveWallSplitUnderlay` has no side-ownership rule. **32** Courtyard perimeter wall tiles show `'chapel'` floor on their outward half (13 on the north wall, the rest on the west, east and south walls).
- **Bug 3:** None of the 4 PNGs exist. `GateTextureKey` only covers `gate_locked_*`, and `updateUnlockedZone` hides the whole gate sprite, so the stone pillars disappear on unlock.
- **Test gap:** The 77 passing tests do not cover these rules, so a green suite does not mean the fixes are in.

### Also Noted
- `GraveyardRenderer.ts` was last modified after Entry 7 was written. It registers a `'full'` `128×128` frame before the floor quadrants and stamps ground tiles with `'__BASE'`, so Phaser's `firstFrame` cannot collapse to a `64×64` quadrant. Entry 7 does not mention this.

### Verification (current working tree)
- `npm run typecheck`: **0 errors** · `npm test`: **12 files, 77/77 passing** · `npm run build`: **clean**. Not checked visually in a browser.

### Next Steps
1. Extract the 4 open-gate/pillar PNGs from the approved `gate_locked_*` sheets and present them for review (Rule #9).
2. Rebuild `groundTransitions.ts`, `mapLayout.ts` and `gateLayout.ts`, with tests asserting zero parallel differing-variant runs, zero outward `'chapel'` underlays, and feathering around monuments.
3. Rebuild `PreloadScene.ts` and `GraveyardRenderer.ts` for the new gate assets and monument ground, then verify in the browser.

---

## Entry 7 — 2026-12-19 · M2.5 Follow-Up Polish Complete — Courtyard ↔ Zone Transitions, Split Wall Underlays & Spacious Courtyard Layout

### What Changed
- **Courtyard ↔ Zone Gateway Thresholds & Edge Curbs (`docs/art-references/ref_courtyard_zone_transitions.jpg`):**
  - Integrated approved `512×128 px` 4-frame directional sheets `public/assets/tiles/tile_courtyard_threshold.png` and `public/assets/tiles/tile_courtyard_edge.png` into `PreloadScene.ts` (now loading **60** assets total: 34 single tiles + 13 tile spritesheets + 11 static sprites + 2 character sheets).
  - Stamped `tile_courtyard_edge` onto Courtyard perimeter gateway tiles (`getCourtyardEdgeDirections`) and `tile_courtyard_threshold` onto bordering Zone `ALLEY`/`GATE` tiles (`getCourtyardThresholdDirection`, prior to floor decals) inside `GraveyardRenderer`'s static chunks with zero extra runtime draw calls.
- **Split Quadrant Neighbor-Floor Underlays Beneath Transparent Walls & Wall-Flush Paths:**
  - Registered `64×64` sub-quadrant frames (`qTL`, `qTR`, `qBL`, `qBR`) on all 7 base ground textures in `GraveyardRenderer.ts` and consumed `resolveWallSplitUnderlay(map, x, y)` so opposite sides of separating walls carry their exact neighbor floor right up to the wall midline (fast-pathing uniform walls to a single full-tile draw).
  - Kept wall-adjacent `path` cobblestones running flush into walls via `computePathBlobIndex`.
- **Spacious Chapel Courtyard Layout (`src/data/mapLayout.ts` & `src/game/core/groundTransitions.ts`):**
  - Shifted the `8×6` Chapel Building north to `(44..51, 42..47)`, anchored the `3×3` Medallion Plaza at `(47..49, 50..52)` (spawn `(48, 51)`), spaced all 5 daytime stations cleanly (including `chapel_altar` at `(43..44, 52..53)`), and aligned Courtyard sandstone walkways flush with all 4 `N/E/S/W` gateway widths.
- **Clean From-Scratch Rebuilds & Verification:**
  - Rebuilt `src/game/scenes/PreloadScene.ts` and `src/game/map/GraveyardRenderer.ts` cleanly from scratch per Rule #8 and updated `ART_DIRECTION_SPEC.md` & `IMPLEMENTATION_PLAN.md`.
  - Verified **12 test files, 77/77 tests passing**, `0` TypeScript errors, `60/60` preloaded assets present on disk, and clean production PWA build.

---

## Entry 6 — 2026-12-19 · M2.5 Visual Polish Complete (100%) — Zone 1 Vine-Stone Walls, Multi-Tile Gates, Option B Courtyard & Organic Path Transitions

### What Changed
- **All 4 Final M2.5 Visual Polish Assets & Core Helpers Completed:**
  1. **Zone 1 Vine-Draped Parish Stone Wall (`wall_hedge.png`):** Replaced legacy bush-carpet top with weathered parish gothic stone coping, recessed irregular flagstone `2×2+` roofs, and ~50% ivy-draped ashlar masonry (`docs/art-references/ref_z1_vine_stone_wall.jpg`).
  2. **3-Variant Orientation-Aware Multi-Tile Locked Gates (`gate_locked_h2.png`, `gate_locked_h3.png`, `gate_locked_v3.png`):** Replaced and deleted legacy `public/assets/tiles/tile_gate_locked.png` with continuous multi-tile wrought-iron double-gate sprites anchored by carved stone end-pillars and zero curb under the bars, backed by pure `src/game/core/gateLayout.ts` + `tests/gateLayout.test.ts`.
  3. **Chapel Courtyard Flooring — Rustic Cloister Yard (Option B):** Integrated warm-brown cloister brickwork (`tile_chapel_floor.png`), 16-frame sandstone bordered station walkways (`tile_chapel_walkway.png`), flush `3×3` carved central plaza medallion (`chapel_medallion.png` at depth `1`), and flat iron drain / oak leaf cosmetics (`decal_courtyard_drain.png`, `decal_courtyard_leaves.png`).
  4. **Organic `path` ↔ `dirt` Ground Transitions (`tile_path_blob.png`):** Integrated the 47-frame 8-neighbor feathered cobblestone blob sheet stamped over continuous `tile_dirt_*` during static `32×32` chunk baking via `src/game/core/groundTransitions.ts` + `tests/groundTransitions.test.ts` (zero extra runtime draw calls).
- **Clean From-Scratch Renderer & Preloader Rebuilds:**
  - Rebuilt `src/game/scenes/PreloadScene.ts` (34 single tile images + 11 tile spritesheets + 11 static sprites + 2 animated character sheets; zero legacy `tile_gate_locked` references) and `src/game/map/GraveyardRenderer.ts` cleanly from scratch per Rule #8.
  - Verified full suite passing: **12 test files, 73/73 tests passing**, `0` TypeScript errors, and clean production PWA build.

---

## Entry 5 — 2026-12-19 · Milestone 3 — Day Phase Loop, Funerals, Tile Action Picker & Zone Unlocks

### What Changed
- **Pure Daytime Simulation Core (`src/game/core/`):**
  - Implemented `economy.ts` (Gold/Faith/Relic wallet, funeral payouts with rare tool multipliers, upfront plot-tier spending, Faith/Relic consecration), `dayLoop.ts` (`08:00`–`22:00` discrete clock, funeral duration hours, dusk detection, `canStartNight`, `2.5`-tile interaction proximity check), and `graves.ts` (immutable `DaySimulationState`, weighted Zone zombie archetype rolls, plot occupation, post-funeral consecration, and automatic sequential Zone `1 → 5` unlocks).
  - Added 17 new unit tests across `tests/economy.test.ts`, `tests/dayLoop.test.ts`, and `tests/graves.test.ts` (bringing suite total to 9 files / 60 passing tests).
- **Bridge & Preact UI (`src/bridge/`, `src/ui/`):**
  - Extended `HudSnapshot` (`isDusk`), `ActiveDialog` (`funeral`, `occupiedGrave`, action-aware `tilePicker`), and `GameIntent` (`PERFORM_FUNERAL`, `CONSECRATE_GRAVE`, `PLACE_DEFENSE`, `BEGIN_NIGHT`).
  - Built 1-step `FuneralDialog` (clock preview, payout, 3 plot tiers with unlock/gold gating, optional Relic consecration toggle), `OccupiedGraveDialog` (consecrated status, assigned undead archetype, Faith/Relic consecration), action-driven `TilePickerDialog` (Chapel Bell, station previews, locked gate progress, alley defenses), and dusk-ready HUD styling.
- **Phaser Scene & Map Renderer Integration (Rebuilt From Scratch):**
  - Rebuilt `src/game/map/GraveyardRenderer.ts` cleanly from scratch, preserving `32×32` `RenderTexture` chunk baking, 47-tile blob auto-tiling, and Y-sorted landmarks while adding `updatePlotVisual(plotId, plotTier, consecrated)` (`tile_grave_t1`/`t2`/`t3`/`consecrated`) and `resetAllPlots()`.
  - Rebuilt `src/game/scenes/GameplayScene.ts` cleanly from scratch with live `DaySimulationState`, `2.5`-tile proximity hover/click feedback (distinct in-range vs. muted out-of-range highlights), direct 1-step empty-plot funeral flow, occupied grave inspection/consecration, Chapel Bell / station / locked-gate / alley pickers, automatic gate unlocking on Zone completion, dusk notifications, and clean `START_NEW_RUN` reset.

---

## Entry 4 — 2026-12-19 · Hand-Crafted 47-Tile Walls, Single Wall Variant per Zone & Ground-Transition Specs (`d1945a8`)

### What Changed
- **Art Direction Grill & Archived Wall Reference Boards:**
  - Sampled and approved 5 hand-crafted hi-bit wall concept boards archived in `docs/art-references/`:
    - `ref_single_walls_z1.jpg`, `ref_single_walls_iron.jpg`, `ref_single_walls_z2_z5.jpg` (slim ~`50px`-wide coping & organic thorny hedge single walls, corners, and true 3/4 vertical/horizontal transparent iron barriers).
    - `ref_solid_2x2_z1_z3.jpg`, `ref_solid_2x2_z4_z5.jpg` (raised coping parapets enclosing recessed hand-painted flagstone/ivy/thicket roofs on `2×2+` solid bastions, plus irregular skull spacing on ossuary walls).
- **Rebuilt All 9 Wall Auto-Tile Spritesheets (`public/assets/tiles/wall_*.png`, `1024×768 px`):**
  - Replaced programmatically stretched wall-top strips with hand-crafted coping parapets, toroidally quilted recessed roofs, and authentic 3/4 wall elevations cropped directly from the approved boards.
  - Added companion `public/assets/tiles/wall_ossuary_wall_plain.png` (plain gothic stone arch bays, zero skulls) and pure helper `shouldUseOssuarySkullVariant(x, y)` in `src/game/core/wallAutoTile.ts` producing deterministic **irregular 1-tile and 2-tile plain-bay spacing** between ossuary skull alcoves.
  - Kept `wall_catacomb_wall` strictly skull-free dark basalt arcades.
- **Single Consistent Wall Variant per Zone & Same-Variant Auto-Tiling:**
  - Simplified `ZoneThemeConfig` (`src/data/zones.ts`) from `primaryWall`/`secondaryWall` mixing to a single cohesive `wallVariant` per Zone to eliminate sharp mid-wall material transitions:
    - **Chapel Courtyard Perimeter:** `stone_wall`
    - **Zone 1 (`Old Parish Yard`):** `hedge`
    - **Zone 2 (`East Orchard`):** `garden_wall`
    - **Zone 3 (`South Crypts`):** `crypt_wall`
    - **Zone 4 (`West Ossuary`):** `ossuary_wall` (+ `wall_ossuary_wall_plain`)
    - **Zone 5 (`Outer Catacombs`):** `catacomb_wall`
  - Rebuilt `src/data/mapLayout.ts` and `src/game/core/wallAutoTile.ts` cleanly from scratch so walls only auto-connect to adjacent structural walls sharing the **exact same `wallVariant`** (or `GATE` tiles), keeping area borders crisp.
- **Ground-Transition Spec & `15:00` Scheduled Sample Session:**
  - Codified **Organic Ground-Type Edge Transitions (`tile_path_*` ↔ `tile_dirt_*`)** across `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, `GAME_DESIGN_SPEC.md`, and `IMPLEMENTATION_PLAN.md` to eliminate sharp 90° grid seams between cobblestones and mossy dirt.
  - Scheduled a one-shot task for `15:00` local time (post-quota reset) to generate 4 single-pass concept sample boards for user review:
    1. Horizontal + Vertical 3-Tile Continuous Locked Gates
    2. Chapel Courtyard Flooring — Option A (Dressed Cathedral Walkways + medallion + cosmetics)
    3. Chapel Courtyard Flooring — Option B (Rustic Cloister Yard with high-contrast station paths)
    4. Organic Ground-Type Edge Transitions (`path` ↔ `dirt`)

---

## Entry 3 — 2026-12-18 · M2.5 Hi-Bit Graphics Overhaul, Zone Maze Refactor & Desktop UI Scaling (`caa38c1`)

### What Changed
- **Zone Refactor & ~50% Maze Layout:**
  - Standardized terminology from `Section` → `Zone` across all specs, data (`src/data/zones.ts` replacing `sections.ts`), bridge, renderer, and tests.
  - Rebuilt `src/data/mapLayout.ts` with deterministic seeded (`mulberry32`) ~50% structural obstacle density per Zone, `2–3` tile cobblestone avenues (`path`) vs. overgrown mossy dirt (`dirt`), tactical dead-end alcoves, flat walkable decals, 1×1 cover structures, strict progressive BFS reachability (`unlockedZone = 1..5`), and `doesTileBlockProjectiles` / `isPointBlockedForProjectile`.
- **Art Direction Grill (Rounds 1 & 2) & Full Purpose-Made PNG Migration:**
  - Authored `ART_DIRECTION_SPEC.md` and archived 6 canonical reference sheets in `docs/art-references/`.
  - Replaced blocky `keeper_spritesheet.png` with the approved hi-bit `4×4` (`512×640 px`) transparent RGBA Gravekeeper sheet, added `zombie_shambler_spritesheet.png` (`512×640 px`, M4 ready) and `defense_spikes.png` (`128×128 px`), and produced all 37 `public/assets/tiles/*.png` assets (including warmer sandstone `tile_chapel_floor` contrasting against cold Zone cobblestones).
  - Deleted `src/game/assets/generateTerrainTextures.ts` (zero procedural terrain textures in production) and rebuilt `PreloadScene.ts`, `GameplayScene.ts`, and `GraveyardRenderer.ts` cleanly from scratch (zero synthetic ground shadows on static structures/props).
  - Implemented pure 47-tile 8-neighbor Blob Auto-Tiling (`src/game/core/wallAutoTile.ts` + `tests/wallAutoTile.test.ts`).
- **HUD Relocation & Desktop Responsive Scaling:**
  - Relocated HP (left) and Mana (right) bars in `HudOverlay.tsx` & `styles.css` to bottom-center directly above the action bar, matched to full action-bar width.
  - Added desktop-only `--u` viewport scaling (`~1.36×` at `1080p` 16:9, `~1.70×` at `1440p` 16:9 & `21:9` ultrawide, clamped at `2.15×` for 4K) while leaving mobile landscape untouched.
- **Process Rules Locked In:**
  - Codified **Rule #8 (Rebuild Modified Modules From Scratch)** and **Rule #9 (Mandatory Sample-and-Approve Gate for All New Graphics)** across `README.md`, `AGENTS.md`, and `ART_DIRECTION_SPEC.md`.
  - Updated `.gitignore` to ignore personal `.idea/` workspace state while preserving `.idea/runConfigurations/Run_GraveKeeper.xml`.

---

## Entry 2 — Milestones 1 & 2 Baseline (`2cdb0e4`)

- Built complete Vite + TypeScript + Phaser 3 + Preact + Vitest + `vite-plugin-pwa` scaffold.
- Implemented static balance data (`src/data/`), typed Preact ↔ Phaser bridge (`src/bridge/`), circle-vs-tile collision with wall sliding (`src/game/core/collision.ts`), unified Desktop + Mobile dual-stick input (`src/input/`), and mobile portrait rotate-lock overlay.
- Produced hi-res gothic landmark, station, lantern, and environmental prop PNGs (`chapel_building.png`, 5 `station_*.png`, `defense_lantern.png`, `prop_oak_tree.png`, `prop_cypress_tree.png`, `prop_boulder.png`).

---

## Entry 1 — Project Specification & Setup (`562b093`)

- Established Spec-Driven Development baseline (`README.md`, `GAME_DESIGN_SPEC.md`, `DATA_AND_BALANCE_SPEC.md`, `UI_AND_CONTROLS_SPEC.md`, `TECHNICAL_SPEC.md`, `IMPLEMENTATION_PLAN.md`, `IDEAS_TO_EXPLORE.md`, `DEV_SETUP.md`).

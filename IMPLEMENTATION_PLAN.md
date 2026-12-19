# Implementation Plan — GraveKeeper

This plan translates [TECHNICAL_SPEC.md](TECHNICAL_SPEC.md), [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md), [GAME_DESIGN_SPEC.md](GAME_DESIGN_SPEC.md), [UI_AND_CONTROLS_SPEC.md](UI_AND_CONTROLS_SPEC.md), and [DATA_AND_BALANCE_SPEC.md](DATA_AND_BALANCE_SPEC.md) into **7 vertical, playable milestones**.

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
- **Static Data Layer (`src/data/`):** Strongly typed data definitions for all 5 zones, 3 firearms, 5 rare drops, 10 skills (5 Martial + 5 Spirit), 4 zombie archetypes, 3 plot tiers, funeral speed levels, defenses, and potions from `DATA_AND_BALANCE_SPEC.md`.
- **Bridge Layer (`src/bridge/`):** Typed Event Bus and reactive HUD/Dialog snapshot store connecting Phaser simulation state to Preact components without 60 FPS DOM churn.
- **Rendering & Pixel Art Baseline:** `BootScene`, `PreloadScene`, and `GameplayScene` configured with `pixelArt: true`, `roundPixels: true`, `Phaser.Scale.RESIZE`, and DPR cap (`Math.min(devicePixelRatio, 2)`). Initial bootstrap placeholder atlas used only for M1 bring-up (superseded by the purpose-made hi-bit PNG pipeline in [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)).
- **UI Shell (`src/ui/`):** Root Preact overlay (`pointer-events: none`), Title Screen shell, minimal HUD layout frame, and Mobile Portrait → **"Rotate Device to Landscape"** lock overlay.

### Exit Criteria
- `npm run build` and `npm test` pass with zero TypeScript errors.
- Game boots to Title Screen and transitions into the Phaser viewport with crisp pixel rendering.
- Resizing to mobile portrait displays the rotate overlay and pauses gameplay cleanly.

---

## Milestone 2: Hand-Crafted Radial Graveyard Map, Hi-Res 32-bit Dark Gothic Pixel Art, Camera & Unified Input
**Goal:** Deliver high-resolution 32-bit Dark Gothic Pixel Art (`128×128 px` texel density per `64×64` logical square, real PNG sprites & 4-way character sprite sheets in `public/assets/sprites/`, grounded static structures without synthetic drop shadows, rich main paths + mossy dirt + gothic floor decals), build the spacious **`96×96`** radial graveyard centered on a **large `8×6` Chapel building** with **multi-square (`2×2` / `3×2`) daytime stations** and 5 gated **Zones** (`10 / 15 / 20 / 25 / 30` plots = 100 total, ~50% zone-themed maze density with alcoves/dead-ends, where even Zone 1 spans well beyond a single screen), plus smooth camera follow, tile collision, centered bottom HP/Mana + skill bar HUD, and unified Desktop + Mobile twin-stick controls.

### Deliverables
- **Hi-Res Dark Gothic Pixel-Art Assets (`public/assets/tiles/` & `public/assets/sprites/`) & Data (`src/data/`):**
  - Governed by **[ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)** and the canonical references in `docs/art-references/`.
  - Preloaded transparent PNG pixel-art sprites for the **Grand Gothic Chapel (`8×6`)**, all **5 multi-square daytime stations (`3×2` / `2×2`)**, **Lantern Posts**, and **environmental props** (gnarled oak trees, cypresses, mossy boulders). **No synthetic ground shadows under static structures or props.**
  - **4-Way Animated Character Sprite Sheet:** `4×4` (`Down`/`Left`/`Right`/`Up` × 4 frames, `128×160 px`/cell) walk + idle sprite sheet for the **Gravekeeper** (`public/assets/sprites/keeper_spritesheet.png`, with subtle runtime ground shadow beneath moving characters only).
  - Purpose-made `128×128 px` PNG terrain, walls, 1×1 monuments, walkable floor decals, gates, plots/graves, and iron spikes baked into `32×32` `RenderTexture` chunks in `GraveyardRenderer` (retiring legacy procedural `src/game/assets/generateTerrainTextures.ts`).
  - Sync all pixel speeds/ranges in `src/data/` to the `64×64` logical square grid (`DATA_AND_BALANCE_SPEC.md`) and standardize naming to **Zones** (`zoneId`, `unlockedZone`).
- **Hand-Crafted Radial Map (`src/data/mapLayout.ts` + `src/game/map/`):**
  - Large central **Chapel Building (`8×6`)** framed by a spacious **Chapel Courtyard (`20×16`)** housing all 5 multi-square stations (**Blacksmith `3×2`**, **Weapons Master `3×2`**, **Chapel Altar `2×2`**, dormant **Sacrificial Altar `2×2`**, **Chapel Bell `2×2`**).
  - 5 radially arranged, gated **Zones** (`Old Parish Yard`, `East Orchard`, `South Crypts`, `West Ossuary`, `Outer Catacombs`) with **~50% zone-themed maze density** using **one single consistent `wallVariant` per Zone** (`hedge`, `garden_wall`, `crypt_wall`, `ossuary_wall`, `catacomb_wall`; Chapel Courtyard perimeter `stone_wall`) paired with 1×1 small structures, **tactical alcoves and dead-ends**, `2–3` square main avenues, `1–2` square maze branches, and exact plot counts (`10, 15, 20, 25, 30`).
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
Tracks replacement of all placeholder/Canvas2D graphics to achieve full compliance with **[ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)** (under the mandatory **Sample-and-Approve Gate for All New Graphics** in `README.md` Rule #9):

#### Completed in M2.5
- [x] **Gravekeeper Hi-Bit Spritesheet:** Replaced placeholder `public/assets/sprites/keeper_spritesheet.png` with clean transparent RGBA `4×4` (`512×640 px`, `128×160 px`/cell) sheet matching [`docs/art-references/ref_keeper_spritesheet.jpg`](docs/art-references/ref_keeper_spritesheet.jpg) (zero chroma fringe, aligned foot anchors, no baked ground shadow).
- [x] **Ground Tiles (`public/assets/tiles/`):** Produced seamless `128×128 px` PNGs for `tile_chapel_floor` (warmer/safer dressed sandstone sanctuary flagstones), `tile_path_0..1`, `tile_dirt_0..1`, and `tile_turf_0..1` following the blended Option A + Option B figure-ground rule (`ref_terrain_clean.jpg` + `ref_terrain_rich.jpg`).
- [x] **1×1 Small Structures (`public/assets/tiles/`):** Produced transparent RGBA `128×128 px` PNGs for all 8 `struct_*` monuments (`statue`, `obelisk`, `shrine`, `brazier`, `broken_pillar`, `skull_cairn`, `sarcophagus`, `obsidian_obelisk`) matching [`docs/art-references/ref_late_zones_monuments.jpg`](docs/art-references/ref_late_zones_monuments.jpg).
- [x] **Plots, Grave Tiers, Spikes & Decals:** Produced `128×128 px` transparent RGBA PNGs for `tile_plot_empty`, `tile_grave_t1..t3`, `tile_grave_consecrated`, all 8 `decal_*` floor decals (`public/assets/tiles/`), and `defense_spikes.png` (`public/assets/sprites/`) matching [`docs/art-references/ref_graves_spikes_decals.jpg`](docs/art-references/ref_graves_spikes_decals.jpg).
- [x] **Retire Procedural Terrain Generator:** Rebuilt `PreloadScene` and `GraveyardRenderer` from scratch to load pre-rendered PNGs + 47-tile blob auto-tiling (`src/game/core/wallAutoTile.ts` + `tests/wallAutoTile.test.ts`), and deleted `src/game/assets/generateTerrainTextures.ts`.
- [x] **Shambler Zombie Hi-Bit Spritesheet (M4 Ready):** Delivered `public/assets/sprites/zombie_shambler_spritesheet.png` (`512×640 px`, anchored by [`docs/art-references/ref_zombie_shambler_spritesheet.jpg`](docs/art-references/ref_zombie_shambler_spritesheet.jpg)).
- [x] **Desktop Responsive UI Scaling:** Added `--u` viewport scaling in `src/ui/styles.css` for 1080p (16:9) and 1440p (16:9 & 21:9 ultrawide), leaving mobile landscape untouched.
- [x] **Hand-Crafted Wall Tops, Vertical Runs & `2×2+` Solid Roofs + Irregular Ossuary Skull Spacing + 1-Tile-Thick Iron Barrier Assets:** Replaced legacy wall-top textures across all 8 `WallVariant` sheets (`public/assets/tiles/wall_*.png`) plus companion `public/assets/tiles/wall_ossuary_wall_plain.png` using the 5 archived approved reference boards ([`docs/art-references/ref_single_walls_z1.jpg`](docs/art-references/ref_single_walls_z1.jpg), [`docs/art-references/ref_single_walls_iron.jpg`](docs/art-references/ref_single_walls_iron.jpg), [`docs/art-references/ref_single_walls_z2_z5.jpg`](docs/art-references/ref_single_walls_z2_z5.jpg), [`docs/art-references/ref_solid_2x2_z1_z3.jpg`](docs/art-references/ref_solid_2x2_z1_z3.jpg), [`docs/art-references/ref_solid_2x2_z4_z5.jpg`](docs/art-references/ref_solid_2x2_z4_z5.jpg)). Implemented slim ~`50px`-wide single-wall coping runs, raised outer coping parapets enclosing recessed hand-painted roofs/thickets on `2×2+` bastions, `shouldUseOssuarySkullVariant(x, y)` in `src/game/core/wallAutoTile.ts` for irregular 1–2 plain-bay spacing between ossuary skull alcoves, strictly skull-free dark basalt arcades on `wall_catacomb_wall`, and kept `wall_iron_fence` / `wall_iron_grate` strictly as preloaded/archived 1-tile-thick barrier assets (never `2×2+` solid blocks or spliced mid-wall into Zone masonry).

#### Open Visual Bugs & Remaining Assets (Pending Sample-and-Approve / Implementation)
- [x] **Single Consistent Wall Variant per Zone & Same-Variant Wall Auto-Tile Connectivity:** Update `ZoneThemeConfig` (`src/data/zones.ts`) from `primaryWall`/`secondaryWall` to a single `wallVariant` per Zone (`stone_wall` for Chapel Courtyard perimeter; `hedge` for Zone 1, `garden_wall` for Zone 2, `crypt_wall` for Zone 3, `ossuary_wall` for Zone 4, `catacomb_wall` for Zone 5), remove mid-zone wall mixing in `src/data/mapLayout.ts`, and update `src/game/core/wallAutoTile.ts` + `tests/wallAutoTile.test.ts` so structural walls only connect to adjacent structural walls with the **exact same `wallVariant`** or `GATE` tiles for clean finished area borders.
- [ ] **Orientation-Aware Continuous Locked Gates (Pending 15:00 Sample-and-Approve):** Fix the bug where vertical Courtyard/Zone locked gates render as stacked miniature horizontal gates. Sample and approve cohesive horizontal (N/S passage) and vertical (E/W passage) multi-tile chained wrought-iron gates anchored by stone end-pillars, add pure gate-orientation/span resolution + unit tests in `src/game/core/`, and rebuild `PreloadScene` / `GraveyardRenderer` cleanly from scratch.
- [ ] **Enriched Chapel Courtyard Flooring — Station Walkways & Cosmetics (Pending 15:00 Sample-and-Approve):** Expand the Chapel Courtyard floor beyond a single uniform repeating sandstone tile by sampling and approving visible dressed walkways leading to every daytime station and Zone gate plus subtle non-blocking sanctuary floor cosmetics (e.g., central carved stone medallion before the Chapel steps, varied weathered flagstones, moss seams, fallen leaves, iron drain grates, subtle forge/altar wear).
- [ ] **Organic Ground-Type Edge Transitions (`path` ↔ `dirt`, Pending 15:00 Sample-and-Approve):** Sample and approve purpose-made hi-bit feathered moss/dirt-into-cobblestone edge & corner transition overlays, implement pure neighbor-transition resolution + unit tests, and stamp transitions into `GraveyardRenderer`'s static chunks to eliminate hard 90° grid seams between cobblestone paths and mossy dirt.
- [ ] **Remaining 4×4 Zombie Spritesheets (M4, Pending Sample-and-Approve):** Deliver transparent RGBA `4×4` spritesheets for `zombie_ghoul_spritesheet.png`, `zombie_blight_spitter_spritesheet.png`, and `zombie_dread_brute_spritesheet.png`.

---

## Milestone 3: Day Phase Loop, Funerals, Square Action Picker & Zone Unlocks
**Goal:** Deliver the complete daytime management loop—interacting with squares via the Action Picker to perform funerals, advance the clock, upgrade plots, consecrate graves, and unlock zones.

### Deliverables
- **Pure Core Systems (`src/game/core/`):**
  - `dayLoop.ts`: `08:00–22:00` clock arithmetic, funeral duration by tool level/rare modifier, mandatory 1-funeral check (waived when all 100 plots are filled).
  - `graves.ts`: Plot occupancy, plot tiers (`1–3`), random zone-weighted zombie archetype assignment, consecration (Relic or Faith), zone completion detection (`unlockedZone: 1 → 5`).
  - `economy.ts`: Gold/Faith/Relic balance validation, funeral payouts scaled by zone and tool modifiers.
- **Unified Tile Action Picker & Funeral Dialog (`src/ui/dialogs/`):**
  - Clicking/tapping any square during Day opens the contextual Tile Action Picker (`Empty Plot`, `Occupied Grave`, `Alley`, `Station`, `Locked Gate`).
  - Funeral Dialog previews time cost (`08:00 → 12:00`), Plot Tier selection (Standard / Stone / Reinforced Crypt), optional Relic consecration toggle, and Gold/Faith payout.
  - Occupied unconsecrated grave inspection + post-burial consecration (Faith or Relic).
- **Zone Unlock Flow:** Filling the final plot of Zone `N` opens the gate tiles to Zone `N+1`, updates walkable collision, and fires a toast notification (*"Zone 2 Unlocked!"*).
- **Top HUD & Begin Night Trigger:** Live clock, phase badge, Gold/Faith/Relics counters, Nights Survived, and **Begin Night** button (plus Chapel Bell square) enabled once ≥ 1 funeral is complete.

### Exit Criteria
- Comprehensive Vitest suite covering clock bounds, funeral speed tiers, mandatory funeral gating, consecration rules, zone unlock transitions, and the 100-plot filled edge case.
- Player can manually complete multiple days of funerals, observe clock advancement, consecrate graves, and physically walk through newly opened Zone 2 gates.

---

## Milestone 4: Night Combat, BFS Pathfinding, Firearms, Enemies & Dawn Loop
**Goal:** Make the full Day ↔ Night survival loop playable from start to Game Over.

### Deliverables
- **BFS Flow-Field Pathfinding (`src/game/core/flowField.ts`):**
  - Grid BFS distance field recomputed from the Gravekeeper's tile (throttled ≤ 5 Hz) across walkable tiles (`CHAPEL_FLOOR`, `ALLEY`, open `GATE`), treating traps/lanterns as zero-penalty walkable tiles.
  - Smooth vector sampling + lightweight enemy separation to prevent stacking.
- **Staggered Cluster Spawner (`src/game/systems/spawner.ts`):**
  - Groups active unconsecrated graves into nearby clusters (3–6 graves/burst), releases bursts every `4.5 s` (or early when < 3 zombies remain), and plays a `1.5 s` rumble/glow telegraph before eruption.
  - Immediate Dawn resolution if `0` active graves exist.
- **Combat, Object Pooling & 4 Enemy Archetypes:**
  - Pooled projectiles, hit particles, floating damage numbers, and zombies. All solid structures (`WALL`, `CHAPEL_BUILDING`, `STATION`, locked `GATE`, and 1×1 small structures) **block projectiles** (firearms and Blight Spitter bile); low grave `PLOT` tiles allow projectiles to pass over.
  - **Firearms:** Continuous infinite firing for **Revolver** (starter), **Blunderbuss** (5-pellet cone + knockback), and **Crossbow** (piercing bolt).
  - **Enemies:** **Shambler**, **Ghoul**, **Blight Spitter** (telegraphed ranged bile), and **Dread Brute** (high HP, knockback resistance) with purpose-made **`4×4` animated PNG spritesheets** (`public/assets/sprites/zombie_*_spritesheet.png`, subtle runtime ground shadow, Shambler anchored by [`docs/art-references/ref_zombie_shambler_spritesheet.jpg`](docs/art-references/ref_zombie_shambler_spritesheet.jpg) per [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)) and the multiplicative `Base × Zone × Plot × Tool` stat formula.
- **Loot & Dawn Resolution:**
  - Zombies drop **Relics**, **Healing Souls** (`+15 HP` instant heal), and **Rare Weapons/Tools** (with duplicate-prevention reroll → Relic fallback). Never drop Gold.
  - Proximity auto-pickup during combat; auto-magnetize all remaining loot to the Gravekeeper at Dawn.
  - Dawn restores HP & Mana to 100%, increments `nightsSurvived`, resets clock to `08:00`, and reopens daytime stations.
- **Game Over Flow:** Reaching `0 HP` triggers the Game Over summary screen (Nights Survived, stats, Play Again / Main Menu).

### Exit Criteria
- Unit tests for BFS pathfinding around walls/alleys, zombie stat formula + `0.35×` floor clamp, drop table & rare-item deduplication, and Dawn state transitions.
- Playable end-to-end multi-night arcade survival loop on both desktop and mobile controls.

---

## Milestone 5: Daytime Stations, 10-Skill System & Pause-to-Aim Targeting
**Goal:** Implement all 4 Chapel Courtyard stations, all 10 progressive skills (5 Martial + 5 Spirit), 4-slot customizable loadout, HP/Mana potions, and Pause-to-Aim targeting UX.

### Deliverables
- **Daytime Station Dialogs (`src/ui/dialogs/`):**
  - **Blacksmith (Gold):** Buy/upgrade/equip Firearms (Revolver, Blunderbuss, Crossbow + zombie-dropped Rare Variants), Funeral Speed upgrades (`Lv 0–4`), HP & Mana Potions, and Iron Spikes / Lantern Posts inventory + blueprint upgrades.
  - **Weapons Master (Gold):** Learn & upgrade (`Lv 1–3`) the **5 Martial skills** unlocked per zone + assign to Slots `1–4`.
  - **Chapel Altar (Faith):** Learn & upgrade (`Lv 1–3`) the **5 Spirit skills** unlocked per zone + assign to Slots `1–4`, upgrade **Max Mana (`Lv 0–5`)**, and unlock the **Sacrificial Altar** (`40 Faith`).
  - **Sacrificial Altar:** Convert **Relics → Faith** (`1 → 25`, Sacrifice 1 or Sacrifice All).
- **Bottom Action Bar (`src/ui/hud/`):**
  - **4 customizable Skill Slots (`S1–S4`)** with cooldown sweeps, Mana indicators, and desktop hotkeys (`1–4`).
  - **2 flanking Potion Buttons** (HP `Q`, Mana `E`) with inventory counters.
- **Pause-to-Aim State Machine & All 10 Skills (`src/game/systems/skills.ts`):**
  - Instant skills: *Shovel Sweep*, *Sanctuary Ward*, *Evade Roll*, *Fan Volley*.
  - Pause-to-Aim skills (`TargetingPaused` freezes combat, renders canvas AoE/line preview; Desktop left-click cast / right-click or `Esc` cancel; Mobile drag-to-place + explicit **Cast / Cancel** buttons): *Hallowed Chains*, *Consecrated Bolt*, *Gravebreaker Shot*, *Lantern Flare*, *Lead Tempest*, *Divine Judgment*.

### Exit Criteria
- Unit tests for zone-gated unlocks (1 Martial + 1 Spirit per zone), Mana/cooldown validation, skill loadout slotting, potion usage, and Relic sacrifice math.
- Manual test confirming Pause-to-Aim cancels cleanly with zero Mana/cooldown spent, and casts accurately on both desktop and mobile Option B controls.

---

## Milestone 6: Free-Placed Defenses, Dark Gothic Lighting & Audio
**Goal:** Add tactical alleyway defenses with durability and upgrades, atmospheric night lighting, and mobile-safe Web Audio feedback.

### Deliverables
- **Defense Placement & Lifecycle (`src/game/systems/defenses.ts`):**
  - Tile Action Picker on empty `ALLEY` squares places **Iron Spikes** or **Lantern Posts** from inventory; occupied defense squares display remaining durability (non-pickable).
  - **Iron Spikes:** `0.6 s` damage/slow tick on zombies walking across tile; decrements durability per hit; breaks at `0` freeing the tile. Upgrade tracks: **Durability** & **Damage** (zone-gated).
  - **Lantern Posts:** Radial weaken (`+20%` damage taken) + slow (`20%`) aura for zombies inside light; decrements `1` oil/durability at Dawn; burns out at `0` freeing the tile. Upgrade tracks: **Durability** & **Light Radius** (zone-gated).
- **Dark Gothic Night Lighting & Visual Polish:**
  - Soft darkness overlay during Night with additive/cutout radial illumination around the Gravekeeper, active Lantern Posts, weapon muzzle flashes, and holy magic skills.
  - Final visual QA pass across all `128×128 px` hi-bit dark gothic PNG tiles, graves (empty, tiers 1–3, consecrated), defenses (`defense_spikes.png`, `defense_lantern.png`), central Chapel, multi-square stations, and `4×4` character/zombie spritesheets per [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) (zero procedural Canvas2D textures remaining).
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
  - Complete Web App Manifest (`display: "fullscreen"` / `"standalone"`, `orientation: "landscape"`), pixel-art app icons, and `vite-plugin-pwa` service worker for offline play.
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

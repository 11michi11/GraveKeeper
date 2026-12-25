# Technical Specification — GraveKeeper

## 1. Overview & Target Scope

**GraveKeeper** is a single-player, browser-based top-down twin-stick action shooter designed to run smoothly on both **desktop** and **mobile** web browsers.

### Core Constraints
- **Platform:** Modern desktop and mobile web browsers (Chrome, Safari / iOS Safari, Firefox, Edge).
- **Mode:** Single-player, client-side only (no backend server required).
- **Controls:**
  - **Desktop:** `WASD` movement, mouse cursor aiming, mouse/keyboard attack and skill triggers.
  - **Mobile:** Dual virtual analog sticks (left stick = movement, right stick = aiming/firing) plus touch-friendly HUD controls.
- **UI Scope:** Minimalist HUD consisting of a bottom skill bar, a resources display, and contextual action dialogs.
- **Distribution:** Static web deployment with Progressive Web App (PWA) support for fullscreen mobile play and offline caching.

---

## 2. Technology Stack

| Layer | Technology | Rationale |
| :--- | :--- | :--- |
| **Language** | **TypeScript** | Strict typing for game entities, skill/resource configs, input contracts, and save schemas; reduces runtime bugs during iteration. |
| **Build Tool** | **Vite** | Instant dev server HMR, fast TypeScript compilation, tree-shaking, and compact production bundles. |
| **Game Engine** | **Phaser 3** | Proven 2D WebGL/Canvas engine with built-in Arcade Physics, tilemap support, camera effects, particle systems, object pooling, audio management, and native multi-pointer touch support. |
| **UI / HUD Overlay** | **Preact + CSS** | Lightweight (~4 KB) declarative component layer for crisp, responsive skill bars, resource counters, and tile/station action dialogs above the canvas without fighting Canvas text layout or mobile DPI scaling. |
| **Audio** | **Phaser Sound (Web Audio API)** | Built-in sound pooling, volume/mute controls, and automatic mobile browser audio-context unlock on first user gesture. |
| **Persistence** | **`localStorage`** *(versioned JSON)* | Zero-infrastructure single-player save storage for settings and progression (upgradeable to `IndexedDB` if save size grows). |
| **PWA / Offline** | **`vite-plugin-pwa`** | Provides Web App Manifest and service-worker caching so mobile users can add the game to their home screen and launch fullscreen. |
| **Testing** | **Vitest** | Unit testing for pure game logic (combat calculations, cooldowns, resource transactions, save migrations, input normalization) independent of rendering. |
| **Hosting** | **Static Hosting** *(Cloudflare Pages / Netlify / Vercel / GitHub Pages)* | Simple, low-cost CDN delivery with fast global asset loading. |

### Alternatives Considered & Rejected
- **Godot 4 / Unity (WebGL/WASM):** Rejected due to large download sizes (15–40+ MB), slower cold-start times on mobile networks, and mobile Safari WASM/memory constraints.
- **PixiJS (Custom Engine):** Capable renderer, but requires building physics, scene lifecycle, camera utilities, and input tooling from scratch. Phaser 3 provides these out of the box for a top-down shooter.
- **Three.js / Babylon.js:** Unnecessary 3D complexity and higher mobile GPU/asset overhead for a 2D top-down shooter.
- **Pure DOM / CSS:** Unsuitable for real-time 60 FPS projectile, collision, and particle-heavy action gameplay.

---

## 3. High-Level System Architecture

The application strictly separates **real-time simulation & rendering**, **input handling**, **UI presentation**, and **persistence** so each layer can evolve and be tested independently.

```mermaid
flowchart TD
    subgraph Inputs["Input Adapters"]
        Desktop["Desktop Adapter<br/>(WASD + Mouse + Hotkeys)"]
        Mobile["Mobile Adapter<br/>(Dual Virtual Sticks + Touch)"]
        Gamepad["Gamepad Adapter<br/>(Optional Web Gamepad API)"]
    end

    InputMgr["Input Manager<br/>(Unified InputState)"]
    Game["Phaser 3 Game Core<br/>(Scenes, Combat, Physics, AI, Pools, Audio)"]
    Bridge["Typed Event Bus &<br/>UI State Store"]
    UI["HTML/CSS UI Overlay<br/>(Skill Bar, Resources, Action Dialogs)"]
    Storage["Save Manager<br/>(localStorage + Schema Versioning)"]
    Data["Static Game Data<br/>(Skills, Weapons, Enemies, Dialogs)"]

    Desktop --> InputMgr
    Mobile --> InputMgr
    Gamepad --> InputMgr

    InputMgr -->|"Per-frame InputState"| Game
    Data -->|"Read-only Definitions"| Game
    Game <-->|"Throttled Snapshots / UI Intents"| Bridge
    Bridge <--> UI
    Game <-->|"Load / Save"| Storage
```

### Core Architectural Principles
1. **Engine-Agnostic Game Rules:** Combat formulas, skill cooldown rules, resource accounting, and dialog state transitions live in pure TypeScript modules where possible, keeping Phaser focused on rendering, physics, and timing.
2. **Decoupled UI Layer:** The UI overlay never directly mutates Phaser sprites or physics bodies. All communication flows through a typed Event Bus / State Bridge.
3. **Input Agnosticism:** Gameplay systems consume normalized vectors and action flags—never raw keyboard keys, mouse coordinates, or touch pointer IDs.
4. **Data-Driven Content:** Enemy stats, weapon behaviors, skill definitions, resource types, and action dialog trees are defined in structured data modules rather than hardcoded inside gameplay loops.

---

## 4. Key Architecture Elements

### 4.1 Unified Input System (Desktop & Mobile Twin-Stick)

All control schemes map into a single per-frame `InputState` contract:
- `move`: Normalized 2D vector `(x, y)` in `[-1, 1]` (magnitude clamped to `1`).
- `aim`: Normalized 2D direction vector `(x, y)` plus `hasAimInput` flag.
- `isFiring`: Boolean indicating active primary attack.
- `skillTriggers`: Discrete trigger events/flags for skill bar slots.
- `interact` / `pause`: Discrete action triggers.

#### Input Adapters
- **Desktop Adapter:**
  - `WASD` (and optional Arrow keys) compute the normalized `move` vector.
  - Mouse cursor position is projected into world space relative to the player to produce the `aim` vector.
  - Left mouse button controls `isFiring`; number keys (`1–4`, `Space`, `E`, `Esc`) trigger skills, interactions, and pause.
- **Mobile Adapter (Multi-Touch):**
  - Uses Phaser multi-pointer tracking (`input.addPointer()`) to support simultaneous independent thumbs plus HUD taps.
  - **Left screen zone:** Floating or anchored movement analog stick (`move` vector with inner deadzone).
  - **Right screen zone:** Aiming analog stick (`aim` vector with inner deadzone; pushing past an outer threshold sets `isFiring = true` for effortless twin-stick shooting, with optional aim-lock behavior).
  - Virtual sticks remain hidden on desktop until a touch event is detected, and auto-hide again if mouse/keyboard input resumes.
- **Gamepad Adapter (Optional Enhancement):**
  - Maps standard dual-stick gamepads directly into the same `InputState` via the browser Gamepad API.

### 4.2 Game Loop, Scene Structure & Object Lifetime

#### Scene Lifecycle
- **`BootScene`:** Minimal initialization, DPR/scale setup, and loading-screen handoff.
- **`PreloadScene`:** Loads purpose-made pre-rendered PNG tiles (`public/assets/tiles/` — `128×128 px` seamless opaque base ground tiles including `tile_turf_0..1`, `tile_path_0..1`, `tile_dirt_0..1`, and Option B Chapel Courtyard `tile_chapel_floor.png`; Chapel Courtyard Option B modular assets `tile_chapel_walkway.png` [`512×512 px`, `4×4` grid of 16 cardinal `N|E|S|W` `128×128 px` frames via `load.spritesheet`], `chapel_medallion.png` [`384×384 px` RGBA `3×3` plaza ornament], and `decal_courtyard_drain.png` / `decal_courtyard_leaves.png` [`128×128 px` RGBA]; organic `path` ↔ `dirt` transition blob sheet `tile_path_blob.png` [`1024×768 px`, `8×6` grid of 47 canonical 8-neighbor `128×128 px` RGBA frames via `load.spritesheet`]; Courtyard ↔ Zone gateway transition sheets `tile_courtyard_threshold.png` & `tile_courtyard_edge.png` [`512×128 px`, 4 directional `128×128 px` RGBA frames via `load.spritesheet`]; 1×1 structures, decals, and plot/grave assets; the 3 approved multi-tile locked gate sprites `gate_locked_h2.png` `256×128 px`, `gate_locked_h3.png` `384×128 px`, `gate_locked_v3.png` `128×384 px` [replacing legacy `tile_gate_locked.png`] (iron door, chain, and padlock regions rendered via `GATE_DOOR_REGIONS` while locked) plus the approved wall-matched gateway pillars sheet `gate_pillars.png` [`896×128 px`, `7×1` horizontal strip of `128×128 px` RGBA frames via `load.spritesheet('gate_pillars', '/assets/tiles/gate_pillars.png', { frameWidth: 128, frameHeight: 128 })`]; plus the 8 `1024×768 px` 47-tile Blob Auto-Tile wall spritesheets and companion `wall_ossuary_wall_plain.png`, all loaded via `load.spritesheet('<key>', '/assets/tiles/<key>.png', { frameWidth: 128, frameHeight: 128 })`), landmark/station/prop/defense sprites, 4×4 character/enemy spritesheets (`public/assets/sprites/`), and audio assets per [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md); reports loading progress to the UI overlay.
- **`GameplayScene`:** Runs the active arena/world simulation, player controller, enemy AI, projectile systems, pickups, camera tracking, and Arcade Physics collisions. It keeps creation, frame order, movement, and intent routing; the rest lives in `src/game/scenes/gameplay/`:
  - `runState.ts` — One plain data object for the current run (phase, day state, open Zones, Keeper, stats), shared by the scene modules and reset in place. After changing the unlocked Zone or a QA toggle, call `refreshUnlockedZones`. Combat modules never see it.
  - `KeeperView.ts` — Keeper sprite, shadow, hurt blink, aim line, stick overlay, and area name.
  - `SkillController.ts` — Pressed slot, running skills, cooldowns, shield, and the skill bar data.
  - `TargetingController.ts` — Pause-to-aim: chosen skill, target point, preview. Mana and cooldown are spent only on confirm.
  - `hudSync.ts` — Pushes the whole run to the HUD.
  - `nightFlow.ts` — Begin Night, applying a combat frame to the run, Dawn, and Game Over.

*(Menus, HUDs, and dialogs are handled by the HTML/CSS overlay rather than separate heavy Phaser UI scenes.)*

#### Performance & Memory Discipline (Mobile-Critical)
- **Delta-Time Normalization:** All movement, cooldowns, timers, and animations scale by clamped frame delta (`dt`) to prevent physics tunneling on lag spikes or tab switches.
  - **Night Combat Systems (Milestone 4):**
    - **Pure Core Modules (`src/game/core/`):**
      - `src/game/core/flowField.ts` — Grid BFS distance flow-field from the Gravekeeper's tile (throttled ≤ 5 Hz, zero penalty for traps/lanterns) + vector gradient sampling & lightweight separation.
      - `src/game/core/spawner.ts` — Staggered spatial cluster burst grouping (3–6 graves/burst, `4.5 s` interval or early when `< 3` zombies remain, `1.5 s` rumble/glow telegraph) & immediate Dawn resolution if `0` active graves exist.
      - `src/game/core/combat.ts` — Pure combat calculations: `Base × Zone × Plot × Tool` effective zombie stat formula (`0.35×` floor clamp, including Plot Tier `speedWeakeningPct` and active slow modifiers), **full-silhouette projectile-vs-zombie body hitbox** (`isPointInZombieHitbox`, covering feet through head/torso rather than only a foot-anchor point so shots aimed at upper bodies connect reliably; `isBulletHittingZombie` also counts a bullet whose ground point passes through the zombie), **shared weapon height** (`KEEPER_MUZZLE_HEIGHT_PX = 45`: aim direction, aim line, and bullets all start at the Keeper's chest), **ground-aware cover** (`isBulletBlockedByCover`: a wall stops a bullet only when both the drawn bullet and the ground below it are inside solid tiles, so a wall behind a zombie's upper body never absorbs the shot), `0.6 s` Keeper post-hit invulnerability window, knockback scaling, and floating damage/readability state helpers.
      - `src/game/core/loot.ts` — Archetype drop tables (Relics, Healing Souls, rare weapons/tools; never Gold). Rare guns repeat, rare spades drop once.
      - `src/game/core/gear.ts` — Everything the Keeper owns: a list of guns with their own levels, rare tools, potions, skills and Mana.
      - `src/game/core/loadout.ts` — Choosing the gun, rare spade, and skill slots (Keeper Screen).
      - `src/game/core/inventory.ts` — Everything owned as one sorted list of items, with their value and sale price (`ItemRef` points at one item or stack).
      - `src/game/core/shop.ts` — One quote function and one purchase function for all four stations; the UI and the game use the same rules.
      - `src/game/core/bodyCollision.ts` — Solid circular bodies: blocks the Keeper's steps at zombies, separates overlapping zombies without entering walls, and tests contact.
      - `src/game/core/skills.ts` — Skill numbers by level, cooldowns, holy shield, roll, shovel arc, and volley fan.
      - `src/game/core/fallPattern.ts` — The fixed, evenly spread sequence in which falling objects land.
      - `src/game/core/aimedSkills.ts` — Aimed skills: range clamp, circle and line hit tests, wall cut-off, and damage per tick. Preview and combat both use it, so they always agree.
      - `src/game/core/defenses.ts` — Defense stats by level, wear, nightly lantern burn-down, and lantern light checks.
    - **Scene Combat Manager (`src/game/systems/NightCombatManager.ts`):** Orchestrates projectiles, zombies, pickups, floating damage numbers (`1.0 s` rise & fade), always-visible zombie HP bars, Gravekeeper hit flash / screen shake / `0.6 s` invulnerability frames, off-screen last-zombie directional indicator, twin-stick firing (no auto-aim), and the signal that Dawn may come. It keeps the frame order and the spawner; its parts live in `src/game/systems/combat/`, each importing only from files above it in this list (no cycles):
      - `types.ts` — Contexts, results, and `ActiveZombie`.
      - `Effects.ts` — Sparks, flashes, and floating text.
      - `LootSystem.ts` — Drops, pickup, and the Dawn magnet.
      - `zombieView.ts`, `ZombieHorde.ts` — Zombie sprites; zombie list, flow field, AI, effects, contact, and damage.
      - `Projectiles.ts` — Bullets, bile, and the fire cooldown.
      - `overlays.ts` — Grave telegraphs and the last-zombie arrow.
      - `skills/instantSkills.ts` — Shovel sweep and fan volley.
      - `skills/SkillFx.ts` — Looks of the skills: falling objects, impacts, ground marks, and their light. Rules never depend on it.
      - `skills/lineSkills.ts` — Gravebreaker Shot and Consecrated Bolt.
      - `skills/areaSkills.ts` — Hallowed Chains, Lantern Flare, Lead Tempest, and Divine Judgment; owns the active ground areas.
    - **Chapel Foundation Collision & Translucent Roof Occlusion (`src/data/mapLayout.ts`, `GameplayScene`):** The Chapel's solid collision footprint covers its actual **`8×4` stone foundation (`x = 44..51, y = 44..47`)**, keeping the visual Chapel sprite positioned identically (`chapelBottomY` at `y = 48`) so the courtyard flooring behind it (`y = 42..43`, total `4` north rows `y = 40..43`) is walkable. When the Keeper walks behind the Chapel's upper roofline/spire, the Chapel sprite smoothly crossfades to **translucent occlusion (`alpha ~0.48`)** so the player remains clearly visible. The 5 stations follow the same rule: `mapLayout.ts` marks only their front base row as `STATION`, the row behind as walkable `CHAPEL_FLOOR` that keeps its `stationId`, and `GraveyardRenderer.updateStructureOcclusion` fades the Chapel and stations alike.
  - **Object Lifetime:** Projectiles, sparks, and muzzle flashes are plain data drawn into shared `Graphics` objects. Zombies, pickups, and floating combat text are Phaser objects created and destroyed as needed. They are not pooled; add pooling only if crowded nights stutter in a performance recording.
- **Collision Layers:** Separate Phaser Arcade Physics groups for `player`, `enemies`, `playerProjectiles`, `enemyProjectiles`, `worldObstacles`, and `pickups/interactables` to keep collision checks fast and explicit.

### 4.3 UI Overlay & State Bridge

The DOM UI container sits directly over the full-viewport Phaser canvas:
- The overlay root uses `pointer-events: none` so clicks and touch drags pass straight to the game canvas.
- Only interactive UI elements (skill buttons, dialog options, pause button) opt into `pointer-events: auto`.

#### Required UI Regions
1. **Resources Bar (Top):** Compact top-screen HUD displaying Day/Night clock, active resource counts, Nights Survived, Begin Night trigger, Keeper Screen button, and Pause menu.
2. **Vitals & Context-Sensitive Bottom Bar:** Centered along the bottom edge with safe clearance from mobile left/right thumb stick zones. Stacks prominent **HP (left) and Mana (right)** bars matched to the exact width of the bottom bar directly above the action bar. During **Day**, hides combat potions & skill slots and renders the **Daytime Building Bar** (selectable defense slots: Iron Spikes, Lantern Post with inventory counts; placing one structure exits Build Mode immediately). During **Night**, switches back to the full **Combat Skill Bar** (`[HP Pot] [S1–S4] [MP Pot]`, cooldown overlays, Mana costs, touch targets `>= 44×44px`, desktop hotkey hints).
3. **Action Dialogs:** Contextual overlay cards/modals for narrative prompts, interactable choices, or upgrade actions, all built on the shared `DialogFrame` component (title bar with red X, opening-tap guard). The Blacksmith and the Keeper Screen share `InventoryGrid` and `ItemDialog`; item texts and before/after numbers come from `src/ui/itemInfo.ts`. `TargetingButtons` are Cast and Cancel for touch; combat buttons react to the touch itself through `onPress.ts`. Opening an action dialog cleanly suspends combat input (and pauses or slows the simulation as defined by gameplay specs).

#### Bridge Communication Rules
- **Game → UI (State Snapshots & Events):** Emit updates only when values change or at a throttled cadence (e.g., 10–15 Hz for smooth cooldown bars) rather than triggering DOM updates on every 60 FPS frame.
- **UI → Game (Intents):** UI emits explicit command events (e.g., `TRIGGER_SKILL`, `SELECT_DIALOG_OPTION`, `SET_PAUSED`) consumed safely inside the game loop.

### 4.4 Responsive Viewport, Camera & Mobile Ergonomics

- **Viewport Management:** Full-screen layout using `100dvh` / `100vw`, `touch-action: none`, `user-select: none`, and CSS safe-area padding (`env(safe-area-inset-*)`) to respect notches and gesture bars.
- **Camera & World Scaling:** Use `Phaser.Scale.RESIZE` paired with a dynamic camera zoom factor derived from viewport dimensions so desktop and mobile players see a fair, balanced gameplay area without stretching.
- **Orientation Strategy:** Mobile play **enforces Landscape orientation** (displaying a pause/rotate overlay in Portrait) for comfortable dual-thumb ergonomics alongside the centered bottom 4-slot skill bar.
- **PWA Installability, Mobile Fullscreen & Deployment:**
  - **Chromium / Android / Brave Manifest (`vite.config.ts`):** `vite-plugin-pwa` declares `manifest.id`, `start_url`, and `scope` aligned to `base`, `display: 'fullscreen'`, `orientation: 'landscape'`, and PNG icons in `public/` at `192×192`, `512×512`, and `512×512` (`purpose: 'maskable'`). Current icons are **placeholder icons** derived from approved `chapel_medallion.png` until a bespoke Nano Banana app icon is sampled and approved.
  - **iOS Standalone Support (`index.html`):** Includes `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, and `apple-touch-icon` meta/link tags for Add-to-Home-Screen launch on iOS Safari.
  - **Fullscreen Toggle Helper (`src/ui/fullscreen.ts`):** Wraps the standard Fullscreen API (`requestFullscreen()` / `exitFullscreen()`) with best-effort landscape orientation lock on mobile, subscribes to `fullscreenchange` to sync button state/icon, and reports feature support so the top-right Fullscreen button hides automatically on unsupported browsers (e.g., iPhone Safari tabs).
- **Rendering Mode, Asset Pipeline & Terrain Chunking (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)):**
  - **Unified Hi-Bit PNG Pipeline (Zero Procedural Production Textures):** High-Resolution 32-bit Dark-Fantasy Victorian Gothic Pixel Art (**`128×128 px`** texel density per `64×64` logical world square; **`512×512 px`** `4×4` 16-frame cardinal walkway sheet `tile_chapel_walkway.png` and **`384×384 px`** `3×3` plaza ornament `chapel_medallion.png` for Chapel Courtyard Option B; **`1024×768 px`** `8×6` 47-tile RGBA `tile_path_blob.png` for organic `path` ↔ `dirt` transitions; **`1024×768 px`** `8×6` 47-tile Blob Auto-Tile spritesheets for all 8 `WallVariant` structural walls plus companion `wall_ossuary_wall_plain.png`; approved multi-tile locked gates at **`256×128 px`** `2×1`, **`384×128 px`** `3×1`, and **`128×384 px`** `1×3` (replacing legacy `tile_gate_locked.png`) paired with the **`896×128 px`** `7×1` wall-matched gateway pillars sheet `gate_pillars.png`; **`1024×768 px`** central Chapel class; **`384×256 px` / `256×256 px`** multi-square stations; **`4×4` animated spritesheets** at `128×160 px`/cell for moving characters). All production art is preloaded as purpose-made PNG files from **`public/assets/tiles/`** (ground tiles, Rustic Cloister Yard Option B courtyard assets, `tile_path_blob.png` ground transitions, 47-tile wall auto-tile sheets, 1×1 small structures, walkable floor decals, multi-tile locked gates plus wall-matched gateway pillars `gate_pillars.png`, plots/grave tiers) and **`public/assets/sprites/`** (Chapel, stations, environmental props, defenses, character/enemy spritesheets), subject to the mandatory user sample-and-approve gate in [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) (never substituting programmatically synthesized or procedural flat textures for hand-crafted hi-bit art). The temporary Canvas2D texture generator (`src/game/assets/generateTerrainTextures.ts`) is retired.
  - **47-Tile 8-Neighbor Blob Wall Auto-Tiling (`src/game/core/wallAutoTile.ts`):**
    - Structural wall tiles (`tile.type === 'WALL'` with `!tile.smallStructure`) never render as isolated horizontal-only strips; each of the 8 `WallVariant` sheets (`wall_hedge`, `wall_stone_wall`, `wall_iron_fence`, `wall_garden_wall`, `wall_crypt_wall`, `wall_ossuary_wall`, `wall_iron_grate`, `wall_catacomb_wall`) plus companion **`wall_ossuary_wall_plain.png`** is a **`1024×768 px`** spritesheet (`8 columns × 6 rows` of `128×128 px` frames; frame indices `0..46` active, frame `47` unused/transparent) loaded via `load.spritesheet('<key>', '/assets/tiles/<key>.png', { frameWidth: 128, frameHeight: 128 })`.
    - **Wall Architectural Geometry:** Single-tile-thick runs use slim, crisp ~`50px`-wide coping profiles with carved stone corner posts on iron barriers (`docs/art-references/ref_single_walls_z1.jpg`, `docs/art-references/ref_z1_vine_stone_wall.jpg`, `docs/art-references/ref_single_walls_iron.jpg`, `docs/art-references/ref_single_walls_z2_z5.jpg`); solid `2×2+` wall masses render as unified parapet-framed bastions with a **raised outer coping parapet enclosing a recessed hand-painted stone roof interior** (`docs/art-references/ref_z1_vine_stone_wall.jpg` for Zone 1 `wall_hedge` — weathered parish gothic stone coping, recessed irregular stone roof flagstones on `2×2+` bastions, and ashlar stone masonry densely overgrown with ~50% creeping dark-green ivy vines, woody tendrils, and moss; `docs/art-references/ref_solid_2x2_z1_z3.jpg` for `stone_wall`, `garden_wall`, `crypt_wall`; `docs/art-references/ref_solid_2x2_z4_z5.jpg` for `ossuary_wall`, `catacomb_wall`).
    - **Pure Core Logic Separation & Irregular Ossuary Skull Spacing:** `src/game/core/wallAutoTile.ts` is a pure, Phaser-free TypeScript module that computes the canonical 47-tile blob frame index (`0..46`) from `GraveyardMapData` and tile coordinates `(x, y)` and exposes the pure deterministic helper **`shouldUseOssuarySkullVariant(x, y)`**, unit-tested in `tests/wallAutoTile.test.ts`. For `ossuary_wall` tiles, `shouldUseOssuarySkullVariant(x, y)` selects between `wall_ossuary_wall.png` (skull alcove) and **`wall_ossuary_wall_plain.png`** (`1024×768 px` 47-tile blob sheet with plain recessed stone arch bays) to produce **irregular 1-tile and 2-tile plain-bay spacing between skull alcoves** (never placing skulls on every consecutive tile). Zone 5 **`wall_catacomb_wall`** stays **strictly skull-free** (dark sculpted basalt arcades).
    - **Single Consistent Wall Variant per Zone (`ZoneThemeConfig` in `src/data/zones.ts`):** To prevent sharp, unnatural mid-wall material transitions, `ZoneThemeConfig` specifies a single `wallVariant` per Zone (replacing legacy `primaryWall` / `secondaryWall` mixing), while the central **Chapel Courtyard perimeter** uses classic weathered parish stone (`stone_wall`): Zone 1 (`Old Parish Yard`) uses `hedge` (~50%-ivy vine-draped parish stone wall per `docs/art-references/ref_z1_vine_stone_wall.jpg`); Zone 2 (`East Orchard`) uses `garden_wall`; Zone 3 (`South Crypts`) uses `crypt_wall`; Zone 4 (`West Ossuary`) uses `ossuary_wall` (with companion `wall_ossuary_wall_plain` for irregular 1–2 plain-bay skull spacing); Zone 5 (`Outer Catacombs`) uses `catacomb_wall`.
    - **Wall Connection, Shared 1-Tile Boundary Wall & No Parallel Different-Variant Walls (`wallAutoTile.ts` & `mapLayout.ts`):** A structural wall tile (`WALL` with `!smallStructure`) connects to cardinal (`N, E, S, W`) and diagonal (`NE, SE, SW, NW`) neighbors if the neighbor is either (a) any structural `WALL` tile (`!smallStructure`), or (b) a `GATE` tile (seamless abutment to Zone gates). Adjacent areas (Chapel Courtyard ↔ Zone, or Zone ↔ Zone) share a **single 1-tile boundary wall**, and two structural walls of **different `wallVariant`s** MUST NEVER run **parallel side-by-side** (a horizontal run stacked vertically against a horizontal run of another variant, or a vertical run stacked horizontally against a vertical run of another variant). Walls inside a Zone never touch a wall of another variant; at least one walkable tile separates them. Different variants meet only on the outer Zone borders, where they are drawn joined, so no false gap ever shows between them. A diagonal neighbor only counts when **both** flanking cardinal neighbors are connected, yielding exactly 47 canonical states (continuous horizontal/vertical runs, mitered `L`/`T`/`+` junctions, and 100% solid `2×2+` multi-tile clusters). Free-standing 1×1 `smallStructure` monuments (`statue`, `obelisk`, `shrine`, `brazier`, `broken_pillar`, `skull_cairn`, `sarcophagus`, `obsidian_obelisk`) do not merge into adjacent wall auto-tiling. **No solid `2×2` blocks:** no `2×2` square anywhere on the map may consist entirely of `WALL`/`PLOT` tiles (a single `2×2` grave is the only exception), so every wall is exactly one tile thick. Zone interiors are hand-drawn text plans in `src/data/zonePlans.ts`, read by `mapLayout.ts`. Each `PlotPlacement` has a top-left square plus `width`/`height` (`1×2` or `2×2`); highlight, interaction range, candle light, eruption glow, and zombie rising position use the whole footprint, and risen zombies stand on open ground beside it; `tests/mapLayout.test.ts` enforces the layout rules in [DATA_AND_BALANCE_SPEC.md](DATA_AND_BALANCE_SPEC.md).
    - **Preloaded/Archived 1-Tile-Thick Iron Barriers (`wall_iron_fence`, `wall_iron_grate`):** `wall_iron_fence` and `wall_iron_grate` remain preloaded/archived **1-tile-thick** barrier assets in `public/assets/tiles/` (available for standalone fence/grate enclosures or gate framing if needed), rather than being spliced mid-wall into Zone masonry. Whenever used, they must **ONLY** be placed on **1-tile-thick** wall runs (horizontal, vertical, or clean carved stone corner posts) and **NEVER** as solid `2×2+` filled grid blocks. All Zone interiors and thick `2×2+` solid wall masses use their Zone's single cohesive solid `wallVariant` with raised outer coping parapets and recessed hand-painted stone rooftop interiors (never stretched procedural stone rows).
  - **Multi-Tile Orientation-Aware Gates & Permanent Wall-Matched Gate-Pillars (`src/game/core/gateLayout.ts`):**
    - The map in `src/data/mapLayout.ts` contains exactly **10 locked gateways** (`23` total `GATE` tiles across `10` spans; zero 1-square gates exist on the map) plus the always-open **Zone 1 North Archway**, covered by purpose-made multi-tile locked-gate PNG assets (locked to [`docs/art-references/ref_gates_multitile.jpg`](docs/art-references/ref_gates_multitile.jpg), **Approved**, replacing legacy `tile_gate_locked.png`) paired with the approved wall-matched gateway pillars spritesheet (locked to [`docs/art-references/ref_gateway_pillars.jpg`](docs/art-references/ref_gateway_pillars.jpg)):
      - **7 × Horizontal `2×1`** (`256×128 px` → `public/assets/tiles/gate_locked_h2.png`) — Courtyard South → Zone 3 `(47..48, 56)` plus all 6 Zone-to-Zone passages.
      - **1 × Horizontal `3×1`** (`384×128 px` → `public/assets/tiles/gate_locked_h3.png`) — Zone 1 North → Zone 5 center `(47..49, 19)`.
      - **2 × Vertical `1×3`** (`128×384 px` → `public/assets/tiles/gate_locked_v3.png`) — Courtyard East → Zone 2 `(58, 47..49)` and Courtyard West → Zone 4 `(37, 47..49)`.
      - **Wall-Matched Gateway Pillars Sheet (`public/assets/tiles/gate_pillars.png`, `896×128 px`, `7×1` horizontal strip of `128×128 px` transparent 32-bit RGBA frames, loaded via `load.spritesheet('gate_pillars', '/assets/tiles/gate_pillars.png', { frameWidth: 128, frameHeight: 128 })`):**
        - **Frame `0`:** `stone_wall` horizontal front-view pillar (Chapel Courtyard South gate, Zone 1 North Archway, Zone 1↔2 west, Zone 1↔4 east)
        - **Frame `1`:** `garden_wall` horizontal front-view pillar (Zone 1↔2 east)
        - **Frame `2`:** `crypt_wall` horizontal front-view pillar (Zone 2↔3 both sides)
        - **Frame `3`:** `ossuary_wall` horizontal front-view pillar (Zone 3↔4 both sides, Zone 1↔4 west)
        - **Frame `4`:** `catacomb_wall` horizontal front-view pillar (Zone 1↔5 all 3 gates, both sides; skull-free)
        - **Frame `5`:** `stone_wall` vertical-gate UPPER pillar (Courtyard E & W vertical gates top end — vertical coping seam at `y = 0`, square beveled cap + 3/4 weathered stone front face)
        - **Frame `6`:** `stone_wall` vertical-gate LOWER pillar (Courtyard E & W vertical gates bottom end — raised square beveled cap only, running straight down into the vertical coping seam at `y = 128`, no tall front masonry face)
    - **CRITICAL Architectural Rule:** Each locked gateway renders as **ONE cohesive multi-tile wrought-iron double-gate sprite** (`GATE_DOOR_REGIONS` of `gate_locked_h2.png`, `gate_locked_h3.png`, `gate_locked_v3.png`) spanning the full `2×1`, `3×1`, or `1×3` opening anchored by permanent wall-matched `gate_pillars` sprites, with **ZERO brick wall/curb underneath the swinging iron bars** (pure ground/cobblestone remains visible beneath and between the iron bars so the gate physically swings open when unlocked). Never stack horizontal gate tiles vertically or spawn repeated `1×1` gate sprites.
    - **Permanent Wall-Matched Gate-Pillars on Open Archways & Unlocked Gates:**
      - Every gateway—both the always-open **Zone 1 North Archway** and all **10 Zone gates**—is permanently framed by **wall-matched carved gothic stone end-pillars** (`gate_pillars.png`, frames `0..6`) anchoring the flanking wall ends and cleanly capping the floor transition corners.
      - Unlocking a Zone hides only the iron doors, chain, and padlock (`GATE_DOOR_REGIONS` of `gate_locked_*`), leaving the permanent wall-matched `gate_pillars` sprites intact.
      - The always-open **Zone 1 North Archway** flanking wall ends **`(45, 39)`** and **`(50, 39)`** are permanently framed by `stone_wall`-matched pillars (`gate_pillars` frame `0`).
      - Pillar tiles on the two vertical Courtyard gates (`(37, 47)`, `(37, 49)`, `(58, 47)`, `(58, 49)`) carry `gatePillar` collision blocking movement and projectiles, leaving a clean 1-tile walkable center passage (`(37, 48)` and `(58, 48)`).
    - **Pure Core Helper (`src/game/core/gateLayout.ts` + `tests/gateLayout.test.ts`):** Pure, Phaser-free TypeScript module that groups connected `GATE` tiles from `GraveyardMapData` into typed `GateSpan` records `{ zoneId, orientation: 'horizontal' | 'vertical', spanTiles: 2 | 3, x, y, widthTiles, heightTiles }` and resolves pillar placements/variants (`getGatePillars`, `getArchwayPillars`). `GraveyardRenderer` consumes these to render permanent wall-matched `gate_pillars` sprites and spawn **one** locked-door sprite (`GATE_DOOR_REGIONS` of `gate_locked_*`) per multi-tile gateway, hiding only the door sprite when its `zoneId` unlocks.
  - **Chapel Courtyard Flooring — Rustic Cloister Yard (Option B, Locked to [`docs/art-references/ref_courtyard_option_b.jpg`](docs/art-references/ref_courtyard_option_b.jpg)):**
    - `public/assets/tiles/tile_chapel_floor.png` (`128×128 px` seamless opaque) — darker rustic warm-brown cloister brickwork base bays.
    - `public/assets/tiles/tile_chapel_walkway.png` (`512×512 px`, `4×4` grid of 16 cardinal `N|E|S|W` `128×128 px` frames via `load.spritesheet`) — bright warm sandstone bordered station walkways with chiseled curb edging connecting the central plaza directly to the Chapel steps, all 5 daytime stations (Blacksmith, Weapons Master, Chapel Altar, Sacrificial Altar, Chapel Bell), and all 4 Courtyard Zone exits.
    - `public/assets/tiles/chapel_medallion.png` (`384×384 px` RGBA, `3×3` tile flush plaza ornament) — carved gothic cross/sunburst central plaza medallion centered on the Courtyard North–South true centerline **`(48.0, 51.5)`** (`x = 46.5..49.5, y = 50.0..53.0`, top-left `(46.5, 50.0)`), aligned dead-center with the Chapel (visual `8×6`, solid foundation `8×4` at `x = 44..51, y = 44..47`), `4×1` North Archway (`x = 46..49, y = 39`), `4×2` Chapel Entrance Apron (`x = 46..49, y = 48..49`, front lanterns `(45, 48)` & `(50, 48)`), `2×3` South Grand Boulevard (`x = 47..48, y = 53..55`, south lanterns `(45, 55)` & `(50, 55)`), and `2×1` South Zone 3 Gate (`x = 47..48, y = 56`).
    - `public/assets/tiles/decal_courtyard_drain.png` (`128×128 px` RGBA) & `public/assets/tiles/decal_courtyard_leaves.png` (`128×128 px` RGBA) — flat non-blocking sanctuary floor cosmetics baked directly into the static Courtyard chunks with zero runtime overhead.
  - **Universal Floor-Type Transitions (Zero Unblended Floor Seams — `src/game/core/groundTransitions.ts`):**
    - **Universal Seam Invariant (Including Beneath 1×1 `smallStructure` Monuments):** Every boundary between two open/walkable floor types—**including tiles directly underneath 1×1 `smallStructure` monuments** (statues, obelisks, shrines, braziers, broken pillars, skull cairns, sarcophagi, obsidian obelisks)—**MUST** render with organic feathered transitions (`tile_dirt_*` + `tile_path_blob`). No two distinct walkable floor types may meet along an unblended razor-sharp 1-pixel straight line (`CHAPEL_FLOOR` / `tile_chapel_walkway` ↔ Zone `path`/`dirt`, `path` ↔ `dirt`, and `dirt` ↔ outer `turf`). Only **true structural walls (`WALL` with `!smallStructure`)** act as flush non-feathered floor borders and use split quadrant neighbor underlays; free-standing 1×1 monuments must **NEVER** suppress cobblestone feathering or stamp square unfeathered cobblestone patches beneath them.
    - **Zone `path` ↔ `dirt` (`tile_path_blob.png`, Locked to [`docs/art-references/ref_path_dirt_transitions.jpg`](docs/art-references/ref_path_dirt_transitions.jpg)):** All 5 Zones share unified `tile_path_*` and `tile_dirt_*` textures. Walkable `path` ↔ `dirt` boundaries (including tiles directly underneath 1×1 `smallStructure` monuments) use **`public/assets/tiles/tile_path_blob.png`** (`1024×768 px`, `8×6` grid of 47 canonical 8-neighbor `128×128 px` RGBA frames via `load.spritesheet`) — feathered cool-slate cobblestone road with protruding/chipped border flagstones, creeping olive moss, and scattered pebbles. Frame selection is resolved by the pure, Phaser-free core helper **`src/game/core/groundTransitions.ts`** (unit-tested in **`tests/groundTransitions.test.ts`**), which inspects cardinal (`N, E, S, W`) and diagonal (`NE, SE, SW, NW`) `floorKind` neighbors to compute canonical 47-tile blob frame indices (`0..46`) — explicitly treating only **true structural walls (`WALL` with `!smallStructure`)** as flush borders so wall-adjacent `path` cobblestones **extend flush into the wall side** rather than pulling back into a narrow dirt sliver along walls, while 1×1 `smallStructure` tiles feather organically just like open ground.
    - **Chapel Courtyard ↔ Zone Gateway Thresholds (`N/E/S/W` — Approved, Locked to [`docs/art-references/ref_courtyard_zone_transitions.jpg`](docs/art-references/ref_courtyard_zone_transitions.jpg)):** At all 4 Chapel Courtyard ↔ Zone gateways (`N`, `E`, `S`, `W`), Courtyard walkways align cleanly with the exact gateway width and composite **`tile_courtyard_edge.png`** & **`tile_courtyard_threshold.png`** (`512×128 px`, 4 directional `128×128 px` RGBA frames) blending warm sandstone & cloister brickwork organically into cold damp graveyard cobblestones & moss.
    - **Zone `dirt` ↔ Outer `turf` Feathering (Gated by Mandatory Sample-and-Approve):** Wherever `dirt` meets outer `turf`, feathered boundary transitions soften the seam organically so zero straight grid edges remain.
    - All resolved transition frames and threshold stamps bake directly into `GraveyardRenderer`'s existing `32×32`-tile static `RenderTexture` chunks **between** base floor tiles and walkable `decal_*` overlays—incurring **zero extra runtime draw calls** at 60 FPS.
  - **Split Neighbor-Floor Underlay Beneath Transparent Structural Walls (Walls as True Floor Borders) & Strict Courtyard Side Ownership:** **Wall Ends:** a path runs flush along a wall and up to its corners; only at a wall tip with dirt on both sides does the path feather, so the dirt continues around the tip. Where dirt and path meet around a wall corner, the underlay shows dirt (no square cobble patches).
    - Only **true structural walls (`WALL` with `!smallStructure`)** act as flush non-feathered floor borders and use split quadrant neighbor underlays. Structural `WALL` tiles have transparent RGBA backgrounds (just like gates) and **MUST NEVER** stamp an unrelated default ground (`tile_turf` grass) underneath them.
    - During `GraveyardRenderer` static chunk baking, each structural wall tile inspects its cardinal neighbors (`N, E, S, W`) via `resolveWallSplitUnderlay` and renders **split half/quadrant floor underlays** matching the exact floor on each side of the wall (e.g., `tile_chapel_floor` cloister bricks flush to the Courtyard side of the perimeter wall and Zone `tile_path`/`tile_dirt` flush to the Zone side) so the **wall masonry itself is the physical border** between floor types with zero stray grass strips.
    - **Strict Courtyard Side Ownership:** In `resolveWallSplitUnderlay`, `'chapel'` flooring may **NEVER** bleed onto the outward Zone-facing half of Courtyard perimeter walls (`y = 39` north half, `y = 56` south half, `x = 37` west half, `x = 58` east half) or outside the Courtyard footprint.
  - **Static Terrain Chunk Baker (Retained for 60 FPS):** `GraveyardRenderer` composites static ground tiles (including Option B Rustic Cloister Yard modular assets: `tile_chapel_floor.png`, 16-frame cardinal `tile_chapel_walkway.png`, `3×3` `chapel_medallion.png`, and `decal_courtyard_drain.png` / `decal_courtyard_leaves.png`), split neighbor-floor half/quadrant underlays beneath transparent true structural `WALL` (`!smallStructure`) tiles enforcing Strict Courtyard Side Ownership (eliminating stray `tile_turf` grass beneath walls), universal floor-type transitions (neighbor-aware `tile_path_blob.png` `path` ↔ `dirt` transitions from `src/game/core/groundTransitions.ts` — including tiles directly underneath 1×1 `smallStructure` monuments and flush against true structural walls — Courtyard ↔ Zone weathered stone gateway thresholds `tile_courtyard_edge.png` / `tile_courtyard_threshold.png` at `N/E/S/W`, and feathered `dirt` ↔ `turf` boundaries — all baked between base floor tiles and walkable `decal_*` overlays for **zero extra runtime draw calls**), walkable `decal_*` floor decals, auto-tiled structural walls, and 1×1 small structures into **`32×32`-tile (`2048×2048 px`) WebGL-safe `RenderTexture` chunks** at scene startup, stamping preloaded PNG textures at `0.5` world scale (calling `wallAutoTile.ts` for `frameIndex`, resolving `'wall_ossuary_wall'` vs. `'wall_ossuary_wall_plain'` via `shouldUseOssuarySkullVariant(x, y)`, and stamping `stamp.setTexture(textureKey, frameIndex)`), while rendering permanent wall-matched `gate_pillars.png` sprites (`getGatePillars` / `getArchwayPillars`) and spawning one multi-tile locked-door sprite (`GATE_DOOR_REGIONS` of `gate_locked_*`) per `GateSpan` from `src/game/core/gateLayout.ts` (hidden on Zone unlock, leaving the permanent wall-matched `gate_pillars` sprites intact) so mobile GPUs sustain 60 FPS with minimal draw calls. If the browser drops and restores the graphics context, the ground is repainted on Phaser's `RESTORE_WEBGL` event; anything else painted into a `RenderTexture` must do the same.
  - **Locked-Zone & Outer `VOID` Animated Mist (`src/game/core/zoneMist.ts` + `src/game/map/ZoneMistRenderer.ts`):**
    - Pure Phaser-free core module **`src/game/core/zoneMist.ts`** (unit-tested in **`tests/zoneMist.test.ts`**) computes per-Zone mist bounds and permanent non-unlockable outer **`VOID`** mask, signed distance field for undulating boundary feathering + 100% interior opacity, protruding `smallStructure` monument / interior `WALL` coping / outer `VOID` tree crown & boulder lists, deterministic tileable noise fields, and smooth unlock dissolve state transitions (~`1.6 s` swirling wispy erosion for Zones `2–5`; `VOID` stays permanently misted).
    - **`src/game/map/ZoneMistRenderer.ts`** renders the world-locked lower 100%-opaque Cold Slate fog sea and upper translucent vapor veil **on the GPU** with the WebGL shader in **`src/game/map/mistShader.ts`** (Zone/`VOID` distance fields and noise are uploaded once as textures; both layers are redrawn at `24 Hz` into small textures of one pixel per mist cell, `2 px` or larger depending on view size, then smoothly enlarged; plain still mist without WebGL; 3 opposing domain-warped NE/SW/NW vapor decks at `1.5×` drift speed with Light Bayer 4×4 dithering) + baked protruding-top `RenderTexture`s (soft vertical base-fade across both locked Zones and `VOID`, keeping `tile_turf` 100% hidden) + floating spectral pixel motes cleanly above terrain/walls/gates.
  - **Animated Day / Dusk / Night Lighting (`src/game/core/lighting.ts` + `src/game/map/DayNightLightingRenderer.ts`):**
    - Pure Phaser-free core module **`src/game/core/lighting.ts`** resolves the 3 lighting moods (**Day `08:00–19:59`** crisp overcast daylight, **Dusk `>= 20:00` during Day** warm amber-violet gothic twilight as lights ignite, **Night** moody moonlit blue-black darkness keeping unlit alleys faintly readable for twin-stick combat) and smooth crossfade interpolation weights.
    - **`src/game/map/DayNightLightingRenderer.ts`** renders smooth animated tint/darkness crossfades and warm glowing light pools around the Gravekeeper's belt lantern, Chapel windows, Courtyard lanterns, player-placed Lantern Posts, consecrated grave candles, and glowing braziers.
  - **PNG Hygiene & Shadow Rules:** All non-ground assets must be clean 32-bit RGBA transparent PNGs with zero chroma-key/magenta edge fringe, aligned bottom-center foot anchors across all 16 cells of 4×4 character sheets, and no baked ground shadows. Static structures, props, walls, monuments, and lanterns never render synthetic drop-shadow ellipses (depth comes from painted sprite shading and `setDepth(bottomY)` Y-sorting); only moving characters cast a subtle runtime ground shadow. Rendered with crisp pixel filtering and DPR capped at `Math.min(window.devicePixelRatio, 2)`.

### 4.5 Persistence & Save Architecture

- Single-player state (settings, unlocked progression, persistent resources/checkpoints) is serialized as versioned JSON in `localStorage`.
- Every save payload includes a `schemaVersion` field and passes through a migration/validation step on load so future updates never corrupt existing player saves.
- Settings (audio volume, joystick handedness/sensitivity, reduced screen shake) are stored separately from run/campaign state.

### 4.6 Planned Project Structure

```text
GraveKeeper/
├── docs/
│   └── art-references/      # Canonical visual style & spritesheet reference sheets
├── public/
│   └── assets/
│       ├── tiles/           # 128×128 PNG tiles (ground, Option B courtyard, path↔dirt & courtyard transitions, 1×1 structures, decals, plots/graves), multi-tile locked gates (h2/h3/v3), wall-matched gateway pillars (gate_pillars.png 896×128 7×1) & 1024×768 47-tile wall auto-tile sheets
│       ├── sprites/         # Landmarks, stations, props, defenses, 4×4 character & enemy spritesheets
│       ├── ui/              # 16 item icons `icon_<id>.png`, 128×128, shown by `ItemIcon` (id from `describeItem` / `describeGood`)
│       └── audio/           # SFX & ambient audio (Milestone 6) + PWA icons
├── src/
│   ├── main.ts              # Application bootstrap (mounts Phaser + UI overlay)
│   ├── bridge/              # Typed event bus & UI state store
│   ├── data/                # Static configs (weapons, skills, enemies, resources, dialogs)
│   ├── game/
│   │   ├── scenes/          # BootScene, PreloadScene, GameplayScene + gameplay/ (its modules)
│   │   ├── map/             # GraveyardRenderer.ts, ZoneMistRenderer.ts, mistShader.ts, DayNightLightingRenderer.ts
│   │   ├── entities/        # Player, enemies, projectiles, pickups
│   │   ├── systems/         # NightCombatManager.ts + combat/ (its modules)
│   │   └── core/            # Pure TypeScript rules (flowField.ts, spawner.ts, combat.ts, loot.ts, dayLoop.ts, graves.ts, economy.ts, wallAutoTile.ts, gateLayout.ts, groundTransitions.ts, zoneMist.ts, lighting.ts)
│   ├── input/               # InputManager + Desktop, Mobile dual-stick, Gamepad adapters
│   ├── storage/             # SaveManager, schema types, migrations
│   └── ui/                  # HUD overlay (SkillBar, ResourceBar, ActionDialog) & fullscreen.ts helper
├── tests/                   # Vitest unit tests for pure core logic (incl. wallAutoTile.test.ts, gateLayout.test.ts, groundTransitions.test.ts, zoneMist.test.ts) & storage
├── TECHNICAL_SPEC.md        # This document
└── vite.config.ts           # Vite & PWA configuration
```

---

## 5. Non-Functional Targets

- **Frame Rate:** Stable 60 FPS on desktop and mid-range mobile devices during peak combat.
- **Initial Load:** Keep initial JS/engine payload lightweight (< 2 MB gzipped excluding optional lazy audio/art) for fast mobile startup.
- **Touch Usability:** All interactive HUD buttons meet minimum `44×44px` touch target guidelines and avoid colliding with virtual joystick zones.
- **Audio Reliability:** Zero unhandled audio errors on mobile Safari/Chrome; gracefully unlocks Web Audio on the first pointer interaction.

---

## 6. Resolved Architectural Decisions

The open decisions originally deferred in v0.1 have been finalized across [GAME_DESIGN_SPEC.md](file:///c:/Users/MichalPompa/Desktop/GraveKeeper/GAME_DESIGN_SPEC.md) and [UI_AND_CONTROLS_SPEC.md](file:///c:/Users/MichalPompa/Desktop/GraveKeeper/UI_AND_CONTROLS_SPEC.md):
1. **UI Overlay Implementation:** **Preact + CSS** (~4 KB declarative components).
2. **Visual Style & Rendering Mode:** **Dark-Fantasy Victorian Gothic Hi-Bit Pixel Art (`128×128 px` texels per `64×64` world square)** — unified purpose-made pre-rendered PNG assets in `public/assets/tiles/` (including `1024×768 px` 47-tile Blob Auto-Tile wall spritesheets) and `public/assets/sprites/` (no procedural Canvas2D terrain textures in production; static tiles baked into `32×32` WebGL `RenderTexture` chunks), governed by [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md).
3. **Mobile Orientation Policy:** **Landscape-enforced** on mobile devices (with a rotate-device pause overlay in Portrait).
4. **Action Dialog & Targeting Behavior:** All daytime dialogs suspend world movement/input; aimed/AoE combat skills **pause** nighttime gameplay while selecting the target area (Desktop click-to-cast, Mobile tap/drag + explicit Cast button).
5. **Save Granularity:** **Auto-save at Dawn** plus **Save on Demand** from the Pause menu in `localStorage` (active run save clears on Game Over; High Score and Settings persist independently).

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

### 4.2 Game Loop, Scene Structure & Object Pooling

#### Scene Lifecycle
- **`BootScene`:** Minimal initialization, DPR/scale setup, and loading-screen handoff.
- **`PreloadScene`:** Loads purpose-made pre-rendered PNG tiles (`public/assets/tiles/` — `128×128 px` ground, 1×1 structure, decal, orientation-aware locked gate, and plot/grave assets plus the 8 `1024×768 px` 47-tile Blob Auto-Tile wall spritesheets and companion `wall_ossuary_wall_plain.png`, all loaded via `load.spritesheet('<key>', '/assets/tiles/<key>.png', { frameWidth: 128, frameHeight: 128 })`), landmark/station/prop/defense sprites, 4×4 character/enemy spritesheets (`public/assets/sprites/`), and audio assets per [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md); reports loading progress to the UI overlay.
- **`GameplayScene`:** Runs the active arena/world simulation, player controller, enemy AI, projectile systems, pickups, camera tracking, and Arcade Physics collisions.

*(Menus, HUDs, and dialogs are handled by the HTML/CSS overlay rather than separate heavy Phaser UI scenes.)*

#### Performance & Memory Discipline (Mobile-Critical)
- **Delta-Time Normalization:** All movement, cooldowns, timers, and animations scale by clamped frame delta (`dt`) to prevent physics tunneling on lag spikes or tab switches.
- **Object Pooling:** High-frequency entities—projectiles, enemies, hit particles, floating combat text, and resource drops—use pre-allocated Phaser Groups/Pools rather than repeated runtime instantiation and garbage collection.
- **Collision Layers:** Separate Phaser Arcade Physics groups for `player`, `enemies`, `playerProjectiles`, `enemyProjectiles`, `worldObstacles`, and `pickups/interactables` to keep collision checks fast and explicit.

### 4.3 UI Overlay & State Bridge

The DOM UI container sits directly over the full-viewport Phaser canvas:
- The overlay root uses `pointer-events: none` so clicks and touch drags pass straight to the game canvas.
- Only interactive UI elements (skill buttons, dialog options, pause button) opt into `pointer-events: auto`.

#### Required UI Regions
1. **Resources Bar (Top):** Compact top-screen HUD displaying Day/Night clock, active resource counts, Nights Survived, Begin Night trigger, and Pause menu.
2. **Vitals & Skill Bar (Bottom):** Centered along the bottom edge with safe clearance from mobile left/right thumb stick zones. Stacks prominent **HP (left) and Mana (right)** bars matched to the exact width of the full action bar directly above the 4 skill slots and flanking potion buttons (cooldown overlays, Mana costs, touch targets `>= 44×44px`, desktop hotkey hints).
3. **Action Dialogs:** Contextual overlay cards/modals for narrative prompts, interactable choices, or upgrade actions. Opening an action dialog cleanly suspends combat input (and pauses or slows the simulation as defined by gameplay specs).

#### Bridge Communication Rules
- **Game → UI (State Snapshots & Events):** Emit updates only when values change or at a throttled cadence (e.g., 10–15 Hz for smooth cooldown bars) rather than triggering DOM updates on every 60 FPS frame.
- **UI → Game (Intents):** UI emits explicit command events (e.g., `TRIGGER_SKILL`, `SELECT_DIALOG_OPTION`, `SET_PAUSED`) consumed safely inside the game loop.

### 4.4 Responsive Viewport, Camera & Mobile Ergonomics

- **Viewport Management:** Full-screen layout using `100dvh` / `100vw`, `touch-action: none`, `user-select: none`, and CSS safe-area padding (`env(safe-area-inset-*)`) to respect notches and gesture bars.
- **Camera & World Scaling:** Use `Phaser.Scale.RESIZE` paired with a dynamic camera zoom factor derived from viewport dimensions so desktop and mobile players see a fair, balanced gameplay area without stretching.
- **Orientation Strategy:** Mobile play **enforces Landscape orientation** (displaying a pause/rotate overlay in Portrait) for comfortable dual-thumb ergonomics alongside the centered bottom 4-slot skill bar.
- **Rendering Mode, Asset Pipeline & Terrain Chunking (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)):**
  - **Unified Hi-Bit PNG Pipeline (Zero Procedural Production Textures):** High-Resolution 32-bit Dark-Fantasy Victorian Gothic Pixel Art (**`128×128 px`** texel density per `64×64` logical world square; **`1024×768 px`** `8×6` 47-tile Blob Auto-Tile spritesheets for all 8 `WallVariant` structural walls plus companion `wall_ossuary_wall_plain.png`; **`1024×768 px`** central Chapel class; **`384×256 px` / `256×256 px`** multi-square stations; **`4×4` animated spritesheets** at `128×160 px`/cell for moving characters). All production art is preloaded as purpose-made PNG files from **`public/assets/tiles/`** (ground tiles, ground edge transition overlays, 47-tile wall auto-tile sheets, 1×1 small structures, walkable floor decals, orientation-aware locked gates, plots/grave tiers) and **`public/assets/sprites/`** (Chapel, stations, environmental props, defenses, character/enemy spritesheets), subject to the mandatory user sample-and-approve gate in [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) (never substituting programmatically synthesized or procedural flat textures for hand-crafted hi-bit art). The temporary Canvas2D texture generator (`src/game/assets/generateTerrainTextures.ts`) is scheduled for complete retirement in the graphics overhaul.
  - **47-Tile 8-Neighbor Blob Wall Auto-Tiling (`src/game/core/wallAutoTile.ts`):**
    - Structural wall tiles (`tile.type === 'WALL'` with `!tile.smallStructure`) never render as isolated horizontal-only strips; each of the 8 `WallVariant` sheets (`wall_hedge`, `wall_stone_wall`, `wall_iron_fence`, `wall_garden_wall`, `wall_crypt_wall`, `wall_ossuary_wall`, `wall_iron_grate`, `wall_catacomb_wall`) plus companion **`wall_ossuary_wall_plain.png`** is a **`1024×768 px`** spritesheet (`8 columns × 6 rows` of `128×128 px` frames; frame indices `0..46` active, frame `47` unused/transparent) loaded via `load.spritesheet('<key>', '/assets/tiles/<key>.png', { frameWidth: 128, frameHeight: 128 })`.
    - **Wall Architectural Geometry:** Single-tile-thick runs use slim, crisp ~`50px`-wide coping/canopy profiles with carved stone corner posts on iron barriers (`docs/art-references/ref_single_walls_z1.jpg`, `ref_single_walls_iron.jpg`, `ref_single_walls_z2_z5.jpg`); solid `2×2+` wall masses render as unified parapet-framed bastions/thickets with a **raised outer coping parapet enclosing a recessed hand-painted roof or thicket interior** (`docs/art-references/ref_solid_2x2_z1_z3.jpg`, `ref_solid_2x2_z4_z5.jpg`).
    - **Pure Core Logic Separation & Irregular Ossuary Skull Spacing:** `src/game/core/wallAutoTile.ts` is a pure, Phaser-free TypeScript module that computes the canonical 47-tile blob frame index (`0..46`) from `GraveyardMapData` and tile coordinates `(x, y)` and exposes the pure deterministic helper **`shouldUseOssuarySkullVariant(x, y)`**, unit-tested in `tests/wallAutoTile.test.ts`. For `ossuary_wall` tiles, `shouldUseOssuarySkullVariant(x, y)` selects between `wall_ossuary_wall.png` (skull alcove) and **`wall_ossuary_wall_plain.png`** (`1024×768 px` 47-tile blob sheet with plain recessed stone arch bays) to produce **irregular 1-tile and 2-tile plain-bay spacing between skull alcoves** (never placing skulls on every consecutive tile). Zone 5 **`wall_catacomb_wall`** stays **strictly skull-free** (dark sculpted basalt arcades).
    - **Single Consistent Wall Variant per Zone (`ZoneThemeConfig` in `src/data/zones.ts`):** To prevent sharp, unnatural mid-wall material transitions (such as green hedges abruptly splicing into grey stone coping), `ZoneThemeConfig` specifies a single `wallVariant` per Zone (replacing legacy `primaryWall` / `secondaryWall` mixing), while the central **Chapel Courtyard perimeter** uses classic weathered parish stone (`stone_wall`): Zone 1 (`Old Parish Yard`) uses `hedge`; Zone 2 (`East Orchard`) uses `garden_wall`; Zone 3 (`South Crypts`) uses `crypt_wall`; Zone 4 (`West Ossuary`) uses `ossuary_wall` (with companion `wall_ossuary_wall_plain` for irregular 1–2 plain-bay skull spacing); Zone 5 (`Outer Catacombs`) uses `catacomb_wall`.
    - **Same-Variant Connection & Masking Rules (`wallAutoTile.ts`):** A structural wall tile (`WALL` with `!smallStructure`) connects to cardinal (`N, E, S, W`) and diagonal (`NE, SE, SW, NW`) neighbors **ONLY** if the neighbor is either (a) a structural `WALL` tile (`!smallStructure`) with the **exact same `wallVariant`**, or (b) a `GATE` tile (seamless abutment to Zone gates). This guarantees clean finished edges wherever two distinct areas meet (e.g., where Zone 1 `hedge` borders the Chapel Courtyard `stone_wall` perimeter, or where two Zones meet along a shared border). A diagonal neighbor only counts when **both** flanking cardinal neighbors are connected, yielding exactly 47 canonical states (continuous horizontal/vertical runs, mitered `L`/`T`/`+` junctions, and 100% solid `2×2+` multi-tile clusters). Free-standing 1×1 `smallStructure` monuments (`statue`, `obelisk`, `shrine`, `brazier`, `broken_pillar`, `skull_cairn`, `sarcophagus`, `obsidian_obelisk`) do not merge into adjacent wall auto-tiling.
    - **Preloaded/Archived 1-Tile-Thick Iron Barriers (`wall_iron_fence`, `wall_iron_grate`):** `wall_iron_fence` and `wall_iron_grate` remain preloaded/archived **1-tile-thick** barrier assets in `public/assets/tiles/` (available for standalone fence/grate enclosures or gate framing if needed), rather than being spliced mid-wall into Zone masonry. Whenever used, they must **ONLY** be placed on **1-tile-thick** wall runs (horizontal, vertical, or clean carved stone corner posts) and **NEVER** as solid `2×2+` filled grid blocks. All Zone mazes and thick `2×2+` solid wall masses use their Zone's single cohesive solid `wallVariant` with raised outer coping parapets and recessed hand-painted rooftop/thicket interiors (never stretched procedural stone rows).
  - **Orientation-Aware Continuous Locked Gates:**
    - Locked Zone gates **MUST** adapt to gateway orientation derived from adjacent wall topology: **`horizontal`** for North/South passages bordered by walls on East/West, and **`vertical`** for East/West passages bordered by walls on North/South—never rendering horizontal gate graphics stacked vertically.
    - Multi-tile gateways (e.g., 2–3 tile openings) must render as **one cohesive continuous barred & chained gateway** anchored by stone end-pillars at the wall boundaries rather than repeating miniature standalone gates on every tile.
    - Gateway orientation and span-segment resolution (end-pillars vs. continuous center span) must live in pure, unit-tested core logic alongside `wallAutoTile.ts` so rendering stays deterministic and Phaser-independent.
  - **Organic Ground-Type Edge Transitions (Neighbor-Aware Pure Logic & Static Chunk Baking):**
    - Walkable ground transitions (`tile_path_*` cobblestones ↔ `tile_dirt_*` mossy dirt, plus outer turf / Courtyard thresholds) are resolved by a pure, Phaser-free core helper in `src/game/core/` (with dedicated Vitest unit tests in `tests/`) that inspects cardinal (`N, E, S, W`) and diagonal (`NE, SE, SW, NW`) `floorKind` neighbors to determine which feathered transparent edge/corner transition overlay frames to stamp onto cobblestone border tiles (purpose-made hi-bit PNG sheet pending the `15:00` Sample-and-Approve gate per [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)).
    - Resolved transition overlays are stamped directly into `GraveyardRenderer`'s existing `32×32`-tile static `RenderTexture` chunks **between** the base floor tile (`tile_path_*` / `tile_dirt_*`) and walkable `decal_*` overlays—incurring **zero extra runtime draw calls** at 60 FPS.
  - **Static Terrain Chunk Baker (Retained for 60 FPS):** `GraveyardRenderer` continues to composite static ground tiles, neighbor-aware ground edge/corner transition overlays (stamped between base floor tiles and walkable `decal_*` overlays for **zero extra runtime draw calls**), walkable `decal_*` floor decals, auto-tiled structural walls, and 1×1 small structures into **`32×32`-tile (`2048×2048 px`) WebGL-safe `RenderTexture` chunks** at scene startup, stamping preloaded PNG textures at `0.5` world scale (calling `wallAutoTile.ts` for `frameIndex`, resolving `'wall_ossuary_wall'` vs. `'wall_ossuary_wall_plain'` via `shouldUseOssuarySkullVariant(x, y)`, and stamping `stamp.setTexture(textureKey, frameIndex)`) so mobile GPUs sustain 60 FPS with minimal draw calls.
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
│       ├── tiles/           # 128×128 PNG tiles (ground, 1×1 structures, decals, gates, plots/graves) + 1024×768 47-tile wall auto-tile sheets
│       ├── sprites/         # Landmarks, stations, props, defenses, 4×4 character & enemy spritesheets
│       └── audio/           # SFX & ambient audio (Milestone 6) + PWA icons
├── src/
│   ├── main.ts              # Application bootstrap (mounts Phaser + UI overlay)
│   ├── bridge/              # Typed event bus & UI state store
│   ├── data/                # Static configs (weapons, skills, enemies, resources, dialogs)
│   ├── game/
│   │   ├── scenes/          # BootScene, PreloadScene, GameplayScene
│   │   ├── entities/        # Player, enemies, projectiles, pickups
│   │   ├── systems/         # Combat, spawning, skill execution, collision setup
│   │   └── core/            # Pure TypeScript rules (damage math, cooldowns, resources, wallAutoTile.ts)
│   ├── input/               # InputManager + Desktop, Mobile dual-stick, Gamepad adapters
│   ├── storage/             # SaveManager, schema types, migrations
│   └── ui/                  # HUD overlay (SkillBar, ResourceBar, ActionDialog)
├── tests/                   # Vitest unit tests for pure core logic (incl. wallAutoTile.test.ts) & storage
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

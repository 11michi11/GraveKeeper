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
- **`PreloadScene`:** Loads sprite atlases, tilemaps, and audio assets; reports loading progress to the UI overlay.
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
1. **Resources Section:** Compact top-screen HUD displaying active resource counts and subtle change feedback.
2. **Skill Bar (Bottom):** Centered along the bottom edge with safe clearance from mobile left/right thumb stick zones. Displays cooldown radial/bar overlays, resource costs, touch targets (`>= 44×44px`), and keyboard hotkey hints on desktop.
3. **Action Dialogs:** Contextual overlay cards/modals for narrative prompts, interactable choices, or upgrade actions. Opening an action dialog cleanly suspends combat input (and pauses or slows the simulation as defined by gameplay specs).

#### Bridge Communication Rules
- **Game → UI (State Snapshots & Events):** Emit updates only when values change or at a throttled cadence (e.g., 10–15 Hz for smooth cooldown bars) rather than triggering DOM updates on every 60 FPS frame.
- **UI → Game (Intents):** UI emits explicit command events (e.g., `TRIGGER_SKILL`, `SELECT_DIALOG_OPTION`, `SET_PAUSED`) consumed safely inside the game loop.

### 4.4 Responsive Viewport, Camera & Mobile Ergonomics

- **Viewport Management:** Full-screen layout using `100dvh` / `100vw`, `touch-action: none`, `user-select: none`, and CSS safe-area padding (`env(safe-area-inset-*)`) to respect notches and gesture bars.
- **Camera & World Scaling:** Use `Phaser.Scale.RESIZE` paired with a dynamic camera zoom factor derived from viewport dimensions so desktop and mobile players see a fair, balanced gameplay area without stretching.
- **Orientation Strategy:** Mobile play **enforces Landscape orientation** (displaying a pause/rotate overlay in Portrait) for comfortable dual-thumb ergonomics alongside the centered bottom 4-slot skill bar.
- **Rendering Mode & Budget:** High-Resolution 32-bit Dark Gothic Pixel Art (**`128×128 px` hi-res texel density** per `64×64` logical world square; **`1024×768 px`** central Chapel; **`384×256 px` / `256×256 px`** multi-square stations) loaded as pre-baked PNG assets from `public/assets/sprites/`. Rendered with crisp pixel filtering and DPR capped at `Math.min(window.devicePixelRatio, 2)` across `2048×2048 px` WebGL-safe terrain chunks.

### 4.5 Persistence & Save Architecture

- Single-player state (settings, unlocked progression, persistent resources/checkpoints) is serialized as versioned JSON in `localStorage`.
- Every save payload includes a `schemaVersion` field and passes through a migration/validation step on load so future updates never corrupt existing player saves.
- Settings (audio volume, joystick handedness/sensitivity, reduced screen shake) are stored separately from run/campaign state.

### 4.6 Planned Project Structure

```text
GraveKeeper/
├── public/
│   └── assets/              # Sprite atlases, tilemaps, audio, PWA icons
├── src/
│   ├── main.ts              # Application bootstrap (mounts Phaser + UI overlay)
│   ├── bridge/              # Typed event bus & UI state store
│   ├── data/                # Static configs (weapons, skills, enemies, resources, dialogs)
│   ├── game/
│   │   ├── scenes/          # BootScene, PreloadScene, GameplayScene
│   │   ├── entities/        # Player, enemies, projectiles, pickups
│   │   ├── systems/         # Combat, spawning, skill execution, collision setup
│   │   └── core/            # Pure TypeScript rules (damage math, cooldowns, resources)
│   ├── input/               # InputManager + Desktop, Mobile dual-stick, Gamepad adapters
│   ├── storage/             # SaveManager, schema types, migrations
│   └── ui/                  # HUD overlay (SkillBar, ResourceBar, ActionDialog)
├── tests/                   # Vitest unit tests for pure core logic & storage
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
2. **Visual Style & Rendering Mode:** **High-Resolution 32-bit Dark Gothic Pixel Art (`128×128 px` texels per `64×64` world square)** — rich 3/4 top-down RPG pixel detail (curved roof shingles, weathered masonry, dark-outlined organic foliage, mossy grass-to-cobblestone transitions, environmental props) with dark gothic lighting and real PNG assets in `public/assets/sprites/`.
3. **Mobile Orientation Policy:** **Landscape-enforced** on mobile devices (with a rotate-device pause overlay in Portrait).
4. **Action Dialog & Targeting Behavior:** All daytime dialogs suspend world movement/input; aimed/AoE combat skills **pause** nighttime gameplay while selecting the target area (Desktop click-to-cast, Mobile tap/drag + explicit Cast button).
5. **Save Granularity:** **Auto-save at Dawn** plus **Save on Demand** from the Pause menu in `localStorage` (active run save clears on Game Over; High Score and Settings persist independently).

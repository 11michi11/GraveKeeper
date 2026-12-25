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

**Result:** Done. Scaffold, static data, typed bridge and UI shell are in place. Details: [archive](docs/implementation-plan-archive.md).

---

## Milestone 2: Hand-Crafted Radial Graveyard Map, Hi-Res 32-bit Dark Gothic Pixel Art, Camera & Unified Input
**Goal:** Deliver high-resolution 32-bit Dark Gothic Pixel Art (`128×128 px` texel density per `64×64` logical square, real PNG sprites & 4-way character sprite sheets in `public/assets/sprites/`, grounded static structures without synthetic drop shadows, rich main paths + mossy dirt + gothic floor decals), build the spacious **`96×96`** radial graveyard centered on a **large `8×6` Chapel building** with **multi-square (`2×2` / `3×2`) daytime stations** and 5 gated **Zones** (`10 / 15 / 20 / 25 / 30` plots = 100 total, hand-drawn walled burial sections joined by avenues, where even Zone 1 spans well beyond a single screen), plus smooth camera follow, tile collision, centered bottom HP/Mana + skill bar HUD, and unified Desktop + Mobile twin-stick controls.

**Result:** Done. Map, camera and unified input work. The graphics work continued as M2.5 below. Details: [archive](docs/implementation-plan-archive.md).

### Active Graphics Overhaul Backlog (M2.5 — Full Purpose-Made PNG Migration)
**Goal:** Replace all placeholder and Canvas2D graphics, following **[ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)** and the **Sample-and-Approve Gate for All New Graphics** (`README.md` Rule #9).

**Result:** Done in code: hi-bit PNG terrain, walls, gates, pillars, Courtyard, mist and hand-drawn Zone layouts (`src/data/zonePlans.ts`). Some art is still pending (below). Details: [archive](docs/implementation-plan-archive.md).

#### Leftovers
- [ ] **Grave Art for `1×2` and `2×2`:** Bespoke Nano Banana art via Sample-and-Approve; enlarged `1×1` PNGs are placeholders until then.
- [ ] **Remaining Nano Banana Assets (Pending Sample-and-Approve, Dec 25 Reset):** Deliver transparent RGBA `4×4` zombie spritesheets for `zombie_ghoul_spritesheet.png`, `zombie_blight_spitter_spritesheet.png`, and `zombie_dread_brute_spritesheet.png` *(in M4, all 4 archetypes use full distinct stats/AI/projectiles with `Ghoul`, `Blight Spitter`, and `Dread Brute` temporarily rendered via distinct scaled & tinted placeholder variants of approved `zombie_shambler_spritesheet.png` — Option A pending Dec 25 quota reset)*, bespoke 4-way **Gravekeeper shooting animation spritesheet** `keeper_shoot_spritesheet.png` (`4×4` hi-bit matching `keeper_spritesheet.png`), bespoke grave tier sprites `tile_grave_t4.png` (Reinforced Crypt) and `tile_grave_t5.png` (Hallowed Vault) *(temporarily reusing `tile_grave_t3.png`)*, and the bespoke PWA app icon.

---

## Milestone 3: Day Phase Loop, Funerals, Square Action Picker & Zone Unlocks *(Done)*
**Goal:** Deliver the complete daytime management loop—interacting with squares within reach (`<= 2.5` tiles) to perform funerals directly, advance the clock, upgrade plots with upfront Gold payment, consecrate graves, signpost Dusk, and unlock zones.

**Result:** Done, including the Pass 2 refinement (5 plot tiers, upfront costs, Dusk at `20:00`, lighting, mist, Building Bar). Details: [archive](docs/implementation-plan-archive.md).

---

## Milestone 4: Night Combat, BFS Pathfinding, Firearms, Enemies & Dawn Loop
**Goal:** Make the full Day ↔ Night survival loop playable from start to Game Over.

**Result:** Done. The full Day ↔ Night loop was confirmed by playtest. M5 changed the drop rule: rare guns can repeat, each rare spade drops once. Details: [archive](docs/implementation-plan-archive.md).

#### Leftovers
- [ ] Object pooling for zombies, pickups, and floating text: not built; only needed if crowded nights stutter.
- Zombie art is still placeholder (see the M2.5 leftovers).

---

## Milestone 5: Daytime Stations, 10-Skill System & Pause-to-Aim Targeting
**Goal:** Implement all 4 Chapel Courtyard stations, all 10 progressive skills (5 Martial + 5 Spirit), 4-slot customizable loadout, HP/Mana potions, and Pause-to-Aim targeting UX.

### Build Steps (playtest after each)
- [x] **Step 1 — Shops:** all 4 station dialogs, both new guns, rare items, spades, potions, Max Mana, and working Iron Spikes & Lantern Posts (combat effects, wear, upgrades; moved here from Milestone 6). Skills can already be learned, upgraded, and slotted.
- [x] **Step 2 — Instant Skills:** *Shovel Sweep*, *Sanctuary Ward*, *Evade Roll*, *Fan Volley*, cooldowns, and Mana.
- [x] **Step 3 — Keeper Screen:** Equipment and Skills tabs, own copies of guns, selling guns; shops only sell and upgrade.
- [ ] **Code split before Step 4:** steps S1–S3 and C1–C3 of [docs/REFACTORING_PLAN.md](docs/REFACTORING_PLAN.md) (moves code, no behaviour change). S4 and S5 can wait.
- [ ] **Step 3b — Blacksmith & inventory redesign** (own session, after the code split): Sacrificial Altar opens at the altar; RPG-style Blacksmith with Shop and Upgrade tabs, inventory grid, item dialog, drag and drop; the same grid on the Keeper Screen; leveled spikes and lanterns; 5 rare spades; sale price 50% of value. Item names stand in for icons.
- [ ] **Step 4 — Aimed Skills:** pause-to-aim and the other 6 skills.

### Deliverables
- **Daytime Station Dialogs (`src/ui/dialogs/`, built on `DialogFrame` and its dialog rules):**
  - **Blacksmith (Gold):** Buy/upgrade/sell Firearms (Revolver, Blunderbuss, Crossbow + zombie-dropped Rare Variants), Funeral Speed upgrades (`Lv 0–4`), HP & Mana Potions, and Iron Spikes / Lantern Posts inventory + blueprint upgrades.
  - **Weapons Master (Gold):** Learn & upgrade (`Lv 1–3`) the **5 Martial skills** unlocked per zone.
  - **Chapel Altar (Faith):** Learn & upgrade (`Lv 1–3`) the **5 Spirit skills** unlocked per zone, upgrade **Max Mana (`Lv 0–5`)**, without the altar unlock.
  - **Sacrificial Altar:** Opened here for `40 Faith`. Convert **Relics → Faith** (`1 → 25`, Sacrifice 1 or Sacrifice All).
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
  - Final visual QA pass across all `128×128 px` hi-bit dark gothic PNG tiles, graves (empty, tiers 1–5, consecrated), defenses (`defense_spikes.png`, `defense_lantern.png`), central Chapel, multi-square stations, and `4×4` character/zombie spritesheets per [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) (zero procedural Canvas2D textures remaining).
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

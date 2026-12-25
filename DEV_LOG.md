# Development Log — GraveKeeper

> **Update rule:** Update this file after **every implementation iteration**, before starting the next one. Record what changed, what is done / in progress / not started, real verification results and next steps, and keep the **Current Snapshot** in sync. Log long or parallel work as in progress **before** starting it. Do not record commit status, git knows it. Keep the newest 3 entries here and move older ones to [docs/dev-log-archive.md](docs/dev-log-archive.md). See [AGENTS.md](AGENTS.md).

---

## Progress So Far

Summary of Entries 1–36 (2026-12-18 to 2026-12-25). Details are in the [archive](docs/dev-log-archive.md) and in the entries below.

### M1 and M2 — Scaffold, map, camera, input
- Spec-driven project: Vite, TypeScript, Phaser 3, Preact, Vitest and PWA. Pure rules live in `src/game/core/`, data in `src/data/`, and a typed bridge links Preact and Phaser.
- A `96×96` radial graveyard with a central Chapel, 5 stations and 5 gated Zones holding 10 / 15 / 20 / 25 / 30 graves.
- Keyboard and mouse on desktop, two thumb sticks on phones.

### M2.5 — Graphics and map layout
- All terrain, walls, props and the Keeper are hand-made PNGs. Procedural terrain textures were deleted.
- Each Zone has one wall type. Vertical and solid walls, gates, gateway pillars and floor transitions have their own approved art, archived in `docs/art-references/`.
- Zones are hand-drawn text plans in `src/data/zonePlans.ts` (walled burial sections). The seeded maze generator is gone.
- Touching walls join, walls run flush to the avenues, and there are no blocked diagonals or one-way traps. Graves are `1×2` (standard) or `2×2`.
- Rejected: pillars assembled by Claude instead of Nano Banana, changing approved art without being asked, and graves or monuments that read as part of a wall.

### M3 — Day loop
- Funerals within 2.5 tiles, 5 plot tiers (one unlocked per Zone), Faith or Relic consecration, and Zone unlocks in order. Costs are paid upfront; a funeral's reward never pays for itself.
- Night starts only by hand (Chapel Bell or Begin Night).
- Animated Day, Dusk and Night lighting, and a cold-slate mist over locked Zones and outside the map.

### M4 — Night combat
- BFS pathfinding, grave cluster spawner, 4 zombie types, twin-stick shooting without auto-aim, loot, Dawn loop, Game Over and best record.
- Zombie speeds are at most half of the Keeper's speed, and better plot tiers slow them more.
- Shots start at chest height, on the same line as the aim line. Walls stop shots.
- Dialogs have a red X instead of Cancel/Close, one tap on a grave performs the funeral, and they do not scroll on phones.
- The Keeper can walk behind the Chapel and the stations. Only their base rows are solid.
- Mist is drawn on the GPU (the processor version was the cause of ~20 FPS on the user's desktop). The ground is repainted after a lost graphics context.
- Zombies, pickups and floating text are not pooled. Build pooling only if crowded nights stutter.

### M5 — Stations, skills, Keeper Screen (steps 1–3 of 4)
- Shops for guns, spades, potions, defenses and skills. Iron Spikes and Lantern Posts work in combat (moved here from M6).
- 10 skills can be learned and upgraded (Lv 1–3). The 4 instant skills work; the 6 aimed skills only show a message.
- Keeper Screen (Equipment and Skills tabs): changes only by day, view-only at night. One gun is carried per night.
- Shops only sell and upgrade. Gun copies are allowed, each with its own level. Rare guns can drop again; a rare spade drops only once.
- Guns sell for half of what was spent (rare guns have a fixed value). The equipped gun and the free starting Revolver cannot be sold. Selling takes two taps.
- The gun list may scroll (the only exception to the no-scrolling rule).

### Bug fixes and process
- Shooting works by Day too (hold 0.18 s; silent in Build Mode).
- The Keeper and zombies never overlap, and melee damage needs touching hitboxes.
- `RESUME.txt` holds the opening prompt for the next session and is rewritten at the end of every step.
- Cheaper work goes to a Worker Model; see `AGENTS.md`. Lessons are in [RETROSPECTIVE.md](RETROSPECTIVE.md).

---

## Current Snapshot (2026-12-25)

| Milestone | Status |
| :--- | :--- |
| **M1 — Scaffold, Data & Bridge** | Done |
| **M2 — Map, Camera & Input** | Done |
| **M2.5 — Hi-Bit Graphics** | Done in code; some Nano Banana art still pending |
| **M3 — Day Loop, Funerals & Zones** | Done |
| **M4 — Night Combat & Dawn Loop** | Done (full loop confirmed by playtest) |
| **M5 — Stations, Skills & Pause-to-Aim** | In progress: steps 1–2 playtested, step 3 awaits playtest, step 4 not started |
| **M6 — Audio** | Planned (defenses moved to M5, lighting already done) |
| **M7 — Saves, PWA & Polish** | Planned (PWA install and fullscreen already done) |

---

## Open Items

**Next**
- Code split S1–S3 and C1–C3 ([plan](docs/REFACTORING_PLAN.md)); two workers can run in parallel.
- Milestone 5 step 4: pause-to-aim and the 6 aimed skills, then remove the "Aimed skills start working…" message in `GameplayScene.useSkillSlot`.

**Waiting for the user**
- Playtest the Keeper Screen (step 3, copies, selling).
- Playtest Entry 34 (daytime shooting, solid bodies). Watch whether nights got harder or easier.
- Decide on the Zone 1 vertical wall vine sample ([preview](docs/art-samples/zone1-vertical-ivy/preview.png)). Nothing is integrated before approval.

**Art (Nano Banana, sample and approve first)**
- Zombie sheets for Ghoul, Blight Spitter and Dread Brute (now tinted and scaled Shamblers).
- Keeper shooting animation, and a Keeper portrait (now the enlarged sprite).
- Grave tiers 4 and 5 (now tier 3 art), and `1×2` / `2×2` graves (now enlarged `1×1` art).
- 14 icons for skills, potions, spikes and lanterns (now names).
- App icon (now a placeholder made from the Chapel medallion).

**Testing and known gaps**
- Nothing tested on a real phone since Entry 26, including the third-finger skill tap, the camera cutout fix, ground repaint and Entry 34.
- A crowded night and long sessions (heat) were not measured with the performance recorder.
- Pausing or opening a dialog does not pause sprite animations and tweens (seen in the code, not reproduced). Step 4 needs them frozen.
- Never decided: moving the lighting to the GPU (Entry 25).
- Minor: the top ~6 px of a Dread Brute's head cannot be hit when it stands right below a wall. Courtyard lantern posts can be walked through.

**Before release**
- Remove the temporary DEV QA panel / Debug drawer (zone unlocks, lighting moods, `+ Riches`, `+ Rare items`, performance recorder).
- Balance in Milestone 7 (for example, gold runs out after 100 graves).

---

**Latest Verified Build (Entry 36):**
- `tsc --noEmit`: **0 errors**
- `vitest run`: **23 test files, 205/205 tests passing**
- `npm run qa:layout`: **855 views pass**; `npm run qa:sim`: **113 checks pass**
- `vite build` + PWA: **Clean build** (`dist/sw.js`, `dist/manifest.webmanifest`)

---

## Entry 36 — 2026-12-25 · New Way of Working (DONE)

- User approved the retrospective's proposals. All project rules stay in `AGENTS.md`; `CLAUDE.md` holds only Claude-specific notes.
- **Done:** new `AGENTS.md` (one session per step, definition of done, spec walk-through, targeted edits instead of rebuilding modules, local commit per step), `CLAUDE.md`, skills `gk-step` and `gk-art-brief` in `.claude/skills/`, shorter log and plan with archives in `docs/`.
- **Permanent checks** in `scripts/qa/` ([how to use](scripts/qa/README.md)): `npm run qa:layout` (855 dialog and HUD views at 5 screen sizes) and `npm run qa:sim` (6 scenarios, 113 checks in the real game). About 16 s together, no new dependency. Not covered: wave spawning, natural Dawn, zombie spitting, rare-drop odds, performance.
- **Refactoring plan** in `docs/REFACTORING_PLAN.md` (plan only, no code moved).
- **Fixed, found by the new layout check:** on phones up to 345 px high, the funeral dialog's consecration buttons are now 40 px high (were 38), and the "Not enough daylight" version no longer scrolls.

### Verification
- `npm test` 23 files, 205/205; `npm run build` clean; `qa:layout` and `qa:sim` pass with an empty exception list.

---

## Entry 35 — 2026-12-25 · Process Review (DONE)

- `RETROSPECTIVE.md` rewritten with measured token use, causes of past problems, and an ordered list of changes. Approved by the user the same day; applied in Entry 36.

---

## Entry 34 — 2026-12-25 · Bug Fixes: Daytime Shooting, Solid Bodies, Zone 1 Vertical Vines (1 and 2 DONE, awaiting playtest; 3 awaiting the user's decision)

- User reports: (1) shooting should work at all times; (2) zombies stack on each other and on the Keeper, contact damage should apply when hitboxes touch; (3) vertical Zone 1 walls have no vines on top.
- Rules for 1 and 2 are in `UI_AND_CONTROLS_SPEC.md` (§3.2) and `GAME_DESIGN_SPEC.md` (combat). Implementation by a Sonnet worker.
- Cause of 3: the approved reference shows vines on vertical walls, but `wall_hedge.png` has bare tops in its vertical frames. A sample and a Nano Banana brief are being prepared; nothing is integrated before the user approves.

### What Changed
- **Shooting by Day:** press rule in `inputMath.ts` (hold `0.18 s` fires, shorter selects), right stick active by Day, silent in Build Mode; `NightCombatManager.updateDay()` shares the gun and bullet code with the Night.
- **Solid bodies:** `bodyCollision.ts` (new) blocks the Keeper's steps at zombies, separates zombies without entering walls, and tests contact. Melee damage needs contact; `attackRangePx` now exists only for the Blight Spitter.
- **Vines (not in the game):** placeholder sheet, before/after preview and Nano Banana brief are in `docs/art-samples/zone1-vertical-ivy/`. Frame 6 (plain vertical) covers 53 Zone 1 tiles and matters most.

### Verification
- `tsc` 0 errors, `npm test` 23 files, 205/205 passing, `npm run build` clean.
- Real game, headless: 20 zombies chasing the Keeper overlap at most 0.25 px (0.05 px with the Keeper), 0 hits without contact, the Keeper is never pushed, 12 of 12 zombies pass a 1-tile corridor, 60 zombies cost about 0.4 ms per frame on desktop. Not tested on a phone or play-tested.
- Nights may feel harder (zombies block the way) or easier (no hits from a distance); watch this in the playtest.

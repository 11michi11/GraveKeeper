# Development Log — GraveKeeper

> **Update rule:** Update this file after **every implementation iteration**, before starting the next one. Record what changed, what is done / in progress / not started, real verification results and next steps, and keep the **Current Snapshot** in sync. Log long or parallel work as in progress **before** starting it. Do not record commit status, git knows it. Keep the newest 3 entries here and move older ones to [docs/dev-log-archive.md](docs/dev-log-archive.md). See [AGENTS.md](AGENTS.md).

---

## Progress So Far

Summary of Entries 1–39 (2026-12-18 to 2026-12-25). Details are in the [archive](docs/dev-log-archive.md) and in the entries below.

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
- The scene and the combat manager are split into modules under `scenes/gameplay/` and `systems/combat/` (no change for the player). S4 and S5 of the plan are still open.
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
| **M5 — Stations, Skills & Pause-to-Aim** | In progress: steps 1–2 playtested, step 3 awaits playtest, step 3b designed, step 4 not started |
| **M6 — Audio** | Planned (defenses moved to M5, lighting already done) |
| **M7 — Saves, PWA & Polish** | Planned (PWA install and fullscreen already done) |

---

## Open Items

**Next** (order approved by the user, one session each)
1. Milestone 5 step 3b: Sacrificial Altar opens at the altar, new Blacksmith, inventory grid on the Keeper Screen, leveled defenses, 5 rare spades (Entry 38). Item names stand in for icons.
2. Milestone 5 step 4: pause-to-aim and the 6 aimed skills, then remove the "Aimed skills start working…" message in `SkillController.useSlot`. Any time later: S4 and S5 of the [code split](docs/REFACTORING_PLAN.md).

**Waiting for the user**
- Confirm Claude's proposals for step 3b (`DATA_AND_BALANCE_SPEC.md` 4.3 and 6.1): 3 new rare spades and their bonuses, rare spades cannot be upgraded, values of rare spades, shop prices of spikes and lanterns by level.
- Generate the Nano Banana images: 12 ready orders in [docs/art-samples/ORDERS.md](docs/art-samples/ORDERS.md), Order 1 (item icons) first.
- Playtest the Keeper Screen (step 3, copies, selling).
- Playtest Entry 34 (daytime shooting, solid bodies). Watch whether nights got harder or easier.

**Art (Nano Banana, sample and approve first; prompts in [ORDERS.md](docs/art-samples/ORDERS.md))**
- Zombie sheets for Ghoul, Blight Spitter and Dread Brute (now tinted and scaled Shamblers).
- Keeper shooting animation, and a Keeper portrait (now the enlarged sprite).
- Grave tiers 4 and 5 (now tier 3 art), and `1×2` / `2×2` graves (now enlarged `1×1` art).
- Final ivy for the vertical Zone 1 walls ([order](docs/art-samples/zone1-vertical-ivy/nano_banana_brief.md)); the current one is an approved placeholder.
- 26 icons for skills, potions, spikes, lanterns, guns and spades (now names).
- Pickups on the ground, bile and the money symbols (now drawn by code or CSS; never listed before).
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

**Latest Verified Build (Entry 39):**
- `tsc --noEmit`: **0 errors**
- `vitest run`: **23 test files, 205/205 tests passing**
- `npm run qa:layout`: **855 views pass**; `npm run qa:sim`: **11 scenarios, 191 checks pass**
- `vite build` + PWA: **Clean build** (`dist/sw.js`, `dist/manifest.webmanifest`)

---

## Entry 40 — 2026-12-25 · Milestone 5 Step 3b: Blacksmith and Inventory (IN PROGRESS)

- The user accepted all proposals of step 3b: the 3 new rare spades, their bonuses and values, no upgrades for rare spades, and the shop prices of spikes and lanterns.
- Part 1, altar: opened for 40 Faith at the Sacrificial Altar; removed from the Chapel Altar. New scenario `sacrificial-altar`.
- Part 2, rules and data: leveled spikes and lanterns, 5 rare spades used instead of the own spade, one sale rule for every item, `core/inventory.ts`. A grave remembers its rare spade (`rareToolId`). New scenario `rare-spades`. The determinism digest did not change: the Zone 1 drop pool is the same 5 items in the same order.
- Part 3, Blacksmith: shared inventory grid and item dialog, Shop and Upgrade tabs, drag and drop with the mouse. `qa:layout` now also drives taps, drags and Esc (`layout/interact.ts`).
- Open: part 4 (Keeper Screen).

---

## Entry 39 — 2026-12-25 · Code Split S1–S3 and C1–C3 (DONE)

- Goal: move code out of `GameplayScene.ts` and `NightCombatManager.ts` with no change in behaviour. One commit per step.
- **New `qa:sim` scenarios first**, passing on the old code: night flow and Dawn, game over and New Run, spitter, loot, and `determinism` (a fixed-random digest of a crowded night; its header says how to record it again after an intended change).
- **Scene:** `GameplayScene.ts` 1841 → 1356 lines; new `runState`, `KeeperView`, `SkillController`, `hudSync`, `nightFlow`. **Combat:** `NightCombatManager.ts` 1837 → 346 lines; 8 modules in `systems/combat/`. Module list in `TECHNICAL_SPEC.md` 4.2.
- **Small deviations from the plan:** `NightFlow` gets three callbacks from the scene (two move to `BuildController` in S4); `ZombieHorde.move` gets a `spit` callback; the manager clears the shared effects layer.

### Verification
- All checks pass on the merged code (see Latest Verified Build). Both diffs were compared with the old code for order, resets, death, Dawn and New Run.
- The same scripted night rendered with old and new code: 5 pictures, no pixel off by more than 2 of 255.
- **Limits of the checks:** the digest notices a changed zombie update order, but not contact damage applied after bullets (tried on purpose). Order changes still need reading. Not played by hand or on a phone.

---

## Entry 38 — 2026-12-25 · Design: Altar, Blacksmith and Inventory (DONE, specs only)

- User's playtest wishes, clarified in 8 questions. Written into the specs, not built yet (step 3b).
- **Altar:** opened for 40 Faith at the Sacrificial Altar itself; removed from the Chapel Altar.
- **Blacksmith:** inventory grid on the right, Shop and Upgrade tabs on the left, item dialog, drag and drop with the mouse. Full width allowed; only the inventory grid scrolls. The Keeper Screen gets the same grid.
- **Items:** one own spade that is only upgraded, never sold or bought; one rare spade per spade level. Spikes and lanterns have levels: the shop sells the level of the open Zone, held ones are upgraded in the slot. Everything sells for 50% of its value except starting items and items in use.
- **Art:** 11 new Nano Banana orders plus the ivy order in `docs/art-samples/ORDERS.md`.

---

## Entry 37 — 2026-12-25 · Vines on Vertical Zone 1 Walls (DONE)

- User approved the vine sample. `public/assets/tiles/wall_hedge.png` is replaced by it; the previous sheet is in git (`1520739`). Only vertical wall pieces changed, no code.
- It is labelled a placeholder in `ART_DIRECTION_SPEC.md`, because it was assembled from existing pixels. Known flaws: the pattern repeats on every tile, and vines do not truly branch at junctions.
- Verified in the real game, headless: long vertical runs, a corner and wall ends in Zone 1 show vines that join without visible seams. All checks rerun, see Latest Verified Build.

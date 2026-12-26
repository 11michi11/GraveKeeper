# Development Log — GraveKeeper

> **Update rule:** Update this file after **every implementation iteration**, before starting the next one. Record what changed, what is done / in progress / not started, real verification results and next steps, and keep the **Current Snapshot** in sync. Log long or parallel work as in progress **before** starting it. Do not record commit status, git knows it. Keep the newest 3 entries here and move older ones to [docs/dev-log-archive.md](docs/dev-log-archive.md). See [AGENTS.md](AGENTS.md).

---

## Progress So Far

Summary of Entries 1–49 (2026-12-18 to 2026-12-26). Details are in the [archive](docs/dev-log-archive.md) and in the entries below.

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

### M5 — Stations, skills, Keeper Screen (all steps built)
- Shops for guns, spades, potions, defenses and skills. Iron Spikes and Lantern Posts work in combat (moved here from M6).
- 10 skills can be learned and upgraded (Lv 1–3). All 10 work; the 6 aimed ones freeze the night while the player picks the target. Circle skills fall from the sky, light up the night and leave their own marks on the ground.
- Keeper Screen (Equipment and Skills tabs): changes only by day, view-only at night. One gun is carried per night.
- Shops only sell and upgrade. Gun copies are allowed, each with its own level. Rare guns can drop again; a rare spade only while it is not owned.
- The Blacksmith has Shop and Upgrade tabs beside the inventory grid, with an item dialog and drag and drop for the mouse. The Keeper Screen uses the same grid.
- Spikes and lanterns are items with levels 1–5; the shop sells the level of the open Zone. The 5 rare spades are used instead of the own spade.
- The Sacrificial Altar is opened at the altar itself.
- Everything sells for half its value, except starting items and items in use. The Sell button sells at once; a gun or spade dragged to the shop asks first.
- The inventory grid may scroll (the only exception to the no-scrolling rule).
- Items show their Nano Banana icons in all slots, the Building Bar and the potion buttons. All four zombie types have their own walking sheet. Skills, money, loot and bile have icons too.

### M5.5 — Mobile screen and zoom
- On touch only HP and Mana are at the bottom centre. Structures, skills and potions are in the two bottom corners. Desktop keeps its bar.
- Phones see about 24×10 squares (before 18×8). The mouse wheel zooms on desktop, and the level is remembered.

### Bug fixes and process
- Shooting works by Day too (hold 0.18 s; silent in Build Mode).
- The Keeper and zombies never overlap, and melee damage needs touching hitboxes.
- `RESUME.txt` holds the opening prompt for the next session and is rewritten at the end of every step.
- The scene and the combat manager are split into modules under `scenes/gameplay/` and `systems/combat/` (no change for the player). S4 and S5 of the plan are still open.
- Cheaper work goes to a Worker Model; see `AGENTS.md`. Lessons are in [RETROSPECTIVE.md](RETROSPECTIVE.md).

---

## Current Snapshot (2026-12-26)

| Milestone | Status |
| :--- | :--- |
| **M1 — Scaffold, Data & Bridge** | Done |
| **M2 — Map, Camera & Input** | Done |
| **M2.5 — Hi-Bit Graphics** | Done in code; some Nano Banana art still pending |
| **M3 — Day Loop, Funerals & Zones** | Done |
| **M4 — Night Combat & Dawn Loop** | Done (full loop confirmed by playtest) |
| **M5 — Stations, Skills & Pause-to-Aim** | All steps built; step 4 playtested on desktop; its new effects and Entry 45 await a playtest |
| **M6 — Audio** | Planned (defenses moved to M5, lighting already done) |
| **M7 — Saves, PWA & Polish** | Planned (PWA install and fullscreen already done) |

---

## Open Items

**Next** (order approved by the user, one session each)
1. Milestone 6 (audio), after fixing what the playtest of Entries 44 to 49 finds (details in `RESUME.txt`). Any time later: S4 and S5 of the [code split](docs/REFACTORING_PLAN.md).

**Waiting for the user**
- Playtest Entry 49 on a real phone: the corner buttons with both thumbs on the sticks, the wider view and its frame rate, and whether HP bars and damage numbers of zombies are still readable. On desktop: the mouse wheel.
- Entry 46, all six new wall families: playtest the look of Zones 1–5, walking around open wall ends, and the frame rate on a phone.
- Playtest Entry 48: the marks of the four circle skills, and the stone ring while aiming. Is the ring too thick?
- Playtest Entry 47: the new graves and the Keeper Screen. Does the strip above an open grave feel wrong? (The whole area of a grave is solid, but the pit is drawn only from about 40 px below its top; before it was about 20 px.)
- Playtest Entry 45 (large zombies, icons, phone layout), the new skill effects (Entry 44) with a mouse, and the aimed skills on a real phone.
- Where exactly do collisions at wall ends feel wrong? (Idea 6 in `IDEAS_TO_EXPLORE.md` — walls are now solid only where they are drawn, see Entry 46: does it feel right now?)
- Generate the remaining Nano Banana images in [docs/art-samples/ORDERS.md](docs/art-samples/ORDERS.md).

**Art (Nano Banana, sample and approve first; prompts in [ORDERS.md](docs/art-samples/ORDERS.md))**
- **Option A (`128×160`) Single-Tile Wall Redesign & Integrated Pillars:** Orders 16–21 (all 6 wall families and their pillars) are approved and in the game. Order 12 (`zone1-vertical-ivy`) is **Canceled** (replaced by Order 17 `wall_hedge`). No `2×2` walls exist or will be generated.
- Keeper shooting animation (Order 9).
- Skill effects: the ground marks and the rune ring (Order 14) are in the game. Falling objects and impacts are still drawn by code: Order 13, then Order 15 for the four older ones, which still have their first simple shapes.

**Testing and known gaps**
- Not confirmed on a real phone: the third-finger skill tap, the camera cutout fix, ground repaint, and Entries 43 to 49. The user playtested steps 3b, Entry 34 and Entry 42 with no problems.
- The graphics load of the skill effects on a phone was not measured (Lead Tempest is the heaviest).
- A crowded night and long sessions (heat) were not measured with the performance recorder.
- Never decided: moving the lighting to the GPU (Entry 25).
- Accepted by the user: the mist of a locked zone covers the heads of figures right below its wall.
- Accepted: about the top 35 px of a Dread Brute (calculated) cannot be hit when it stands right below a wall; chest shots hit. Courtyard lantern posts can be walked through.

- On touch, the arrow to the last zombie can be hidden behind a corner button when it points to a bottom corner.
- On screens wider than about 4,600 px (for example 5120×1440), the farthest zoom shows the area beside the map.

**Before release**
- Remove the temporary DEV QA panel / Debug drawer (zone unlocks, lighting moods, `+ Riches`, `+ Rare items`, performance recorder).
- Balance in Milestone 7 (for example, gold runs out after 100 graves).

---

**Latest Verified Build (Entry 49):**
- `tsc --noEmit`: **0 errors**
- `vitest run`: **31 test files, 279/279 tests passing**
- `npm run qa:layout`: **1792 views, 210 action checks pass**; `npm run qa:sim`: **26 scenarios, 536 checks pass**
- `vite build` + PWA: **Clean build** (`dist/sw.js`, `dist/manifest.webmanifest`)

---

## Entry 49 — 2026-12-26 · Mobile Screen and Camera Zoom (DONE, awaiting playtest)

- **Decided with the user:** phone zoom 0.54 (option B), potions above the corner skills, Cancel and Cast above skills 3 and 4, Cancel for placing above the Lantern Post, wheel zoom 0.75 to 1.5 and remembered. Hiding walls outside the view is only an idea for now (idea 9).
- **Touch HUD:** `TouchBottomBar.tsx` holds both corners and the bars; `HudSlots.tsx` has the buttons shared with the desktop bar. Structures and their Cancel now react to the touch itself. Empty skill slots are hidden and leave their space to the stick. The gaps inside a row of buttons catch near misses.
- **Zoom:** `core/cameraZoom.ts`. The automatic zoom is now smooth (`shorter side / 656`, at most 1) instead of three steps, so every phone sees about 10 squares from top to bottom. The wheel multiplies it. `Ctrl` + wheel stays with the browser; before, the game blocked it over the field.
- **Bug fixed:** the drawn thumb sticks ignored the zoom. On phones they were drawn too small and up to about 90 px away from the thumb, towards the middle of the screen. The arrow to the last zombie now also keeps its size and its distance to the edge.
- **New checks:** scenario `zoom`, `tests/cameraZoom.test.ts`, corner groups and corner touches in `qa:layout`. The determinism value did not change.
- **Verified:** `npm test` 279/279, build, `qa:layout` (1792 views, 210 action checks), `qa:sim` (26 scenarios, 536 checks). Looked at: day, night and aiming on phone sizes, one with a cutout, and desktop up to 3440×1277 at the farthest zoom.
- **Limits:** not tried on a real phone, a real mouse wheel or a trackpad. The frame rate on a phone at the new zoom was not measured.

### Next Steps
- Playtest, then Milestone 6 (`RESUME.txt`).

---

## Entry 48 — 2026-12-26 · Skill Ground Marks and Rune Ring, Order 14 (DONE, awaiting playtest)

- **Ground marks:** *Hallowed Chains*, *Lantern Flare*, *Lead Tempest* and *Divine Judgment* use the six approved pictures (`public/assets/fx/`) instead of code-drawn cracks and stains. The marks lie on the floor, behind walls and figures, and fade at the end as before. The drawing code they replace is gone.
- **Lead Tempest:** every bullet leaves one of the 18 holes of its picture where it lands.
- **Divine Judgment:** the crater lies under the cross. A light gold tint keeps the rays gold; their thin edges turn pink when the magenta is cut out.
- **Rune ring:** the border of a circle while aiming, at 60% opacity. Its outer edge is exactly the hit radius. Lines are still drawn by code.
- **Clean-up:** the 5 old `1×1` grave pictures (`tile_plot_empty.png`, `tile_grave_t1`–`t3.png`, `tile_grave_consecrated.png`), no longer loaded since Entry 47, are deleted.
- **Measurements** of the pictures are in `core/skillMarks.ts`; `tests/skillMarks.test.ts` compares them with the files. The scenarios `aimed-looks` and `targeting-touch` check the pictures, one hole per bullet, and the size of the ring.
- **Verified:** `npm test` 274/274, build, `qa:layout` (1774 views, 200 action checks), `qa:sim` (25 scenarios, 479 checks). All four marks and the ring looked at by night.
- **Limits:** not seen on a real phone. Lead Tempest now shows up to 210 small hole images at once; its cost was not measured. Falling objects, impacts and flames are still drawn by code (Order 13).

### Next Steps
- Antigravity: Order 13, then 15 (`ART_RESUME.txt`). Here: the mobile screen and zoom (`RESUME.txt`).

---

## Entry 47 — 2026-12-26 · Graves, Keeper Portrait, App Icon, Orders 7, 8, 10 and 11 (DONE, awaiting playtest)

- **Standard graves (Order 7):** the `1×2` graves use their own 7 pictures (`tile_grave_1x2_*.png`): empty, tiers 1 to 5 and consecrated. Tiers 4 and 5 have their own look for the first time.
- **Large graves (Order 8):** the same for `2×2` graves (`tile_grave_2x2_*.png`). The enlarged placeholder art and its special rules are gone; both sizes use one rule.
- **App icon (Order 11):** the three `pwa-icon-*.png` files show the headstone with spade and lantern instead of the Chapel medallion.
- **Keeper portrait (Order 10):** `keeper_portrait.png` replaces the enlarged walking sprite on the Keeper Screen. Its address now follows the base path of the site like all other pictures.
- **New scenario `graves`:** the picture of every tier and size, size and place on the map, a new run. It fails when a grave picture is missing.
- **Verified:** `npm test` 271/271, build, `qa:layout` (1774 views), `qa:sim` (25 scenarios, 452 checks). Looked at: graves of both sizes beside the walls of Zones 1 and 5, tier 5 also at night, the Keeper Screen on two phone sizes and desktop (`docs/art-samples/work/in-game/`).
- **Limits:** not seen on a real phone; the round Android crop of the app icon nicks the spade tip and the stone (approved). The solid area of graves did not change, see Open Items.

### Next Steps
- Antigravity: Order 13 (`ART_RESUME.txt`). Here: the mobile screen and zoom (`RESUME.txt`).

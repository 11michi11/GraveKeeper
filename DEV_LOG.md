# Development Log — GraveKeeper

> **Update rule:** Update this file after **every implementation iteration**, before starting the next one. Record what changed, what is done / in progress / not started, real verification results and next steps, and keep the **Current Snapshot** in sync. Log long or parallel work as in progress **before** starting it. Do not record commit status, git knows it. Keep the newest 3 entries here and move older ones to [docs/dev-log-archive.md](docs/dev-log-archive.md). See [AGENTS.md](AGENTS.md).

---

## Progress So Far

Summary of Entries 1–48 (2026-12-18 to 2026-12-26). Details are in the [archive](docs/dev-log-archive.md) and in the entries below.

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
1. Mobile screen and zoom: only HP and Mana at the bottom centre, structures and skills in the bottom corners, a wider view on phones, mouse wheel zoom on desktop (details in `RESUME.txt`). Also fix what the playtest of Entries 44 and 45 finds. Then Milestone 6 (audio). Any time later: S4 and S5 of the [code split](docs/REFACTORING_PLAN.md).

**Waiting for the user**
- Entry 46, all six new wall families: playtest the look of Zones 1–5, walking around open wall ends, and the frame rate on a phone.
- Playtest Entry 48: the marks of the four circle skills, and the stone ring while aiming. Is the ring too thick?
- Playtest Entry 47: the new graves and the Keeper Screen. Does the strip above an open grave feel wrong? (The whole area of a grave is solid, but the pit is drawn only from about 40 px below its top; before it was about 20 px.)
- Decide: delete the 5 older `1×1` grave pictures (`tile_plot_empty.png`, `tile_grave_t1`–`t3.png`, `tile_grave_consecrated.png`)? The game no longer loads them.
- Playtest Entry 45 (large zombies, icons, phone layout), the new skill effects (Entry 44) with a mouse, and the aimed skills on a real phone.
- Decide: the mist of a locked zone covers the heads of figures right below its wall. The tall Brute loses its whole head there. Leave it, or keep the mist off that strip?
- Where exactly do collisions at wall ends feel wrong? (Idea 6 in `IDEAS_TO_EXPLORE.md` — walls are now solid only where they are drawn, see Entry 46: does it feel right now?)
- Generate the remaining Nano Banana images in [docs/art-samples/ORDERS.md](docs/art-samples/ORDERS.md).

**Art (Nano Banana, sample and approve first; prompts in [ORDERS.md](docs/art-samples/ORDERS.md))**
- **Option A (`128×160`) Single-Tile Wall Redesign & Integrated Pillars:** Orders 16–21 (all 6 wall families and their pillars) are approved and in the game. Order 12 (`zone1-vertical-ivy`) is **Canceled** (replaced by Order 17 `wall_hedge`). No `2×2` walls exist or will be generated.
- Keeper shooting animation (Order 9).
- Skill effects: the ground marks and the rune ring (Order 14) are in the game. Falling objects and impacts are still drawn by code: Order 13, then Order 15 for the four older ones, which still have their first simple shapes.

**Testing and known gaps**
- Not confirmed on a real phone: the third-finger skill tap, the camera cutout fix, ground repaint, and Entries 43 to 45. The user playtested steps 3b, Entry 34 and Entry 42 with no problems.
- The graphics load of the skill effects on a phone was not measured (Lead Tempest is the heaviest).
- A crowded night and long sessions (heat) were not measured with the performance recorder.
- Never decided: moving the lighting to the GPU (Entry 25).
- Accepted: about the top 35 px of a Dread Brute (calculated) cannot be hit when it stands right below a wall; chest shots hit. Courtyard lantern posts can be walked through.

**Before release**
- Remove the temporary DEV QA panel / Debug drawer (zone unlocks, lighting moods, `+ Riches`, `+ Rare items`, performance recorder).
- Balance in Milestone 7 (for example, gold runs out after 100 graves).

---

**Latest Verified Build (Entry 48):**
- `tsc --noEmit`: **0 errors**
- `vitest run`: **30 test files, 274/274 tests passing**
- `npm run qa:layout`: **1774 views, 200 action checks pass**; `npm run qa:sim`: **25 scenarios, 479 checks pass**
- `vite build` + PWA: **Clean build** (`dist/sw.js`, `dist/manifest.webmanifest`)

---

## Entry 48 — 2026-12-26 · Skill Ground Marks and Rune Ring, Order 14 (DONE, awaiting playtest)

- **Ground marks:** *Hallowed Chains*, *Lantern Flare*, *Lead Tempest* and *Divine Judgment* use the six approved pictures (`public/assets/fx/`) instead of code-drawn cracks and stains. The marks lie on the floor, behind walls and figures, and fade at the end as before. The drawing code they replace is gone.
- **Lead Tempest:** every bullet leaves one of the 18 holes of its picture where it lands.
- **Divine Judgment:** the crater lies under the cross. A light gold tint keeps the rays gold; their thin edges turn pink when the magenta is cut out.
- **Rune ring:** the border of a circle while aiming, at 60% opacity. Its outer edge is exactly the hit radius. Lines are still drawn by code.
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

---

## Entry 46 — 2026-12-26 · Option A Wall Redesign & Visual-Matched Wall Collision (Orders 16–21 in the game, DONE, awaiting playtest)

Root-cause comparison between live walls (`wall_*.png` `128×128`, `gate_pillars.png`) and the approved master concept (`docs/art-references/ref_option_b_unified_walls.jpg`) found four compounding causes: (1) vertical walls (`50 px`) are nearly `2×` wider relative to wall height (`107 px`) than the concept (`~32 px` / `133 px`) and `1.6×` wider than their own horizontal coping (`31 px`), swelling corners; (2) horizontal walls were vertically squashed into `1×1` (`128×128`) tiles, compressing gothic arches and brick courses; (3) `gate_pillars.png` uses chunkier `58/71 px` dimensions with `1.5–2×` larger stone/brick courses and a recessed shaft seam; and (4) 47-tile auto-tiling stripped open-end pilasters, arches on Crypt/Catacomb corners & junctions, long-run rhythm variety, and base contact shading.

### What Changed (Phase 1 — Specs & Art Queue Only)
- **Specs updated** (`ART_DIRECTION_SPEC.md`, `GAME_DESIGN_SPEC.md`, `DATA_AND_BALANCE_SPEC.md`, `TECHNICAL_SPEC.md`):
  - Removed all `2×2` / `2×2+` solid wall bastion/roof/parapet requirements (preserving `2×2` graves and `2×2` stations; zero `2×2` walls exist on the map or will be generated).
  - Locked **Option A (`128×160 px`/frame, `32` hi-res px north overhang)** single-tile wall architecture: `~138 px` height, `30–32 px` coping (`~22–23%`), slim `36 px` vertical width (`~1:1` corner match), integrated open-end pilasters, arches on Crypt/Catacomb corners & junctions, `H_A/H_B` & `V_A/V_B` rhythm variants, tight `3–4 px` painted base contact shading, and slim `46–48 px` horizontal / `46–50 px` vertical `gate_pillars.png` frames (`896×160 px`).
  - Locked **Visual-Matched Sub-Tile Wall Collision** (`collision.ts` `getWallMovementRects` / `getWallProjectileRects`, keeping `flowField.ts` tile-based): vertical spine `x = 23..41`, horizontal base `y = 16..62`, trimmed open horizontal end-pilasters, vertical gate pillars `x = 20..44`, projectile facade `y = -14..62`.
- **Art queue (`docs/art-samples/ORDERS.md`, `docs/art-samples/ART_RESUME.txt`):**
  - Marked **Order 12** (`zone1-vertical-ivy`) **Canceled** (replaced by Order 17 `wall_hedge`).
  - Added **Order 16** (Option A Wall Pilot: `stone_wall` + horizontal & vertical pillars, `2048×2048` `1:1` magenta kit) and queued gated **Orders 17–21** for the remaining 5 wall families.
  - Rewrote `ART_RESUME.txt` for fresh-session **Phase 2A** (Order 16 single-shot generation & QA).
- Moved Entry 43 verbatim to `docs/dev-log-archive.md`.

### What Changed (Phase 2B — Pilot in the Game)
- **Art:** Order 16 imported with a new, reusable wall kit importer (`scripts/art/wallKit.mjs`, recipe in the order): `wall_stone_wall.png` (18 frames of `128×160`) and pillar frames 0, 5, 6. The three approved slicing fixes are in it. Doors reach the slimmer pillars.
- **Drawing:** the Courtyard walls are sorted by row, so the Keeper disappears behind them and stands in front of them. The mist crests know both frame heights.
- **Collision (all wall families):** bodies and shots fit the drawn wall instead of its whole square.
- **Found while building, not in the plan:** a body beside a thin wall can have its centre inside the wall's square. Without a rule for that, zombies walked into the wall on the wrong side. Bile and lines of sight test the floor, not the tall front face, or the Keeper would be safe right behind a wall.

### Verification
- `npm test` 258/258, `npm run build`, both type checks, `qa:layout` (1774 views) and `qa:sim` (24 scenarios, 434 checks) pass. Orders 1 and 4 imported again: 0 changed.
- New: scenario `walls` (drawing, contact, zombies walk around thin walls), `tests/wallKit.test.ts`, and a flood test that no gap leads into a locked Zone (it fails when a gap is made on purpose).
- Determinism recorded again: with whole-square walls put back, the old recording still matched, so only the new wall shapes changed it. In `targeting`, shots are now counted while they fly, because the wall below the alley stops them sooner.
- Pictures of all Courtyard corners, gates, the archway and both sides of the walls looked at.
- **Limits:** no real phone, no frame rate measured. Slim Courtyard walls meet the older, wider zone walls with a visible step until Orders 17–21. A locked gate still blocks its whole square, also the side gates, whose bars are thin.

### Wall Kit Joins Fixed, Orders 16–18 in the Game (Phase 2C)
The user approved the fixed previews of 16 and 18, and Attempt 1 of Order 17.
- **Side junctions and crossing (`NES`, `NSW`, `NESW`):** joined from `teeNorth` (turn to the wall above) and `teeSouth` (arms, wall front, wall below) inside the flat coping stone, along the line where both differ least. A side without an arm gets the straight edge of a slab of the vertical run. No new pieces in the blueprint needed.
- **Joint finder:** leaves and their outlines are left out, and a joint must be dark across the bare stone.
- **Edges:** a leaf above the coping no longer moves a piece, and is drawn instead of cut. All arms stand on the same row as the straight wall, corners on the line of the vertical run. `yard.png` now also shows a four-way crossing.
- **In the game:** `wall_stone_wall` imported again, `wall_hedge` (Zone 1), `wall_garden_wall` and pillar frame 1 (Zone 2) are new. Both families are sorted by row, hide who stands behind them, and their open ends stop bodies at the end pillar.
- **Verified:** `npm test` 263/263, build, `qa:layout` and `qa:sim` (24 scenarios, 436 checks). The new kit tests fail with the old importer. Pictures of junctions, gates and pillars in Zones 1 and 2 looked at.
- **Determinism recorded again** (one zombie, samples 5 to 7). Cause proven: with only the open ends of the two new families put back, the old recording matched.
- **Limits:** no real phone, and the frame rate with more single wall images was not measured. The slab right above a side junction is short (about 15 px). Order 17 has a few cut leaves (accepted).

### Walls of Zones 3, 4 and 5 (Phase 2D)
- **In the game:** `wall_crypt_wall`, `wall_ossuary_wall` + `wall_ossuary_wall_plain`, `wall_catacomb_wall` and pillar frames 2 to 4 (Orders 19, 20, 21). All live walls now use one format; the rules for the older, wider pillars are removed. Only the archived iron barriers, not on the map, keep the old sheets.
- **Order 20, corners:** the arch of `SE`/`SW` was cut in half at the edge of the square. New recipe option `cornerFronts: "tee"`: these two frames take the wall front of the T-piece of the same picture.
- **Order 21, coping:** a 1 px step at pieces with a wall above, because the run is drawn 2 px lower. The importer now fits both to the same lines. The sheets of the other orders stay byte-identical.
- **Mist edge from Phase 2C explained:** only in test pictures. The mist follows the view of the camera, which is not updated by test steps without drawing. The scenario now updates it, and the edge is gone.
- **Verified:** `npm test` 271/271, build, `qa:layout`, `qa:sim` (24 scenarios, 443 checks). Determinism unchanged. Junctions and gates of Zones 3 to 5 looked at (`docs/art-samples/work/in-game/`).
- **Drawing cost** (headless desktop, processor time per frame): 3.2 ms with all 1,101 wall squares, 2.2 ms with only the 28 in view, 2.0 ms without walls. Not measured on a phone; if it is slow there, hide the walls outside the view.
- **Limits:** thick piers in Zone 5 end beside slim ones at some junctions, and its vertical walls repeat one drawing (both approved with the picture).

### Next Steps
- Playtest, then the mobile screen and zoom (`RESUME.txt`). Antigravity goes on with the remaining orders (`ART_RESUME.txt`).

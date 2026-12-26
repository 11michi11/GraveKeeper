# Development Log — GraveKeeper

> **Update rule:** Update this file after **every implementation iteration**, before starting the next one. Record what changed, what is done / in progress / not started, real verification results and next steps, and keep the **Current Snapshot** in sync. Log long or parallel work as in progress **before** starting it. Do not record commit status, git knows it. Keep the newest 3 entries here and move older ones to [docs/dev-log-archive.md](docs/dev-log-archive.md). See [AGENTS.md](AGENTS.md).

---

## Progress So Far

Summary of Entries 1–45 (2026-12-18 to 2026-12-26). Details are in the [archive](docs/dev-log-archive.md) and in the entries below.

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
- 10 skills can be learned and upgraded (Lv 1–3). All 10 work; the 6 aimed ones freeze the night while the player picks the target. Circle skills fall from the sky and light up the night.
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
- Playtest Entry 45 (large zombies, icons, phone layout), the new skill effects (Entry 44) with a mouse, and the aimed skills on a real phone.
- Decide: the mist of a locked zone covers the heads of figures right below its wall. The tall Brute loses its whole head there. Leave it, or keep the mist off that strip?
- Where exactly do collisions at wall ends feel wrong? (Idea 6 in `IDEAS_TO_EXPLORE.md`)
- Generate the remaining Nano Banana images in [docs/art-samples/ORDERS.md](docs/art-samples/ORDERS.md).

**Art (Nano Banana, sample and approve first; prompts in [ORDERS.md](docs/art-samples/ORDERS.md))**
- Keeper shooting animation, and a Keeper portrait (now the enlarged sprite).
- Grave tiers 4 and 5 (now tier 3 art), and `1×2` / `2×2` graves (now enlarged `1×1` art).
- Final ivy for the vertical Zone 1 walls ([order](docs/art-samples/zone1-vertical-ivy/nano_banana_brief.md)); the current one is an approved placeholder.
- Skill effects (now drawn by code): Orders 13 and 14 for the 6 aimed skills, then Order 15 for the four older ones, which still have their first simple shapes.
- App icon (now a placeholder made from the Chapel medallion).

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

**Latest Verified Build (Entry 45):**
- `tsc --noEmit`: **0 errors**
- `vitest run`: **28 test files, 248/248 tests passing**
- `npm run qa:layout`: **1774 views, 200 action checks pass**; `npm run qa:sim`: **23 scenarios, 425 checks pass**
- `vite build` + PWA: **Clean build** (`dist/sw.js`, `dist/manifest.webmanifest`)

---

## Entry 45 — 2026-12-26 · Orders 2, 3, 5, 6 and Phone Layout (DONE, awaiting playtest)

- **Phone layout** (user's screenshots): the camera cutout was counted twice, so the HUD started about 34 px too far right. Dialogs now keep the same distance on both sides: centred, and clear of rounded corners. Messages use the free space in the top row, or the row below if it is too narrow (usually by day, because of Begin Night).
- **Blight Spitter and Dread Brute:** own sheets at scale 0.60 and 0.80, walking right is walking left mirrored (new recipe field `mirrorRows`). Bullet targets, shadows and HP bars follow the drawn size. Floor radius 16 to 20 px and 22 to 26 px, as approved.
- **Bile:** the charging glow is at the mouth; the bile is drawn leaving the mouth and glides onto its unchanged path within 0.3 s.
- **Icons:** skills (night slots, Weapons Master, Chapel Altar, Keeper Screen), Gold/Faith/Relics in the resource bar, loot on the ground, bile. The Keeper Screen shows skills as 2 rows of 5 with the icon beside the name.
- **Checks:** `qa:layout` has a phone with a cutout, checks the message, the left gap and centred dialogs, runs in 15 s instead of 38 s, and can run single states (`-- hud keeper`).
- Done by the main agent without workers: it had already read all files involved.

### Verification
- All checks pass (see Latest Verified Build). Orders 1 and 4 imported again: unchanged. New sim checks: both sheets in 4 directions, a Brute walks through 8 openings of one square, a level shot hits it right below a wall, bile starts at the mouth, loot pictures.
- **Determinism recorded again.** Cause proven: with only the old body sizes put back, the old recording matched exactly.
- Pictures of all changes looked at, on desktop and phone sizes.
- **Limits:** nothing tested on a real phone. Rounded corners cannot be simulated.

---

## Entry 44 — 2026-12-25 · Skill Effects: Falling Objects, Light, Layers (DONE, awaiting playtest)

Playtest of Entry 43: the skills work, but the code-drawn effects look raw and boxy. The user approved: Nano Banana art moved by code; circle skills fall from the sky and hit when they land; fixed but random-looking sequences; damage comes from standing in the circle, not from touching a projectile; light and layers; a thin preview; new looks for the four older skills too.

- **Rules:** Chains and Flare work 0.25 s after the cast, when their objects land. The pillar of Divine Judgment strikes after 0.6 s of falling spears, then the ground burns for 4 s. Lead Tempest keeps its 10 hits over 3 s.
- **Falling objects:** `core/fallPattern.ts` makes one fixed sequence per count: even over the circle, never two in a row next to each other. It is computed once, when the game loads.
- **Looks:** `skills/SkillFx.ts` (time, movement, layers, light) and `skills/fxShapes.ts` (one drawing function per future sprite, PLACEHOLDER). Rules never depend on them.
- **Light:** skills light up the night and fade out (`skill` lights in the lighting renderer).
- **Preview:** a thin worn line with small ticks instead of blocks; a cross marks where a wall stops the shot.
- **Art orders:** 13 (falling objects), 14 (ground marks), 15 (four older skills). Every order now has an import recipe; Orders 2 and 8 had cell sizes that did not match their padded picture, which is corrected.

### Verification
- All checks pass (see Latest Verified Build). New: scenario `aimed-looks` and unit tests for the sequence. The determinism digest did not change.
- Diff read, pictures of all effects at several moments looked at. After that the rain became denser (128 to 210 bullets), the impacts and the foot of the pillar were redrawn, and falling objects moved above the mist of locked zones.
- Processor time per frame on a desktop with 40 zombies, before the denser rain: 0.41 ms without skills, 0.77 ms with Tempest and Judgment.
- **Limits:** nothing tested on a real phone. Stone splinters of Gravebreaker at a wall, and objects falling over mist, were not seen in a picture. The recipes were tested with stand-in pictures only.

---

## Entry 43 — 2026-12-25 · Milestone 5 Step 4: Pause-to-Aim and the 6 Aimed Skills (DONE, playtested on desktop)

- The user approved: Lead Tempest bullets come from the casting spot and walls block them; its pushes are small; on phones a tap places the target and a drag moves it like a touchpad; skill effects are drawn by code as placeholders. Rules are in the specs (UI section 5, Data section 5).
- **Shared rules:** `core/aimedSkills.ts` (range, circle and line hits, wall cut-off, damage per tick). Preview and combat both use it, so the preview shows the exact hit area. `radiusPx` of the two line skills is now half their width (Bolt 64 px wide, Gravebreaker 40 px).
- **Combat:** `lineSkills.ts` and `areaSkills.ts`; hold, slow, stun, short stop and weakening are new fields on `ActiveZombie`.
- **Targeting:** `TargetingController.ts`, a targeting mode in `InputManager`, Cast and Cancel buttons for touch, a hint line on desktop. Mana and cooldown are spent only on confirm. The temporary "next test version" message is gone.
- **Freeze:** every pause, dialog and targeting stops sprite animations, tweens, mist, lantern flicker and lighting changes (`GameplayScene.setFrozen`, `visualTimeMs`).
- Weakened zombie damage is rounded to whole numbers. Stunned zombies can still be pushed by new hits; only chained ones cannot.

### Verification
- All checks pass (see Latest Verified Build). New: a scenario per aimed skill, `targeting` and `targeting-touch`, and the HUD state `hud-targeting`. The determinism digest did not change.
- Diffs read; pictures of all effects, the previews and the buttons on 5 screen sizes looked at.
- After the review: a touch target now also starts inside the visible screen. This has no own scenario.
- **Limits:** nothing was tested on a real phone. Effects look dim in dark places. Gravebreaker aimed at a wall right in front of the Keeper shows only a tiny box, which is correct but may look like a bug.

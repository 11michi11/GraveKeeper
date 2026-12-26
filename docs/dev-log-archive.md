# Development Log Archive — GraveKeeper
Older entries moved verbatim from [DEV_LOG.md](../DEV_LOG.md), newest first. The newest three entries and a summary are there.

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

---

## Entry 42 — 2026-12-25 · Playtest Feedback: Messages, Ward, Item Names, Drag to Equip (DONE, playtested)

- **Messages:** one at a time for 1.5 s, the others wait in a queue (`GameBridge.pushToast`, `App`). Repeats are skipped, waiting Relic messages are added up (`pushRelicToast`), texts have at most 45 characters. No message for a placed defense or a consecrated grave. A new run clears the queue. The short reasons inside the Blacksmith and Keeper Screen also last 1.5 s.
- **Sanctuary Ward:** 10 / 12.5 / 15 s, shield still 35 / 44 / 53. The 10 s cooldown starts when the shield is gone; until then the skill bar shows the full 10 s. The speed bonus stays for the full time, also after the shield broke.
- **Item boxes:** short name at the top (`shortName` in `weapons.ts`), taller boxes, same icons. Item dialogs keep the full name and description.
- **Blacksmith:** the upgrade slot stands in the exact middle of the tab, text above, button below. The Sell button sells at once; only a gun or spade dragged to the shop asks.
- **Keeper Screen:** mouse drag and drop equips and swaps guns and spades (`DragGhost`, `useNotice` are now shared with the Blacksmith). No skill is selected when the Skills tab opens.
- 5 new ideas in `IDEAS_TO_EXPLORE.md` (4–8). The collision idea is written from the code (every wall square blocks its full 64 px); the exact spot the user saw is not known.

### Verification
- All checks pass (see Latest Verified Build). New: the queue is timed on the real screen, the slot's position is measured, Keeper drags are played, and `qa:sim` fails on any message over 45 characters it meets.
- The determinism digest was recorded again: the first 5 samples are identical, the first difference is at second 12, after the old ward would have ended (cast at second 5).
- `qa:layout` has fewer views than before because the question after a tap on Sell no longer exists.
- **Limits:** nothing was tested on a real phone or with a real mouse.

---

## Entry 41 — 2026-12-25 · Item Icons and Ghoul Sheet (DONE, awaiting playtest)

- Orders 1 and 4 cut from the approved pictures, following their integration notes. Only cutting, scaling, background removal and the requested clean-up; nothing redrawn.
- **Icons:** 16 files in `public/assets/ui/`, shown by the new `ItemIcon` in the inventory grid, shop goods, upgrade slot, Keeper Screen, item dialog, Building Bar, potion buttons and while dragging. Names moved to the item dialog, tooltip and screen-reader label. Slots are lighter in the middle so dark iron stands out; rare items have a violet background instead of a violet name.
- **Ghoul:** own sheet without tint, at the Shambler's scale (0.48). It stands 52 px high, which matches its unchanged hitbox. Columns 2 and 4 of the right-facing row are swapped, as noted in the order.
- **Checks:** `qa:layout` reports pictures that do not load (tried by hiding one icon: reported), a unit test compares the icon files with the items, and the new scenario `zombie-sheets` checks the Ghoul's sheet in all 4 directions.

### Follow-up: Art import script (DONE)
- `npm run art:import -- <order>` cuts approved pictures by a recipe in `ORDERS.md`; `--try <picture>` shows a candidate as the game will use it, before approval ([how to use](scripts/art/README.md)). Recipes exist for Orders 1, 2, 4, 5, 6 and 9; the others get theirs when their files are wired. New developer package `sharp`, not part of the game.
- Both art skills use it. The prompt for an integration is now one line: `Integrate approved order 5.`
- Orders 1 and 4 were imported again. Icons: at most 7 pixels per icon differ, by 1 of 255. Ghoul: moved by 0.1 px, because it is now centred exactly. Broken candidates (shifted grid, empty cell) are refused.

### Verification
- All checks pass (see Latest Verified Build); the determinism digest did not change. Icons and Ghoul compared side by side with their references; no key colour is left at the edges, no half-transparent pixels, all 16 Ghoul frames stand on the same line.
- The user accepted the Ghoul's walk from the moving preview.
- **Limits:** nothing was tested on a real phone.

---

## Entry 40 — 2026-12-25 · Milestone 5 Step 3b: Blacksmith and Inventory (DONE, playtested)

- The user accepted all proposals of step 3b: the 3 new rare spades, their bonuses and values, no upgrades for rare spades, and the shop prices of spikes and lanterns.
- **Altar:** opened for 40 Faith at the Sacrificial Altar; removed from the Chapel Altar. New scenario `sacrificial-altar`.
- **Rules and data:** leveled spikes and lanterns, 5 rare spades used instead of the own spade, one sale rule for every item, `core/inventory.ts`. A grave remembers its rare spade (`rareToolId`). New scenario `rare-spades`.
- **Blacksmith:** shared inventory grid and item dialog, Shop and Upgrade tabs, drag and drop with the mouse. Reasons for a refused drop appear inside the dialog, because toasts lie under it.
- **Keeper Screen:** Equipment tab with the same grid. Equip the own spade again instead of "Put away". Supplies can be looked at but have no button.
- `qa:layout` now also drives taps, drags, Esc and equipping (`layout/interact.ts`).

### Verification
- All checks pass (see Latest Verified Build). Pictures of the new screens looked at on phone and desktop sizes. Rules broken on purpose were reported by the new checks.
- The determinism digest did not change and was not recorded again: the Zone 1 drop pool is the same 5 items in the same order.
- **Limits:** drag and drop was only tested with simulated mouse events, and nothing on a real phone.
- `zoneMist` (time limit) and `mapLayout` tests failed once each while all checks and browsers ran at the same time; both pass otherwise. Run the unit tests before the browser checks, not beside them.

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

## Entry 34 — 2026-12-25 · Bug Fixes: Daytime Shooting, Solid Bodies, Zone 1 Vertical Vines (1 and 2 DONE, awaiting playtest; 3 DONE in Entry 37)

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

---

## Entry 33 — 2026-12-25 · Orchestrator & Worker Model Rule (DONE)

- User decision: work that a cheaper model can do goes to a cheaper model. `AGENTS.md` no longer names Gemini models or `delegate_task`; it defines an **Orchestrator Model** (better, more expensive) and a **Worker Model** (cheaper, still capable; Sonnet in Claude Code) and gives standing permission to start workers.
- Corrected outdated "not committed" notes in Entries 29–32. Documentation only, no code changed.

---

## Entry 32 — 2026-12-22 · Session Close (handover)

The session ends here; the next one starts fresh.

### State
- **Milestone 5:** steps 1 (shops) and 2 (instant skills) are done and were playtested by the user; step 3 (Keeper Screen) is done and **not yet playtested**; step 4 (pause-to-aim and the 6 aimed skills) is **not started**.
- **Git:** Milestone 5 steps 1–3 (Entries 29–31) committed and pushed straight to `main` on 2026-12-22 at the user's request (rechecked: `tsc` 0 errors, `vitest` 22 files / 188 tests passing).
- **Specs** match the code as of Entry 31 (rechecked in this entry: top-bar Keeper button, rare drop rule, M4 notes).
- **Temporary QA still in the game:** DEV QA panel / Debug drawer (zone unlocks, lighting moods, `+ Riches`, `+ Rare items`, performance recorder). Remove before release.
- **Placeholders:** names instead of the 14 icons; enlarged in-game Keeper instead of a portrait; zombie tints. All wait for Nano Banana (Dec 25 batch) and the user's approval.
- **Known gaps:** nothing tested on a real phone since Entry 26 (the third-finger skill tap in particular); balance waits for Milestone 7.

### Next Steps
1. User playtests step 3 (Keeper Screen, copies, selling).
2. ~~Commit and push steps 1–3~~ (done in `d72fcda`).
3. Step 4: pause-to-aim state machine, 6 aimed skills (data and level rules already in `src/data/skills.ts` and `src/game/core/skills.ts`), then remove the "Aimed skills start working…" message in `GameplayScene.useSkillSlot`.

See `RETROSPECTIVE.md` for lessons from this session.

---

## Entry 31 — 2026-12-21 · Milestone 5 Step 3: Keeper Screen (DONE, awaiting playtest)

The user playtested steps 1 and 2 and found that gear and skills are hard to manage without a player screen. It becomes step 3; aimed skills become step 4.

### User Decisions
- One dialog with two tabs, **Equipment** and **Skills**. Changes only by day; at night it pauses the game and is view-only.
- One gun is carried per night, chosen on the Equipment tab. **Shops only sell and upgrade**: their equip buttons and slot pickers go away.
- **Copies of guns are allowed**, each with its own level. Rare guns can drop again (replaces the "no duplicate rare drops" rule for guns) and the Blacksmith keeps selling owned normal guns.
- The Blacksmith **buys guns back** for half of everything spent (purchase + upgrades); rare guns get a fixed value. The equipped gun cannot be sold.
- Equipment tab: Keeper picture with slots around it. Until a Nano Banana portrait is approved, the existing in-game Keeper sprite is shown enlarged, as a placeholder.
- The gun list may scroll: the only exception to the no-scrolling rule.
- Skills tab: tap a skill, then a slot; two slotted skills swap places.

### What Changed
- **Rules:** `gear.ts` keeps a list of owned guns (id, gun, level) instead of one level per gun type; `loadout.ts` (new) equips guns, rare spades and skill slots; `shop.ts` only buys, upgrades and sells; `loot.ts` lets rare guns repeat and rare spades drop once.
- **UI:** `PlayerDialog.tsx` (new), shared `ItemPicker.tsx`, Keeper button with a dot, `I` key. The gun lists scroll inside their own box. On narrow phones the top-right buttons use two rows instead of sliding to the left edge.
- The Keeper picture is a **placeholder** (enlarged first frame of the in-game sprite).

### Verification
- `npm test`: 22 files, 188/188 passing (3 outdated drop tests became 1). `npm run build` clean.
- Headless: 67 Keeper Screen and full Blacksmith views and 38 shop views fit at 832x354, 667x331, 568x320, 1280x720 and 3440x1277.
- Real game, headless: equipping by day, refused at night and in shops; fight frozen while the screen is open; copies picked up and sold; the equipped rare gun is the one that fires. Not play-tested.

### Next
- Step 4: pause-to-aim and the 6 aimed skills.

### Confirmed Details
- "Keeper" button next to the menu button, or `I`; `I` or the red X closes it. A dot marks unseen new items.
- Slots: gun and rare spade on one side, HP and Mana Potions on the other (counts only); spikes, lanterns, Max HP and Max Mana below. Spade upgrades stay permanent; a rare spade adds its bonus and drops only once.
- The free starting Revolver cannot be sold and no normal Revolver copies are offered.
- Rare guns: never bought, drop **without limit**, spares sell for 100 / 160 / 220 Gold (Silver / Hellfire / Sanctified) + half the upgrade costs.
- Selling takes two taps (exception to the one-tap rule: it cannot be undone).
- New guns are never equipped automatically. Tapping the slot that holds the selected skill empties it.

---

## Entry 30 — 2026-12-21 · Milestone 5 Step 2: Skill Bar & 4 Instant Skills (DONE, playtested)

Shovel Sweep, Evade Roll, Fan Volley and Sanctuary Ward, with cooldowns and Mana. Step 1 (Entry 29) is still uncommitted.

### What Changed
- **`src/game/core/skills.ts` (new):** skill numbers by level, cooldowns, shield, roll, shovel arc, volley fan.
- **`NightCombatManager.ts`:** shovel hit and swing, 7-shot volley, ward ring. The effects are drawn in code.
- **`GameplayScene.ts`:** keys `1`-`4` and taps use a slot; pays Mana, starts the cooldown; roll movement stops at walls; ward gives +20% speed; everything resets at Dawn and on a new run.
- **Skill bar:** live cooldowns, remaining shield shown beside HP, wider slots so names fit. Skill and potion buttons react to the touch itself, because phones send no click for a third finger.
- Aimed skills only show a message until step 3.

### Verification
- `npm test`: 22 files, 189/189 passing (6 new). `npm run build` clean.
- Real game, headless: sweep 24 damage in front only; volley 7 shots for 10 Mana; roll 224 px with no damage taken, stops at walls; ward absorbs 35 and speeds walking from 288 to 346 px/s; too little Mana refuses the skill; roll shadows are removed.
- Emulated phone at 568x320 and 832x354: a third finger triggers a skill once while two hold the sticks. Not tested on a real phone or play-tested.

### Next
- Step 3: pause-to-aim and the 6 aimed skills.

---

## Entry 29 — 2026-12-21 · Milestone 5 Step 1: Shops, Guns, Potions, Working Defenses (DONE, playtested)

Milestone 5 is built in three steps, each playtested: **(1)** shops, both new guns, rare items, spades, potions, spikes and lanterns; **(2)** skill bar and the 4 instant skills; **(3)** pause-to-aim and the 6 aimed skills.

User decisions (2026-12-21):
- Skill upgrades (Lv 1-3): damage skills +25% damage per level; Sanctuary Ward +25% shield per level; Evade Roll cooldown -1 s per level; Hallowed Chains hold +0.5 s per level, and at Lv 3 also 20 damage per second to every caught zombie while the hold lasts.
- Spikes and lanterns are sold now, with their combat effects, wear and upgrades moved here from Milestone 6.
- A dropped rare gun can be used at once, even if its normal gun is not on sale yet. Every gun has its own upgrade level.
- Gun skills are stopped by walls, holy skills pass through, Evade Roll passes zombies but not walls.
- Skills, potions, spikes and lanterns use names until 14 Nano Banana icons exist (after Dec 25).
- Gravebreaker ignores Brute knockback resistance; potions are not used at full HP/Mana; a learned skill fills the first free slot.
- Balance (gold runs out after 100 graves) waits for Milestone 7.

### What Changed
- **Rules:** `gear.ts` (what the Keeper owns), `shop.ts` (one price check and one purchase function for all stations), `defenses.ts` (levels, wear, lantern light). All of it lives in `DaySimulationState`.
- **Stations:** `StationDialog.tsx` for the Blacksmith (Guns, Spades, Supplies), Weapons Master, Chapel Altar (Spirit Skills, Sanctum), and Sacrificial Altar. One intent, `SHOP_ACTION`, replaces the four unused ones.
- **Night:** the equipped gun and its level are used; Hellfire burning, lantern slow and extra damage, spike damage, slow and wear; lanterns burn down at Dawn; potions on `Q`/`E` or by tapping.
- **Blunderbuss push:** the value counted for each of the 5 pellets, throwing zombies about 4 squares; it is now shared by the pellets.
- A lantern's glow now has the same radius as its effect.
- **Test panel (temporary):** `+ Riches` and `+ Rare items` replace the free starting spikes and lanterns.
- Skills can be learned, upgraded and slotted, but **do nothing at night until step 2**.

### Verification
- `tsc --noEmit` 0 errors; `vitest run` 21 test files, 183/183 passing (13 new); `vite build` clean.
- Headless: all 40 shop views fit without scrolling at 832x354, 667x331, 568x320, 1280x720 and 3440x1277. In the real game: buying, spike damage/slow/breaking after 20 hits, lantern slow/damage/burn-out after 3 nights, all 6 guns, and potions gave the expected numbers. Not play-tested.

### Next
- Step 2: the skill bar and the 4 instant skills.

---

## Entry 28 — 2026-12-21 · Ground Returns After a Graphics Loss (DONE)

- **Bug:** when the browser drops the graphics memory (mostly phones, e.g. after switching apps), the pre-painted ground stayed black.
- **Fix:** `GraveyardRenderer.ts` now separates creating the ground pictures (`createTerrainChunks`) from painting them (`paintTerrainChunks`) and repaints on Phaser's `RESTORE_WEBGL` event.
- **Verification:** forced graphics loss in headless Chrome: without the fix the ground is black; with it the picture is identical to before, also after a second loss (~0.2 s to recover). Also checked in the built game with mist and lighting. `vitest run` 170/170, typecheck and build clean. Not tested on a real phone.
- **Milestone 4:** the user tested the full loop: "works great". Only the Nano Banana art (after Dec 25) is still open. Next: Milestone 5.

---

## Entry 27 — 2026-12-21 · Walk Behind Stations, No Duplicate Rare Drops (DONE)

User request: walking behind the 5 stations like behind the Chapel (only the base is solid), and the two small Milestone 4 leftovers: duplicate rare drops and the wrong pooling note in the plan.

### What Changed
- **Walk behind stations:** only the front row of each station (`STATION_BASE_ROWS = 1`) is solid; the row behind is walkable `CHAPEL_FLOOR` that keeps its `stationId`, so the whole station can still be clicked. Zombies and shots can pass there too, as behind the Chapel.
- **Fading:** `updateStructureOcclusion` in `GraveyardRenderer.ts` replaces the Chapel-only version and also covers the 5 stations. Zombies alone do not trigger it (same as the Chapel).
- **Rare drops:** `getUnavailableRareItems` in `loot.ts`; an item still on the ground cannot drop again.
- **Pooling:** plan and `TECHNICAL_SPEC.md` now say that zombies, pickups and floating text are not pooled; only build it if crowded nights stutter.
- 1x1 monuments need no change (their art is one square tall). Courtyard lantern posts can still be walked through.

### Verification
- `tsc --noEmit` 0 errors; `vitest run` 19 test files, 170/170 passing (2 new); `vite build` clean. Headless renders of the Keeper behind all 5 stations; the Courtyard picture is unchanged. Not play-tested.

---

## Entry 26 — 2026-12-21 · Dialogs: Red X, One-Tap Funerals, No Scrolling on Phones (DONE, awaiting phone playtest)

User feedback from phone testing: the `Perform Funeral` dialog does not fit a phone screen without scrolling. New design rule: no Cancel/Close buttons, a red X in the top right corner instead; tapping a grave performs the funeral at once. Same on desktop and mobile.

### What Changed
- New `src/ui/components/DialogFrame.tsx`: shared frame for all dialogs with the red X, a title bar that stays visible, and a guard so the tap (or double tap) that opens a dialog cannot press anything in it.
- `Dialogs.tsx`: all dialogs use the frame; Cancel/Close buttons removed. `Perform Funeral`: consecration first, then one tap on a grave performs the funeral; each grave shows its total cost. Game Over has no X (the player must choose). Pause keeps Resume next to the X.
- `styles.css`: on short screens, graves stand side by side and spacing is tighter.
- Specs: new Dialog Design Rules in `UI_AND_CONTROLS_SPEC.md` Section 6, also binding for the Milestone 5 station dialogs.

### Verification
- `tsc --noEmit` 0 errors; `vitest run` 19 test files, 168/168 tests passing; `vite build` clean and starts in headless Chrome.
- Headless Chrome, 10 dialog states at 832x354, 750x319, 667x331, 568x320, 1280x720 and 3440x1277: none needs scrolling, including all 5 grave tiers. Touch taps: opening tap and double tap perform no funeral, a deliberate tap performs one with the chosen consecration, the X closes. No automated tests for this in the repo (no browser test setup).
- Not tested on a real phone yet.

### Follow-up After Phone Test
- User: the dialog was stretched too wide on the phone. Back to the previous 440 px width; graves stand in a small grid (1-3 in one row, 2+2, 3+2). Heading shortened to `Choose a grave`.
- Backdrop now covers the strip beside the camera cutout (seen in the user's screenshot).
- Checked again at the same 6 sizes with 1-5 graves: no scrolling. Cutout fix not checked on a real phone. Tests 168/168, build clean.

### Still Open From Milestone 4 (found when checking the plan against the code)
- Rare item duplicates and the pooling note: fixed in Entry 27.
- Ground stays black after the phone drops the graphics context: fixed in Entry 28.
- Crowded, multi-night playtest on desktop and phone.

---

## Entry 25 — 2026-12-21 · Mist on the GPU + Performance Recorder (DONE, confirmed on desktop and phone; crowded night not measured)

Reason: about 20 FPS on the user's 3440x1440 desktop. Measured cause: computing the mist on the processor (~98 ms per frame).

- **GPU mist:** `ZoneMistRenderer.ts` now draws the mist with a WebGL shader (new `mistShader.ts`). Zone shapes and noise are uploaded once (`packMistNoise`, `packMistDistanceFields` in `zoneMist.ts`); both layers are redrawn 24 times a second into small textures and smoothly enlarged, as before. Without WebGL a plain, still mist is shown.
- **Performance recorder (temporary, DEV QA panel, desktop and mobile):** `Record perf` / `Stop` / `Copy report`. Off by default. Reports frame rate, slowest frames, processor time for mist / lighting / combat / update / draw, screen, graphics card, area, and zombies left (`src/game/core/perfLog.ts`). It does not measure graphics-card time.
- `TECHNICAL_SPEC.md` updated.

**Verification**
- `tsc --noEmit` 0 errors; `vitest run` 19 test files, 168/168 tests passing (4 new); `vite build` clean.
- Same view before and after (5 places, incl. a half-finished unlock dissolve): 0.06-0.23% of pixels differ by more than 8/255.
- Headless Chrome on an RTX 3080, same script: 3440x1440 Courtyard 9 -> 209 FPS, 1920x1080 13 -> 215 FPS; mist now ~0.1 ms of processor time per frame.
- Checked: resizing, phone-sized view, Zone unlock, scene restart, no-WebGL mode, recorder buttons and copied report.
- Tested on a real phone by the user (report below).

**User report, desktop, daytime (2026-12-21):** 3440x1277 in Brave, Courtyard + Zone 1, 13.4 s, 0 zombies: average 240 FPS, worst frame 4.6 ms, no frame below 60 FPS. Processor time per frame: mist 0.04 ms, lighting 0.71 ms, draw 0.79 ms. The ~20 FPS problem is fixed for daytime. Still to measure: night combat and a phone.

**User report, Android phone (2026-12-21):** 832x354 at pixel ratio 2.8 in Brave, Courtyard + Zone 1, day and night, 19.2 s, at most 1 zombie: average 79 FPS, median frame 12.8 ms, 99% under 17.5 ms, worst 23.2 ms, 0.9% of frames below 60 FPS, none below 30. Processor time per frame: update 0.84 ms (mist 0.10, lighting 0.63), draw 2.50 ms; one 8.4 ms combat spike. Meets the 60 FPS target in light play. Still to measure: a crowded night and long sessions (heat).

**Found, not fixed (existing):** if the browser drops the graphics context (can happen on phones), the mist recovers but the pre-baked ground stays black until the scene restarts.

**Next:** user playtest and performance reports from desktop and phone; then decide on lighting on the GPU and the ground recovery.

---

## Entry 24 — 2026-12-21 · Shooting Fixes: Chest-Height Shots, Matching Aim Line, Walls Behind Zombies (DONE, confirmed by playtest)

Two bugs reported after Entry 20 that were never logged: bullets missing the upper body from the side, and shots starting too low on the Keeper. (Map work from Entries 21-23 is now committed and pushed.)

- **Shot origin:** aim direction, aim line, and bullets all start at chest height (`KEEPER_MUZZLE_HEIGHT_PX = 45` in `src/game/core/combat.ts`; was 14 px, around the knees).
- **Aim mismatch:** with a mouse, the aim line was computed from the Keeper's feet and bullets from 14 px higher, so shots did not follow the line. Both now share one origin.
- **Walls behind zombies:** a wall behind a zombie's upper body used to absorb the shot. `isBulletBlockedByCover` now needs both the drawn bullet and the ground below it to be inside solid tiles; shots still never cross a wall.
- **Short zombies:** `isBulletHittingZombie` also counts a bullet whose ground point passes through the zombie, so level shots do not skim over Ghouls.
- Specs updated: `TECHNICAL_SPEC.md`, `UI_AND_CONTROLS_SPEC.md`.
- **Verification:** `tsc --noEmit` 0 errors; `vitest run` 18 test files, 164/164 tests passing (3 new); `vite build` clean. Live test in headless Chrome: bullets from both sides at all body heights of all 4 types, in the open, just below, and just above a wall: all hit, except the top ~6 px of a Dread Brute's head when it stands right below a wall.
- The exact "flies through the upper body" report was not reproduced on open ground before the fix; the user confirmed in a playtest that hitboxes and shooting work well.
- **Next:** finish checking Milestone 4 against the plan, then Milestone 5.

---

## Entry 23 — 2026-12-21 · 1x2 Standard and 2x2 Large Graves Adopted (DONE)

- User accepted the experiment: `1x2` is the standard grave and `2x2` large graves stay (74 / 26 of 100 graves). Layout unchanged from the tested build.
- `src/data/zonePlans.ts` now holds this layout as the only one. Removed `zonePlansLargeGraves.ts`, the old `1x1` plans, and the `?graves=small` switch.
- All Zones fit the normal density ranges, so the temporary 5-point allowance is gone from the tests.
- Specs updated with grave sizes: `DATA_AND_BALANCE_SPEC.md`, `GAME_DESIGN_SPEC.md`, `TECHNICAL_SPEC.md`, `ART_DIRECTION_SPEC.md`, `IMPLEMENTATION_PLAN.md`.
- **Still placeholder:** grave art is the enlarged `1x1` art. Bespoke `1x2` and `2x2` art needs Nano Banana samples and approval.
- **Verification:** `tsc --noEmit` 0 errors; `vitest run` 18 test files, 161/161 tests passing; `vite build` clean.
- **Next:** commit and push to `main` when the user asks; grave art samples; Milestone 5.

---

## Entry 22 — 2026-12-21 · Walls Flush With Avenues (LOCKED IN) + Bigger-Graves Experiment (ACCEPTED, see Entry 23)

### Walls Flush With Avenues — approved by the user
- `src/data/zonePlans.ts`: section walls in Zone 1 (both sides of the central avenue) and Zone 3 (north avenue) moved up to the cobblestone, so no strip of grass is left between. A few Zone 1 and Zone 3 graves/monuments shifted to avoid open 4x4 fields; Zone 3 gained one brazier.
- New rule in `DATA_AND_BALANCE_SPEC.md` and `GAME_DESIGN_SPEC.md`, enforced by a new test in `tests/mapLayout.test.ts`.

### Experiment: 1x2 "Long" and 2x2 "Large" Graves — not in the specs until the user decides
- `src/data/zonePlansLargeGraves.ts`: all 5 Zones redrawn with bigger graves (still 100 graves, same counts per Zone). Several inner walls were removed to make room. Obstacle density may be up to 5 points above the normal range.
- **This build uses the bigger graves by default; `?graves=small` in the address shows the approved 1x1 layout** (switch in `GameplayScene.ts`).
- Graves now have a width and height (`PlotPlacement`): collision, highlight, interaction range, candle light, night glow and zombie rising position use the whole grave. Grave size does not affect cost, tier, or zombies.
- **Placeholder art:** the approved 1x1 grave images are enlarged and stretched in the renderer (`resolveGraveScale`); image files are unchanged. Real 1x2 / 2x2 art needs Nano Banana samples and approval if the sizes are kept.

### Verification
- `tsc --noEmit`: **0 errors**; `vitest run`: **18 test files, 189/189 tests passing** (layout rules run against both layouts); `vite build`: **clean**.
- The `zoneMist` speed test (< 150 ms) failed once while a build and two browsers ran in parallel, and passed when the suite was rerun alone.
- Headless Chrome (dev server): bigger graves in all 5 Zones and the wall fix in Zones 1 and 3 checked by screenshot; 2 funerals plus a night ran, and zombies reached the Keeper.

### Next Steps
- User decides: keep 1x2, 2x2, both, or neither. If kept: update specs, remove the switch and the unused layout, order art samples. If dropped: delete `zonePlansLargeGraves.ts` and the switch.

---

## Entry 21 — 2026-12-21 · Hand-Drawn Walled Burial-Section Layout for All 5 Zones (DONE, awaiting playtest, not committed)

User approved the final ASCII prototype after raising three problems: walls that looked passable but were not, blocked diagonal gaps beside monuments, and graves scattered without order.

### What Changed
- **Layout:** New `src/data/zonePlans.ts` holds each Zone as a text plan (one character per square). `src/data/mapLayout.ts` now reads these plans; the seeded maze generator is removed. All 100 plots and all 10 gates are kept.
- **Zone 3** is 5 rows shorter (hall now `y = 63..81`).
- **Changes from the approved prototype:** the new test for one-way traps found two bays with a single 1-tile way in. Added a second opening to each: Zone 5 far-west bay `(20..21, 10)` and Zone 4 southwest bay `(8..9, 56)`.
- **Wall joins:** `src/game/core/wallAutoTile.ts` now joins touching walls of any variant, which removes the false gaps on the outer Zone borders. Existing art only; no new graphics.
- **Rules changed:** density ranges per Zone (18–24% up to 24–30%), graves at least 2 tiles from the Zone edge (was 3), dead ends no longer required, Zone 1 needs at least 3 monuments (was 8).
- **Rules added:** no blocked diagonals, no contact between different wall variants inside a Zone, graves lined up with other graves or monuments, no one-way traps, avenues at least 2 tiles wide.
- **Specs updated:** `DATA_AND_BALANCE_SPEC.md` (full rules), `GAME_DESIGN_SPEC.md`, `TECHNICAL_SPEC.md`, `ART_DIRECTION_SPEC.md`, `IMPLEMENTATION_PLAN.md`.
- **Tests:** layout and wall tests updated to the new rules, with new tests for each added rule.

### Verification
- `tsc --noEmit`: **0 errors**
- `vitest run`: **18 test files, 158/158 tests passing**
- `vite build`: **clean** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Headless Chrome: all 5 Zones and the outer wall joins checked by screenshot; 3 funerals plus a night ran, and zombies reached the Keeper in the Courtyard; the production build starts a new run.

### Next Steps
- User playtests the new layout (navigation, night fights, Zone 3 size).
- Commit and push to `main` when the user asks, then continue with **Milestone 5**.

---

## Entry 20 — 2026-12-20 · M4 Combat Polish: Hitboxes, Speeds & Plot Slow, Chapel Back-Walkability, FPS Counter & Lighting Perf (DONE)

Addressed all Milestone 4 playtest feedback cleanly across specs, data, pure combat core, renderers, HUD, and unit tests.

### What Changed
- **Specs Synchronized (0 Temporary/Debug Mentions Verified):**
  - Updated `DATA_AND_BALANCE_SPEC.md`, `GAME_DESIGN_SPEC.md`, `UI_AND_CONTROLS_SPEC.md`, `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, and `IMPLEMENTATION_PLAN.md`:
    - Queued bespoke 4-way **Keeper shooting animation (`public/assets/sprites/keeper_shoot_spritesheet.png`)** for the Dec 25 Nano Banana quota reset alongside `tile_grave_t4.png`, `tile_grave_t5.png`, the 3 remaining zombie sheets, and the bespoke PWA app icon.
    - Rebalanced zombie base speeds to `<= 50%` of Keeper speed (`288 px/s`) and added **Plot Tier `speedWeakeningPct`** (`0% / -8% / -16% / -24% / -32%`) + modifiable zombie speed stat (Plot Tiers, Lantern light `-20%` M6, Iron Spikes `-35%` M6, AoE slow skills M5).
    - Documented full-silhouette zombie bullet hitboxes (`isPointInZombieHitbox`), Chapel `8×4` solid foundation (`x = 44..51, y = 44..47`) opening walkable back-floor rows `y = 42..43` with translucent roof fade (`alpha ~0.46`), and compact top-left **FPS counter**.
- **Data, Combat Core & Map Rebuilt:**
  - `src/data/enemies.ts`: rebalanced speeds (`shambler: 115`, `ghoul: 144`, `blight_spitter: 100`, `dread_brute: 82 px/s`).
  - `src/data/defenses.ts`: added `speedWeakeningPct` (`0 / 0.08 / 0.16 / 0.24 / 0.32`) across Plot Tiers 1–5.
  - `src/data/mapLayout.ts`: adjusted `chapelBuilding` solid collision footprint to `{ x: 44, y: 44, width: 8, height: 4 }`, leaving `y = 42..43` behind the Chapel as walkable `CHAPEL_FLOOR` while keeping visual placement and all 100 plots untouched.
  - `src/game/core/combat.ts`: integrated `speedWeakeningPct` (clamped at `0.35×` floor) into `computeEffectiveZombieStats`, added `applySpeedModifiers`, and added `getZombieHitboxBounds` / `isPointInZombieHitbox` covering each archetype's full head-to-feet visual silhouette.
- **Renderers, Combat, Bridge & HUD Rebuilt:**
  - `src/game/systems/NightCombatManager.ts`: replaced foot-circle bullet collision with `isPointInZombieHitbox` (`14 px` sub-steps, bullets fired from Keeper torso height `y - 14`, bile targeting torso height) so bullets aimed at head/torso/legs never fly through zombies.
  - `src/game/map/GraveyardRenderer.ts`: kept Chapel visual placement identical and added `updateChapelRoofOcclusion(playerX, playerY, dtSec)` smoothly fading Chapel sprite alpha to `0.46` whenever the Keeper walks behind the roofline/spire so they stay clearly visible.
  - `src/game/map/DayNightLightingRenderer.ts`: optimized `BUFFER_SCALE` to `0.25` (capped `960×540`) + `30 Hz` idle flicker throttling (cutting GPU texture upload bandwidth by `4×` with identical soft radial lighting).
  - `src/game/map/ZoneMistRenderer.ts`: tuned cadence to `24 Hz` with `12`-cell world-locked overscan margin to eliminate synchronous 60 Hz pan redraw spikes.
  - `src/bridge/types.ts`, `src/bridge/gameBridge.ts`, `src/ui/components/HudOverlay.tsx`, `src/ui/styles.css`, and `src/game/scenes/GameplayScene.ts`: added compact monospace top-left **FPS counter** (`.fps-badge`, sampled every `0.25 s` from `game.loop.actualFps`) and wired `updateChapelRoofOcclusion`.
- **Tests Updated:** `tests/data.test.ts`, `tests/economy.test.ts`, `tests/combat.test.ts` (+3 hitbox/speed tests), `tests/mapLayout.test.ts`, and `tests/bridge.test.ts`.

### Verification
- `npm.cmd run typecheck`: **0 errors**
- `npm.cmd test`: **18 test files, 152/152 tests passing**
- `npm.cmd run build`: **Clean production & PWA build** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Audited all 6 specs via `Select-String`: **0 forbidden Debug/QA mentions**.

### Next Steps
- Playtest the polished M4 build (bullet hitboxes, slower kiteable zombies + Plot Tier slow, walking behind the Chapel with translucent roof fade, top-left FPS counter & smoother performance).
- Commit & push straight to `main` when ready, then begin **Milestone 5** (Daytime Stations, Blunderbuss & Crossbow, 10 Progressive Skills, 4-slot Loadout & Pause-to-Aim Targeting).

---

## Entry 19 — 2026-12-20 · Milestone 4: Night Combat, BFS Pathfinding, Firearms, Enemies, Loot & Dawn Loop (DONE)

Marked Milestone 3 **Done** and built the full playable **Milestone 4** Night Combat & Day ↔ Night survival loop cleanly from scratch across specs, pure core engines, unit tests, `NightCombatManager`, `GameplayScene`, and `Dialogs`.

### What Changed
- **Specs Synchronized (0 Temporary/Debug Mentions Verified):**
  - Updated `DATA_AND_BALANCE_SPEC.md`, `GAME_DESIGN_SPEC.md`, `UI_AND_CONTROLS_SPEC.md`, `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, and `IMPLEMENTATION_PLAN.md` (marked M3 Done, changed Tier 1 Earth Grave price display from `Free` → `0 Gold`, locked M4 twin-stick no auto-aim, `0.6 s` i-frames, always-visible zombie HP bars, `1.0 s` floating damage numbers, off-screen last-zombie directional indicator, Option A enemy visuals pending Dec 25 Nano Banana reset, and M4 module architecture).
- **Pure Core Systems & Unit Tests Created (`+29` new tests):**
  - `src/game/core/flowField.ts` + `tests/flowField.test.ts` (7 tests): zero-allocation `Int16Array`/`Int32Array` BFS flow-field (`<= 5 Hz` recompute) respecting locked gates & solid `gatePillar` tiles, corner-safe `sampleFlowDirection`, `findSpawnStandTile`, and `computeSeparationVector`.
  - `src/game/core/spawner.ts` + `tests/spawner.test.ts` (4 tests): spatial cluster builder (`3–6` graves/cluster), `4.5 s` burst pacing / early `< 3` alive trigger, `1.5 s` grave telegraph delay, and 0-grave immediate Dawn completion.
  - `src/game/core/combat.ts` + `tests/combat.test.ts` (13 tests): `computeEffectiveZombieStats` (`Base × Zone × Plot × Tool`, `0.35×` floor clamp), `computeWeaponShotSpecs` (data-driven across Revolver/Blunderbuss/Crossbow + rare modifiers), `computeDamageAgainstZombie`, `computeKnockbackImpulse`, `hasProjectileLineOfSight` (via `isPointBlockedForProjectile`), `computeScreenEdgeIndicator`, and `KEEPER_HIT_IFRAMES_SEC = 0.6`.
  - `src/game/core/loot.ts` + `tests/loot.test.ts` (5 tests): `rollZombieLootDrops` (Relics, Healing Souls `+15 HP`, deduplicated Rare Gear → Relic fallback, zero Gold drops) and safe `localStorage` `RecordsV1` persistence (`loadRecords`, `recordRunOutcome`).
- **Night Combat Manager, `GameplayScene` & `Dialogs` Rebuilt:**
  - Created `src/game/systems/NightCombatManager.ts`: BFS chasing + separation + tile collision for all 4 zombie archetypes (**Shambler** baseline + Option A scaled/tinted placeholders for **Ghoul**, **Blight Spitter** with `0.38 s` telegraphed bile orbs blocked by walls/structures, and **Dread Brute** with `50%` knockback resistance), always-visible crisp pixel HP bars on every living zombie, starter **Revolver** continuous twin-stick firing (desktop hold-LMB / mobile right-stick, no auto-aim) with sub-stepped wall collision + muzzle flash + sparks, `1.0 s` rising/fading floating damage numbers, `0.6 s` Keeper i-frames + subtle screen shake, glowing world loot drops with proximity auto-pickup & Dawn auto-magnetization, and camera-pinned off-screen **last-zombie** directional chevron (`depth 26000`).
  - Rebuilt `src/game/scenes/GameplayScene.ts` cleanly from scratch: **fixed Chapel Bell / `BEGIN_NIGHT` bug** (genuinely launches Night Combat, resolves 0-grave nights peacefully to Dawn, transitions lighting & HUD to Night, runs live combat loop, handles Dawn HP/Mana restore + `dayNumber`/`nightsSurvived` increment + `08:00` reset, and triggers Game Over dialog + persisted `bestNightsSurvived` on `0 HP`).
  - Rebuilt `src/ui/components/Dialogs.tsx` cleanly from scratch: changed Tier 1 Earth Grave price display from `Free` → **`0 Gold`** and verified `New Best!` Game Over badge & Chapel Bell `BEGIN_NIGHT` button.

### Verification
- `npm.cmd run typecheck` (`tsc --noEmit`): **0 errors**
- `npm.cmd test` (`vitest run`): **18 test files, 149/149 tests passing** (+29 new M4 tests across `flowField`, `spawner`, `combat`, `loot`)
- `npm.cmd run build` (`vite build` + PWA): **Clean production & PWA build** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Audited all 6 specs via `Select-String`: **0 forbidden Debug/QA mentions**.

### Next Steps
- Playtest **Milestone 4** on desktop & mobile (Chapel Bell Night start, Revolver twin-stick combat, staggered grave eruptions, all 4 zombie archetypes, HP bars, floating damage numbers, `0.6 s` i-frames, last-zombie edge arrow, loot + Dawn magnetization, Dawn recovery, Game Over & Best Record).
- Once approved, commit & push to `main` and move on to **Milestone 5** (Daytime Stations, Blunderbuss & Crossbow, 10 Progressive Skills, 4-slot Loadout & Pause-to-Aim Targeting).

---

## Entry 18 — 2026-12-20 · Mobile PWA Installability, Fullscreen Button & Mobile Collapsible Debug Menu (DONE)

User tested on Android Brave and requested fixing PWA installability, adding a top-right Fullscreen toggle button next to the Pause burger (`☰`) button, and collapsing the temporary right-side `DEV QA` options behind a mobile-only **Debug** button.

### What Changed
- **Specs Synchronized (0 Temporary/Debug Mentions Verified):**
  - Updated `UI_AND_CONTROLS_SPEC.md`, `TECHNICAL_SPEC.md`, and `IMPLEMENTATION_PLAN.md` with the top-right Fullscreen toggle (`src/ui/fullscreen.ts`), Chromium/Android/Brave PWA installability requirements (`192×192`, `512×512`, `maskable` icons, `id`/`start_url`/`scope` aligned to `base`, `display: 'fullscreen'`), iOS standalone meta tags, and `100dvh` + `env(safe-area-inset-*)` mobile landscape fullscreen framing.
- **PWA Installability & Placeholder Icons:**
  - Generated placeholder PWA icons (`public/pwa-icon-192.png`, `public/pwa-icon-512.png`, `public/pwa-icon-maskable-512.png`) composited cleanly from approved `public/assets/tiles/chapel_medallion.png` on `#0e0f14` gothic backdrop (`chapel_medallion.png` untouched; bespoke Nano Banana app icon queued with Dec 25 asset batch).
  - Updated `vite.config.ts` (`includeAssets`, `manifest.id`, `start_url`, `scope`, `display: 'fullscreen'`, `display_override: ['fullscreen', 'standalone']`, `orientation: 'landscape'`, and all 3 icon entries) and `index.html` (`mobile-web-app-capable`, `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-mobile-web-app-title`, `<link rel="icon">`, `<link rel="apple-touch-icon">`).
- **Top-Right Fullscreen Toggle & Mobile-Only `Debug` Button:**
  - Created `src/ui/fullscreen.ts` (`isFullscreenSupported`, `isDocumentFullscreen`, `toggleDocumentFullscreen` with silent `screen.orientation.lock('landscape')`, `subscribeFullscreenChange`).
  - Rebuilt `src/ui/components/HudOverlay.tsx` and `src/ui/styles.css` cleanly from scratch: added crisp corner-bracket Fullscreen toggle icon button immediately left of Pause (`☰`) when supported; on mobile (`hud.inputMode === 'touch'` or coarse/compact viewport), collapsed temporary `DEV QA` options behind a compact top-right **Debug** button opening a 2-column floating drawer (`Unlock/Lock Z2–Z5`, `Auto/Day/Dusk/Night`, `✕`), leaving desktop's right-side `DEV QA` strip unchanged; added `100dvh` and `env(safe-area-inset-*)` mobile fullscreen support.

### Verification
- `npm.cmd run typecheck`: **0 errors**
- `npm.cmd test`: **14 test files, 120/120 tests passing**
- `npm.cmd run build` (both `/` and `VITE_BASE_PATH="/GraveKeeper/"`): **Clean production & PWA build** (`dist/manifest.webmanifest` verified with `id`, `start_url`, `scope`, `display: "fullscreen"`, and all 3 PNG icons)
- Audited all specs via `Select-String`: **0 forbidden Debug/QA mentions**.

### Next Steps
- Playtest PWA installation, Fullscreen toggle, and mobile **Debug** button on Android Brave via GitHub Pages.
- Begin **Milestone 4** (Night Combat, BFS pathfinding, staggered grave cluster spawner, firearms, enemies & Dawn loop) once verified.

---

## Entry 17 — 2026-12-20 · Milestone 3 Pass 2 Refinement, Permanent `VOID` Mist & Day/Dusk/Night Lighting (DONE)

Completed the full Milestone 3 Pass 2 refinement & visual atmosphere iteration cleanly from scratch across specs, pure core systems, bridge/UI, Phaser renderers, and unit tests.

### What Changed
- **Specs Synchronized (0 Temporary/QA Mentions Verified):**
  - Updated `DATA_AND_BALANCE_SPEC.md`, `GAME_DESIGN_SPEC.md`, `UI_AND_CONTROLS_SPEC.md`, `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, and `IMPLEMENTATION_PLAN.md` with 5 Plot Tiers (`1–5`), global upfront resource validation, Faith/Relic consecration during funerals, Dusk `>= 20:00` + manual Chapel Bell night start, 3 animated lighting moods, permanent `VOID` mist + protruding outer tops, zero coordinate footers, and the Daytime Building Bar with single-placement auto-exit.
- **Pure Core Systems Rebuilt/Created:**
  - Rebuilt `src/data/types.ts`, `src/data/defenses.ts`, and `src/data/zones.ts` with 5 `PlotTier`s (`Earth Grave` Free / `Stone Headstone` 25g / `Stone Tomb` 55g / `Reinforced Crypt` 95g / `Hallowed Vault` 150g + qualitative `weakeningLabel` scaling `Standard` → `Slightly` → `Considerably` → `Significantly` → `Massively`), `ConsecrationMethod`, `LightingMood`, and `DUSK_START_HOUR = 20`.
  - Rebuilt `src/game/core/economy.ts`, `src/game/core/dayLoop.ts`, and `src/game/core/graves.ts` enforcing the global upfront resource rule (funeral rewards never offset same-action costs), 3-way consecration (`none` / `faith` / `relic`) during `performFuneral`, Dusk `>= 20:00` with strictly manual `canStartNight`, and pure `canPlaceDefenseAt` / `placeDefense` defense placement state.
  - Rebuilt `src/game/core/zoneMist.ts` with an exact `O(W * H)` Felzenszwalb 2D Euclidean Distance Transform and permanent `extractVoidMistRegion` / `sampleVoidSignedDist` (`+18` world-unit edge bias ensuring 100% opaque fog on all `VOID` turf + seamless out-of-bounds coverage + all `map.envProps` protruding).
  - Created `src/game/core/lighting.ts` (`LIGHTING_PRESETS`, `resolveTargetLightingMood`, smooth `1.5 s` `stepLightingState` crossfades, deterministic `evaluateLightFlicker`, `collectStaticMapLightSources` for Chapel windows, 6 Courtyard lanterns, and unlocked Zone braziers, plus Keeper lantern, consecrated grave candle, and Lantern Post light factories).
- **Bridge, Dialogs & Daytime Building Bar UI Rebuilt:**
  - Rebuilt `src/bridge/types.ts` and `src/bridge/gameBridge.ts` with `lightingMood`, `devLightingOverride` (temporary QA), `activeBuildDefense`, `defenseInventory`, `weakeningLabel`, `consecrateFaithCost`, `SELECT_BUILD_DEFENSE`, and `DEV_SET_LIGHTING_MOOD`.
  - Rebuilt `src/ui/components/Dialogs.tsx`: removed ALL debug coordinate/tile-type footers (`Square (x, y) · TYPE`) from every dialog; simplified `FuneralDialog` to show only unlocked tiers + *"Unlock more zones to see better options."* when `unlockedZone < 5`, clean prices with no `"Need X gold upfront"` label, qualitative weakening wording only (no raw percentages), and 3-way upfront consecration pills (`None` / `Faith` / `Relic`).
  - Rebuilt `src/ui/components/HudOverlay.tsx` and `src/ui/styles.css` (preserving `--u` desktop scaling and mobile landscape `@media` untouched): Day keeps HP/Mana Vitals, hides combat potions & 4 skill slots, and shows the Daytime Building Bar (`Iron Spikes` `1`, `Lantern Post` `2`, `Cancel` `Esc` + placement hint); Night restores `[HP Pot] [S1–S4] [MP Pot]`. Added temporary right-side `DEV QA` lighting mood preview toggles (`Auto / Day / Dusk / Night`) alongside `Unlock/Lock Z2–Z5`.
- **Phaser Renderers & `GameplayScene` Rebuilt/Created:**
  - Created `src/game/map/DayNightLightingRenderer.ts` (half-res camera-pinned `CanvasTexture` darkness layer with soft `destination-out` radial cutouts at `depth 25000` + warm `ADD` bloom & flickering candle/lantern flame cores at `depth 25001`).
  - Rebuilt `src/game/map/ZoneMistRenderer.ts` combining permanent `VOID` mist seamlessly with locked Zones `2–5`, baking soft bottom-faded protruding outer `prop_oak_tree`, `prop_cypress_tree`, and `prop_boulder` tops at `depth 20010`, and preserving permanent `VOID` motes.
  - Rebuilt `src/game/map/GraveyardRenderer.ts` for 5 Plot Tiers (`T4–T5` reusing approved `tile_grave_t3.png` until Dec 25 Nano Banana reset), placed `defense_spikes` / `defense_lantern` rendering, and reach+validity Build Mode ghost preview.
  - Rebuilt `src/game/scenes/GameplayScene.ts` integrating animated Day/Dusk/Night lighting, 5-tier 3-way upfront funerals, Daytime Building Bar + single-placement auto-exit (`1`/`2`/`Esc`/right-click, silent empty `ALLEY` clicks outside Build Mode, durability toast on placed defenses), and temporary QA starting stock (`5` Iron Spikes, `5` Lantern Posts) + `DEV_SET_LIGHTING_MOOD`.

### Verification
- `npm.cmd run typecheck` (`tsc --noEmit`): **0 errors**
- `npm.cmd test` (`vitest run`): **14 test files, 120/120 tests passing** (`data.test.ts`, `economy.test.ts`, `dayLoop.test.ts`, `graves.test.ts`, `zoneMist.test.ts`, `lighting.test.ts`, `bridge.test.ts`, plus all 7 existing suites)
- `npm.cmd run build` (`vite build` + PWA): **Clean production & PWA build** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Audited all 6 specs (`*_SPEC.md`, `IMPLEMENTATION_PLAN.md`) via `Select-String`: **0 forbidden QA/debug mentions**.

### Next Steps
- Playtest the Milestone 3 Pass 2 build (5-tier simplified Funeral dialog + upfront Faith/Relic consecration, Daytime Building Bar single-placement auto-exit with temporary QA stock, permanent `VOID` mist + protruding outer trees/boulders, and Day/Dusk/Night animated lantern/candle lighting via both natural Dusk at `20:00` and temporary `DEV QA` lighting toggles).
- Once approved, remove temporary `DEV QA` buttons/stock when instructed, commit & push to `main`, and begin **Milestone 4** (Night Combat, BFS pathfinding, staggered grave cluster spawner, firearms, enemies & Dawn loop).

---

## Entry 16 — 2026-12-20 · Locked-Zone Animated Cold-Slate Mist & Protruding Tops (DONE)

User approved the interactive locked-zone mist prototype (**Cold Slate** tint, **`2 px`** pixel grid, **Light Bayer 4×4 Dither**, **`1.5×`** drift speed, **3 opposing sweeping fog layers**, **100% obscured ground/plots**, **real map protruding monument & wall tops**, **upper translucent vapor veil**, **drifting pixel motes**, and smooth **organic wisp-dissolve on unlock**), plus requested temporary right-side Zone unlock buttons for QA testing (excluded from specs).

### What Changed
- **Specs Synchronized (No Temporary Buttons Included):**
  - Updated `ART_DIRECTION_SPEC.md` (Section 3.3), `TECHNICAL_SPEC.md` (Sections 4.4 & 4.6), `GAME_DESIGN_SPEC.md` (Section 3.2), and `IMPLEMENTATION_PLAN.md` (marked completed) with the locked-zone animated Cold Slate mist spec.
- **Pure Core Module & Tests:**
  - Created `src/game/core/zoneMist.ts` and `tests/zoneMist.test.ts` (7 new tests): locked Cold Slate palette & `BAYER_4X4`, deterministic `128×128` tileable domain-warped noise fields (`deep`, `mid`, `upper`), per-Zone exact Euclidean half-tile signed distance fields (`extractZoneMistRegions`, `sampleZoneSignedDist`), protruding monument & interior wall crest lists, and immutable dissolve/relock state machine (`createZoneMistLevels`, `stepZoneMistLevels`, `isZoneUnlocked`).
- **Phaser 4-Pass Mist Renderer & Clean From-Scratch Scene/Bridge/HUD Integration (Rule #8):**
  - Created `src/game/map/ZoneMistRenderer.ts`: world-locked camera-scoped `NEAREST` `CanvasTexture`s (`depth 20000` 100%-opaque lower Cold Slate fog sea + `depth 20020` upper opposing vapor veil, `8×8`-cell coarse spatial culling, 30 Hz cadence, zero work when all Zones unlocked), `<= 2048px` baked WebGL-safe real protruding monument (`struct_*`) & interior wall crest (`wall_*`) chunks with soft vertical base-fade (`depth 20010`), and world-grid-snapped drifting spectral pixel motes (`depth 20025`).
  - Rebuilt `src/game/core/collision.ts`, `src/game/map/GraveyardRenderer.ts`, `src/game/scenes/GameplayScene.ts`, `src/bridge/types.ts`, `src/bridge/gameBridge.ts`, `src/ui/components/HudOverlay.tsx`, `src/ui/styles.css`, and `tests/bridge.test.ts` cleanly from scratch to wire `ZoneMistRenderer` and the **temporary** right-side `DEV QA` Zone unlock/lock toggle buttons (`Unlock Z2`–`Z5` / `Lock Z2`–`Z5`, opening gates, updating collision, and triggering the live mist dissolve/relock animation).

### Verification
- `npm run typecheck`: **0 errors**
- `npm test`: **13 test files, 107/107 tests passing** (7 new tests in `tests/zoneMist.test.ts`)
- `npm run build`: **Clean production & PWA build** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Confirmed 0 mentions of temporary/debug unlock buttons in any `*_SPEC.md` file.

### Next Steps
- Playtest the live mist & unlock/relock transitions across Zones 2–5 using the temporary right-side `DEV QA` buttons.
- Once verified, remove the temporary `DEV QA` buttons (when instructed), commit & push to `main`, and start **Milestone 4**.

---

## Entry 15 — 2026-12-20 · Chapel Courtyard Centerline Alignment — Option 1 (DONE)

Playtest screenshot revealed a `+0.5`-tile parity mismatch between the even-centered Courtyard/Chapel (`x = 48.0`) and the odd-width (`3`-tile) front apron, medallion, south boulevard, and south gate (`x = 47..49`, center `48.5`). User approved Option 1: align the entire North–South Courtyard spine to the map's true even centerline `x = 48.0`.

### What Changed
- **Specs Synchronized:** Updated `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, `DATA_AND_BALANCE_SPEC.md`, `GAME_DESIGN_SPEC.md`, and `IMPLEMENTATION_PLAN.md` for `x = 48.0` Courtyard symmetry and updated 10-gateway counts (`7 × h2`, `1 × h3`, `2 × v3` = `23` total `GATE` tiles across `10` spans).
- **Clean From-Scratch Module & Test Rebuilds (Rule #8):**
  - `src/data/mapLayout.ts` & `tests/mapLayout.test.ts`: Narrowed South Zone 3 Gate to `2×1` (`47..48, 56`, `gate_locked_h2`), matched Zone 3's gate landing (`47..48, 57`) 1:1 with Zone 3's `47..48` central spine, and aligned all 6 `courtyardLanterns` symmetrically on columns `x = 45` & `x = 50` (`(45,40), (50,40), (45,48), (50,48), (45,55), (50,55)`).
  - `src/game/core/groundTransitions.ts` & `tests/groundTransitions.test.ts`: Centered `COURTYARD_MEDALLION` at `(48.0, 51.5)` (`x: 46.5, y: 50, sizeTiles: 3`), widened Chapel Entrance Apron to symmetric `4×2` (`46..49, 48..49`), aligned South Grand Boulevard to symmetric `2×3` (`47..48, 53..55`) and E–W Avenue to `41..46, 51` & `49..54, 51`, and split horizontal vs. vertical medallion walkway connectors so E/W arms merge invisibly while Apron/Boulevard N/S curbs stay crisp.
  - `src/game/map/GraveyardRenderer.ts`: Rebuilt cleanly placing `chapel_medallion` at exact integer pixel coordinates (`2976, 3200`).
  - `tests/gateLayout.test.ts`: Updated span assertions to `7` `h2`, `1` `h3`, `2` `v3`, `23` covered `GATE` tiles.

### Verification
- `npm run typecheck`: **0 errors**
- `npm test`: **12 test files, 100/100 tests passing**
- `npm run build`: **Clean production & PWA build** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Visually inspected a full Courtyard QA render (`x = 37..58, y = 39..57`) confirming exact `x = 48.0` centerline symmetry across North Archway, Chapel, `4×2` Apron, Medallion, `2×3` South Boulevard, `2×1` South Gate, and all 6 lanterns. Removed `.tmp-qa/`.

### Next Steps
- Playtest the centered Courtyard and unified walls/gates (and address any remaining bugs you spotted).
- Once approved, commit & push Entries 9–15 straight to `main` and begin **Milestone 4**.

---

## Entry 14 — 2026-12-20 · Option B Unified Walls + Pillars Visual Cohesion Pass (DONE)

Playtest feedback on Entry 13 screenshots showed clear visual inconsistency between the older stitched `wall_*.png` sheets (rougher coping/T-joints, darker/cooler mismatched palettes) and the newer `ref_gateway_pillars.jpg`-style `gate_pillars.png`. User established **Highest Visual Cohesion** as a binding rule and approved **Option B** (unifying all 6 live single-tile wall families + their matching gateway pillars together in one cohesive Nano Banana style matching the approved wrought-iron `gate_locked_*` doors and live floor tiles).

### What Changed
- **Process Rule & Archived Reference:**
  - Codified the **Highest Visual Cohesion** rule in `AGENTS.md` and `ART_DIRECTION_SPEC.md`.
  - Sampled, got user approval for, and archived [`docs/art-references/ref_option_b_unified_walls.jpg`](art-references/ref_option_b_unified_walls.jpg) across all 6 live wall families; updated `ART_DIRECTION_SPEC.md` and `IMPLEMENTATION_PLAN.md`.
- **Unified Nano Banana Wall + Pillar Sheets (`public/assets/tiles/`):**
  - Generated dedicated `5×4` blueprint-locked Nano Banana sheets (16 single-tile cardinal states + matching gateway pillar(s) in the exact same generation pass) for all 6 live wall families (`stone_wall`, `hedge`, `garden_wall`, `crypt_wall`, `ossuary_wall`, `catacomb_wall`).
  - Extracted, 3-pass de-fringed (`0` magenta pixels, `0` semi-alpha skirts), and pixel-registered onto one exact shared coordinate grid (horizontal coping `y = 17..48`, bottom plinth `y = 123`, vertical coping `x = 39..88`, `0 px` stair-step across all tiles) into canonical `1024×768` 47-tile slots (preserving 100% compatibility with `wallAutoTile.ts`, `PreloadScene.ts`, and `GraveyardRenderer.ts`):
    - `wall_stone_wall.png`, `wall_hedge.png`, `wall_garden_wall.png`, `wall_crypt_wall.png`, `wall_ossuary_wall.png`, `wall_ossuary_wall_plain.png`, `wall_catacomb_wall.png`
  - Extracted unified 7-frame **`gate_pillars.png`** (`896×128 px`, frames `0..6`) directly from Column 4 of those exact same Nano Banana wall sheets so every pillar shares 100% identical palette, brick/stone scale, coping height, outline weight, and texel sharpness with its adjoining wall (`gate_locked_h2/h3/v3.png` untouched).
  - **Quota & Same-Sheet Note:** Nano Banana hit its weekly quota limit (`122h` reset) on the final companion call (`ossuary_wall_plain`). Because `raw_ossuary_wall.jpg` already contained crisp plain limestone arch bays in the exact same palette/lighting, `wall_ossuary_wall_plain.png` (and minor Row-3 downward vertical coping repairs on `hedge` and `ossuary_wall`) were extracted cleanly from Nano Banana's own cells in those exact sheets—zero visual seams.

### Verification
- `npm run typecheck`: **0 errors**
- `npm test`: **12 test files, 100/100 tests passing**
- `npm run build`: **Clean production & PWA build** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Visually inspected a 7-scene real-in-game QA composite recreating all 3 user screenshot locations (`Zone 1↔4` mixed ossuary+stone+hedge, `Zone 1↔2` mixed stone+garden, `Zone 1↔5` catacomb `h3`), plus `Zone 2↔3` crypt, `Zone 1` hedge maze loop, vertical Courtyard `1×5` open/locked `v3`, and Zone 1 North Archway — confirmed unified palette/coping/grain, seamless L/T/+ junctions, zero gaps, and zero magenta fringe. Removed `.tmp-qa/`.

### Next Steps
- Playtest the new build (Entries 9–14 uncommitted; ready to commit & push straight to `main` once approved).
- Start **Milestone 4** core systems (BFS flow-field, staggered grave cluster spawner, Revolver/Blunderbuss/Crossbow combat, Shambler enemies, loot drops, Dawn loop, Game Over); remaining 3 zombie sheets (`ghoul`, `blight_spitter`, `dread_brute`) will be generated via Sample-and-Approve after the Nano Banana quota resets.

---

## Entry 13 — 2026-12-20 · Final Wall-Matched Gateway Pillars — M2.5 Complete (DONE)

User approved the Nano Banana concept sample for all 7 wall-matched gateway pillars ([`docs/art-references/ref_gateway_pillars.jpg`](art-references/ref_gateway_pillars.jpg)), replacing the temporary `wall_*` end-piece placeholders and closing out M2.5.

### What Changed
- **Art & Specs:**
  - Archived approved reference at `docs/art-references/ref_gateway_pillars.jpg`.
  - Generated isolated Nano Banana production sheet and extracted/de-fringed into a single compact 7-frame transparent 32-bit RGBA spritesheet **`public/assets/tiles/gate_pillars.png`** (`896×128 px`, `7×1` strip of `128×128 px` frames, `0` magenta-fringe pixels, `0` semi-alpha skirts):
    - Frames `0..4`: horizontal front-view pillars (`stone_wall`, `garden_wall`, `crypt_wall`, `ossuary_wall`, `catacomb_wall` skull-free), uniform `58×116 px` at `(35, 10)-(92, 125)`.
    - Frame `5`: `stone_wall` vertical-gate UPPER pillar (`y = 0..126`, top coping neck flush at `x = 37..90`).
    - Frame `6`: `stone_wall` vertical-gate LOWER pillar (cap-only, `y = 8..127`, bottom coping neck flush at `x = 37..90`).
  - Synced `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, and `IMPLEMENTATION_PLAN.md` to the `gate_pillars.png` contract (retiring placeholder pillar notes and stale `gate_open_*` / `gate_pillar.png` mentions).
- **Clean From-Scratch Module Rebuilds (Rule #8):**
  - `src/game/core/gateLayout.ts` & `tests/gateLayout.test.ts`: Exported `GATE_PILLAR_TEXTURE_KEY`, `GATE_PILLAR_FRAMES`, `resolveHorizontalPillarFrame`, and `PILLAR_MARGIN_TILES = 40 / 128` (`5 px` tuck onto adjoining horizontal walls so wall masonry and pillar waists seal with zero slit).
  - `src/game/scenes/PreloadScene.ts`: Added `'gate_pillars'` to `TILE_SPRITESHEET_KEYS` (`61` preloaded assets total, all verified on disk).
  - `src/game/map/GraveyardRenderer.ts`: Rendered permanent pillars from `gate_pillars` frames `0..6` at depth `bottom - 5`; kept approved `gate_locked_h2/h3/v3.png` files untouched while placing horizontal door regions (`destX = 40..216` on `h2`, `40..344` on `h3`) at depth `bottom - 6` cleanly behind the stone pillars (zero bar gaps) and vertical `v3` bar tips in front of the upper pillar at depth `bottom - 4`.
  - `src/game/core/wallAutoTile.ts` & `tests/wallAutoTile.test.ts`: Added `isArchwayAbutment` so Zone 1 North Archway flanking walls `(45, 39)` and `(50, 39)` connect flush (`E|W` frame `15`) into the archway pillars with zero gap.

### Verification
- `npm run typecheck`: **0 errors**
- `npm test`: **12 test files, 100/100 tests passing** (2 new tests across `gateLayout.test.ts` and `wallAutoTile.test.ts`)
- `npm run build`: **Clean build** (`dist/sw.js`, `dist/manifest.webmanifest`)
- Visual QA composites inspected for all 5 horizontal wall joins (`h2`, `h3`, mixed), vertical Courtyard `1×5` open/locked joins, and Zone 1 North Archway — zero gaps, zero outer slits, zero magenta fringe; temporary `.tmp-qa/` deleted.

### Next Steps
- Playtest the build (Entries 9–13 are uncommitted; ready to commit and push straight to `main` once approved).
- Start **Milestone 4** — first generating Sample-and-Approve concept sheets for the 3 remaining `4×4` zombie spritesheets (`ghoul`, `blight_spitter`, `dread_brute`).

---

## Entry 12 — 2026-12-19 · Free-Standing Graves & Monuments (DONE)

User feedback after testing the build: some graves and obelisks fill gaps in a wall line and read as part of the wall. New rule in the specs: graves and monuments have walkable ground on all 4 sides. 

### What Changed
- `mapLayout.ts`: graves and monuments share one placement routine (`placeFreeStanding`). It may use open ground, opens touching walls, removes leftover single wall blocks, and rejects spots that would cut off ground.
- `isAlignedWithWall`: neither may sit in a gap between two walls; no wall end may point straight at a monument from 2 tiles away.
- Plot counts are unchanged (10/15/20/25/30). Monuments: 232 → 76 (11/12/22/14/17).
- Maze walls changed locally around graves and monuments. Obstacle density fell from ~41% to 32–36% per Zone; specs now say ~34% and the test band is 0.30–0.40.

### Verification
- `npm run typecheck`: 0 errors · `npm test`: 12 files, 98/98 passing (2 new tests) · `npm run build`: clean. Rendered headless; not play-tested.

### Next Steps
- Waiting for the user's verdict, then commit and push Entries 9–12 together. Watch in Milestone 4 whether the more open maze still gives enough cover.

---

## Entry 11 — 2026-12-19 · Graves Only Inside Quarters (DONE)

User feedback after running the game: most graves stood on the edge of a quarter (beside an avenue) or on the edge of the Zone. New rule added to the specs: every grave is at least 3 tiles from any main avenue and from the Zone edge. 

### What Changed
- `mapLayout.ts`: plots are accepted only where `isInsideQuarter` holds (`PLOT_EDGE_CLEARANCE_TILES = 3`). Before, 9 of 10 graves in Zone 1 and 86 of 100 overall broke the rule; now none do.
- Maze walls, avenues, gates, and plot counts (10/15/20/25/30) are unchanged. Statues and floor decals were re-rolled.
- Zone 5 is the tightest fit (30 graves in 50 valid spots): 10 of its graves stand next to another grave, some diagonally. The user confirmed this crowding is intended.

### Verification
- `npm run typecheck`: 0 errors · `npm test`: 12 files, 96/96 passing (1 new test) · `npm run build`: clean. All 5 Zones rendered headless.

### Next Steps
- Waiting for the user's verdict, then commit and push Entries 9–11 together. Next: pillar art from Gemini, Milestone 4.

---

## Entry 10 — 2026-12-19 · Map Polish (DONE)

### Status
| Work item | Status |
| :--- | :--- |
| Break up the regular statue rows along avenues | Done — monuments in a Zone stay at least 3 tiles apart; skipped ones are plain wall ends. Same total (232) |
| Clean up uneven edges where path, dirt, and wall ends meet | Done — the path feathers only at wall tips with dirt on both sides. A few short straight edges remain |
| Make the pillar tiles of the two vertical gates solid | Done — new `gatePillar` tile flag blocks movement and projectiles; passage is 1 tile wide |

### Verification
- The wall/plot/path layout is tile-for-tile identical to the maze the user approved.
- `npm run typecheck`: 0 errors · `npm test`: 12 files, 95/95 passing (2 new tests) · `npm run build`: clean. Rendered headless; not play-tested.

### Next Steps
1. Final gateway pillar art from Gemini (Nano Banana) — brief in `ART_DIRECTION_SPEC.md` Section 5.1.
2. Milestone 4 — check in play whether the 1-tile vertical gate passages are too tight at night.


Entry 9 and this entry are **uncommitted** (user decision: do not commit yet).

---

## Entry 9 — 2026-12-19 · M2.5 Visual & Topology Fixes — Code Done, Pillar Art Handed to Gemini

### Status
| Work item | Owner | Status |
| :--- | :--- | :--- |
| Bugs 1 & 2 — ground blending, wall rules, side ownership | Subagent (Sonnet) | Done. Parallel differing walls 13 → 0, outward chapel floor 32 → 0 |
| Maze — no solid `2×2` walls anywhere (lattice generator) | Subagent (Sonnet) | **Approved by the user.** Specs and test band updated to ~41% density |
| Bug 3a — final pillar art | **Gemini (Nano Banana)** | **Not started — handed over by the user** |
| Bug 3b — pillar placement, wall matching, locked/open logic | Main agent | Code done with **placeholder art, not approved** |
| Browser verification | Main agent | Gates, archway and maze rendered headless; square cobble patches at wall ends fixed (dirt now continues around wall ends) |

### Handover to Gemini — Gateway Pillars
The user decided that the pillars assembled by Claude do not match the style of the other graphics, which were all made with Nano Banana. Gemini will create the final pillar art later.
- **Look rules, exact sizes, wall types per gate, and code entry points:** `ART_DIRECTION_SPEC.md` Section 5.1 (gate rules and art brief).
- **What was tried and why it was rejected:**
  1. One generic `gate_pillar.png` cut from the locked-gate art: clashes with the walls.
  2. Bars-only `gate_locked_v3.png` with pillars on the wall ends: the bars stopped short of the upper pillar, and approved art was changed without being asked. Reverted.
  3. The original pillars on vertical gates: the lower pillar looks like it stands on top of the wall.
  4. Pillars from `wall_*` end-piece frames (current placeholder): matches the walls and joins smoothly, but the style is not consistent with the rest.
- **No image files were changed or added** in this entry.
- **Open decision:** whether the pillar tiles of the two vertical gates become solid (1-tile passage) or the pillars move onto the wall ends (3-tile passage).

### Rules Established (now in the specs and `AGENTS.md`)
- Maze: no solid `2×2` walls anywhere, ~41% density.
- Floors: a path runs flush along a wall's long side; at a wall end with dirt beside it, the dirt continues around the end.
- Art: Nano Banana is the only source of final graphics; approved images are never changed without being asked; keep assets to a minimum; no characters in samples.
- Process: never open anything on the user's screen; push straight to `main` without waiting for the deploy; update this log after every iteration.

### Known Minor Issues
- Small uneven edges remain in a few spots where path, dirt, and a wall end meet.
- Statues along the main avenues stand in rather regular rows, most visibly in Zone 1 (raised with the user, no decision yet).

### Verification
- `npm run typecheck`: 0 errors · `npm test`: 12 files, 93/93 passing · `npm run build`: clean. Map and gates rendered headless with the real renderer; not play-tested.

---

## Entry 8 — 2026-12-19 · M2.5 Visual & Topology Fixes — Specs Updated, Implementation NOT Started (Session Interrupted)

### Status
The previous session ended (quota exhausted) right after launching two parallel tasks: open-gate/pillar PNG extraction and the map/core/test rebuild. **Neither left any output in the repository.** Only the spec updates landed.

| Work item | Status |
| :--- | :--- |
| Spec updates (`ART_DIRECTION`, `TECHNICAL`, `GAME_DESIGN`, `DATA_AND_BALANCE`, `IMPLEMENTATION_PLAN`) | Done |
| Bug 1 — feathered ground beneath 1×1 monuments | Not started |
| Bug 2 — shared 1-tile boundary walls + strict Courtyard side ownership | Not started |
| Bug 3 — `gate_open_h2/h3/v3.png`, `gate_pillar.png` and renderer swap | Not started |

### Findings in the Current Code (measured on `createGraveyardMap()`)
- **Bug 1:** `isPathBlobConnectedNeighbor` (`groundTransitions.ts`) treats every `WALL` as connected, including `smallStructure` monuments. **132** path tiles border a monument and lose their feathering there; `GraveyardRenderer` also still stamps split underlays beneath monuments.
- **Bug 2a:** **13** parallel side-by-side runs (`>= 2` tiles) of differing `wallVariant`s: 6 along the Courtyard perimeter, 7 along Zone ↔ Zone borders.
- **Bug 2b:** `resolveWallSplitUnderlay` has no side-ownership rule. **32** Courtyard perimeter wall tiles show `'chapel'` floor on their outward half (13 on the north wall, the rest on the west, east and south walls).
- **Bug 3:** None of the 4 PNGs exist. `GateTextureKey` only covers `gate_locked_*`, and `updateUnlockedZone` hides the whole gate sprite, so the stone pillars disappear on unlock.
- **Test gap:** The 77 passing tests do not cover these rules, so a green suite does not mean the fixes are in.

### Also Noted
- `GraveyardRenderer.ts` was last modified after Entry 7 was written. It registers a `'full'` `128×128` frame before the floor quadrants and stamps ground tiles with `'__BASE'`, so Phaser's `firstFrame` cannot collapse to a `64×64` quadrant. Entry 7 does not mention this.

### Verification (current working tree)
- `npm run typecheck`: **0 errors** · `npm test`: **12 files, 77/77 passing** · `npm run build`: **clean**. Not checked visually in a browser.

### Next Steps
1. Extract the 4 open-gate/pillar PNGs from the approved `gate_locked_*` sheets and present them for review (Rule #9).
2. Rebuild `groundTransitions.ts`, `mapLayout.ts` and `gateLayout.ts`, with tests asserting zero parallel differing-variant runs, zero outward `'chapel'` underlays, and feathering around monuments.
3. Rebuild `PreloadScene.ts` and `GraveyardRenderer.ts` for the new gate assets and monument ground, then verify in the browser.

---

## Entry 7 — 2026-12-19 · M2.5 Follow-Up Polish Complete — Courtyard ↔ Zone Transitions, Split Wall Underlays & Spacious Courtyard Layout

### What Changed
- **Courtyard ↔ Zone Gateway Thresholds & Edge Curbs (`docs/art-references/ref_courtyard_zone_transitions.jpg`):**
  - Integrated approved `512×128 px` 4-frame directional sheets `public/assets/tiles/tile_courtyard_threshold.png` and `public/assets/tiles/tile_courtyard_edge.png` into `PreloadScene.ts` (now loading **60** assets total: 34 single tiles + 13 tile spritesheets + 11 static sprites + 2 character sheets).
  - Stamped `tile_courtyard_edge` onto Courtyard perimeter gateway tiles (`getCourtyardEdgeDirections`) and `tile_courtyard_threshold` onto bordering Zone `ALLEY`/`GATE` tiles (`getCourtyardThresholdDirection`, prior to floor decals) inside `GraveyardRenderer`'s static chunks with zero extra runtime draw calls.
- **Split Quadrant Neighbor-Floor Underlays Beneath Transparent Walls & Wall-Flush Paths:**
  - Registered `64×64` sub-quadrant frames (`qTL`, `qTR`, `qBL`, `qBR`) on all 7 base ground textures in `GraveyardRenderer.ts` and consumed `resolveWallSplitUnderlay(map, x, y)` so opposite sides of separating walls carry their exact neighbor floor right up to the wall midline (fast-pathing uniform walls to a single full-tile draw).
  - Kept wall-adjacent `path` cobblestones running flush into walls via `computePathBlobIndex`.
- **Spacious Chapel Courtyard Layout (`src/data/mapLayout.ts` & `src/game/core/groundTransitions.ts`):**
  - Shifted the `8×6` Chapel Building north to `(44..51, 42..47)`, anchored the `3×3` Medallion Plaza at `(47..49, 50..52)` (spawn `(48, 51)`), spaced all 5 daytime stations cleanly (including `chapel_altar` at `(43..44, 52..53)`), and aligned Courtyard sandstone walkways flush with all 4 `N/E/S/W` gateway widths.
- **Clean From-Scratch Rebuilds & Verification:**
  - Rebuilt `src/game/scenes/PreloadScene.ts` and `src/game/map/GraveyardRenderer.ts` cleanly from scratch per Rule #8 and updated `ART_DIRECTION_SPEC.md` & `IMPLEMENTATION_PLAN.md`.
  - Verified **12 test files, 77/77 tests passing**, `0` TypeScript errors, `60/60` preloaded assets present on disk, and clean production PWA build.

---

## Entry 6 — 2026-12-19 · M2.5 Visual Polish Complete (100%) — Zone 1 Vine-Stone Walls, Multi-Tile Gates, Option B Courtyard & Organic Path Transitions

### What Changed
- **All 4 Final M2.5 Visual Polish Assets & Core Helpers Completed:**
  1. **Zone 1 Vine-Draped Parish Stone Wall (`wall_hedge.png`):** Replaced legacy bush-carpet top with weathered parish gothic stone coping, recessed irregular flagstone `2×2+` roofs, and ~50% ivy-draped ashlar masonry (`docs/art-references/ref_z1_vine_stone_wall.jpg`).
  2. **3-Variant Orientation-Aware Multi-Tile Locked Gates (`gate_locked_h2.png`, `gate_locked_h3.png`, `gate_locked_v3.png`):** Replaced and deleted legacy `public/assets/tiles/tile_gate_locked.png` with continuous multi-tile wrought-iron double-gate sprites anchored by carved stone end-pillars and zero curb under the bars, backed by pure `src/game/core/gateLayout.ts` + `tests/gateLayout.test.ts`.
  3. **Chapel Courtyard Flooring — Rustic Cloister Yard (Option B):** Integrated warm-brown cloister brickwork (`tile_chapel_floor.png`), 16-frame sandstone bordered station walkways (`tile_chapel_walkway.png`), flush `3×3` carved central plaza medallion (`chapel_medallion.png` at depth `1`), and flat iron drain / oak leaf cosmetics (`decal_courtyard_drain.png`, `decal_courtyard_leaves.png`).
  4. **Organic `path` ↔ `dirt` Ground Transitions (`tile_path_blob.png`):** Integrated the 47-frame 8-neighbor feathered cobblestone blob sheet stamped over continuous `tile_dirt_*` during static `32×32` chunk baking via `src/game/core/groundTransitions.ts` + `tests/groundTransitions.test.ts` (zero extra runtime draw calls).
- **Clean From-Scratch Renderer & Preloader Rebuilds:**
  - Rebuilt `src/game/scenes/PreloadScene.ts` (34 single tile images + 11 tile spritesheets + 11 static sprites + 2 animated character sheets; zero legacy `tile_gate_locked` references) and `src/game/map/GraveyardRenderer.ts` cleanly from scratch per Rule #8.
  - Verified full suite passing: **12 test files, 73/73 tests passing**, `0` TypeScript errors, and clean production PWA build.

---

## Entry 5 — 2026-12-19 · Milestone 3 — Day Phase Loop, Funerals, Tile Action Picker & Zone Unlocks

### What Changed
- **Pure Daytime Simulation Core (`src/game/core/`):**
  - Implemented `economy.ts` (Gold/Faith/Relic wallet, funeral payouts with rare tool multipliers, upfront plot-tier spending, Faith/Relic consecration), `dayLoop.ts` (`08:00`–`22:00` discrete clock, funeral duration hours, dusk detection, `canStartNight`, `2.5`-tile interaction proximity check), and `graves.ts` (immutable `DaySimulationState`, weighted Zone zombie archetype rolls, plot occupation, post-funeral consecration, and automatic sequential Zone `1 → 5` unlocks).
  - Added 17 new unit tests across `tests/economy.test.ts`, `tests/dayLoop.test.ts`, and `tests/graves.test.ts` (bringing suite total to 9 files / 60 passing tests).
- **Bridge & Preact UI (`src/bridge/`, `src/ui/`):**
  - Extended `HudSnapshot` (`isDusk`), `ActiveDialog` (`funeral`, `occupiedGrave`, action-aware `tilePicker`), and `GameIntent` (`PERFORM_FUNERAL`, `CONSECRATE_GRAVE`, `PLACE_DEFENSE`, `BEGIN_NIGHT`).
  - Built 1-step `FuneralDialog` (clock preview, payout, 3 plot tiers with unlock/gold gating, optional Relic consecration toggle), `OccupiedGraveDialog` (consecrated status, assigned undead archetype, Faith/Relic consecration), action-driven `TilePickerDialog` (Chapel Bell, station previews, locked gate progress, alley defenses), and dusk-ready HUD styling.
- **Phaser Scene & Map Renderer Integration (Rebuilt From Scratch):**
  - Rebuilt `src/game/map/GraveyardRenderer.ts` cleanly from scratch, preserving `32×32` `RenderTexture` chunk baking, 47-tile blob auto-tiling, and Y-sorted landmarks while adding `updatePlotVisual(plotId, plotTier, consecrated)` (`tile_grave_t1`/`t2`/`t3`/`consecrated`) and `resetAllPlots()`.
  - Rebuilt `src/game/scenes/GameplayScene.ts` cleanly from scratch with live `DaySimulationState`, `2.5`-tile proximity hover/click feedback (distinct in-range vs. muted out-of-range highlights), direct 1-step empty-plot funeral flow, occupied grave inspection/consecration, Chapel Bell / station / locked-gate / alley pickers, automatic gate unlocking on Zone completion, dusk notifications, and clean `START_NEW_RUN` reset.

---

## Entry 4 — 2026-12-19 · Hand-Crafted 47-Tile Walls, Single Wall Variant per Zone & Ground-Transition Specs (`d1945a8`)

### What Changed
- **Art Direction Grill & Archived Wall Reference Boards:**
  - Sampled and approved 5 hand-crafted hi-bit wall concept boards archived in `docs/art-references/`:
    - `ref_single_walls_z1.jpg`, `ref_single_walls_iron.jpg`, `ref_single_walls_z2_z5.jpg` (slim ~`50px`-wide coping & organic thorny hedge single walls, corners, and true 3/4 vertical/horizontal transparent iron barriers).
    - `ref_solid_2x2_z1_z3.jpg`, `ref_solid_2x2_z4_z5.jpg` (raised coping parapets enclosing recessed hand-painted flagstone/ivy/thicket roofs on `2×2+` solid bastions, plus irregular skull spacing on ossuary walls).
- **Rebuilt All 9 Wall Auto-Tile Spritesheets (`public/assets/tiles/wall_*.png`, `1024×768 px`):**
  - Replaced programmatically stretched wall-top strips with hand-crafted coping parapets, toroidally quilted recessed roofs, and authentic 3/4 wall elevations cropped directly from the approved boards.
  - Added companion `public/assets/tiles/wall_ossuary_wall_plain.png` (plain gothic stone arch bays, zero skulls) and pure helper `shouldUseOssuarySkullVariant(x, y)` in `src/game/core/wallAutoTile.ts` producing deterministic **irregular 1-tile and 2-tile plain-bay spacing** between ossuary skull alcoves.
  - Kept `wall_catacomb_wall` strictly skull-free dark basalt arcades.
- **Single Consistent Wall Variant per Zone & Same-Variant Auto-Tiling:**
  - Simplified `ZoneThemeConfig` (`src/data/zones.ts`) from `primaryWall`/`secondaryWall` mixing to a single cohesive `wallVariant` per Zone to eliminate sharp mid-wall material transitions:
    - **Chapel Courtyard Perimeter:** `stone_wall`
    - **Zone 1 (`Old Parish Yard`):** `hedge`
    - **Zone 2 (`East Orchard`):** `garden_wall`
    - **Zone 3 (`South Crypts`):** `crypt_wall`
    - **Zone 4 (`West Ossuary`):** `ossuary_wall` (+ `wall_ossuary_wall_plain`)
    - **Zone 5 (`Outer Catacombs`):** `catacomb_wall`
  - Rebuilt `src/data/mapLayout.ts` and `src/game/core/wallAutoTile.ts` cleanly from scratch so walls only auto-connect to adjacent structural walls sharing the **exact same `wallVariant`** (or `GATE` tiles), keeping area borders crisp.
- **Ground-Transition Spec & `15:00` Scheduled Sample Session:**
  - Codified **Organic Ground-Type Edge Transitions (`tile_path_*` ↔ `tile_dirt_*`)** across `ART_DIRECTION_SPEC.md`, `TECHNICAL_SPEC.md`, `GAME_DESIGN_SPEC.md`, and `IMPLEMENTATION_PLAN.md` to eliminate sharp 90° grid seams between cobblestones and mossy dirt.
  - Scheduled a one-shot task for `15:00` local time (post-quota reset) to generate 4 single-pass concept sample boards for user review:
    1. Horizontal + Vertical 3-Tile Continuous Locked Gates
    2. Chapel Courtyard Flooring — Option A (Dressed Cathedral Walkways + medallion + cosmetics)
    3. Chapel Courtyard Flooring — Option B (Rustic Cloister Yard with high-contrast station paths)
    4. Organic Ground-Type Edge Transitions (`path` ↔ `dirt`)

---

## Entry 3 — 2026-12-18 · M2.5 Hi-Bit Graphics Overhaul, Zone Maze Refactor & Desktop UI Scaling (`caa38c1`)

### What Changed
- **Zone Refactor & ~50% Maze Layout:**
  - Standardized terminology from `Section` → `Zone` across all specs, data (`src/data/zones.ts` replacing `sections.ts`), bridge, renderer, and tests.
  - Rebuilt `src/data/mapLayout.ts` with deterministic seeded (`mulberry32`) ~50% structural obstacle density per Zone, `2–3` tile cobblestone avenues (`path`) vs. overgrown mossy dirt (`dirt`), tactical dead-end alcoves, flat walkable decals, 1×1 cover structures, strict progressive BFS reachability (`unlockedZone = 1..5`), and `doesTileBlockProjectiles` / `isPointBlockedForProjectile`.
- **Art Direction Grill (Rounds 1 & 2) & Full Purpose-Made PNG Migration:**
  - Authored `ART_DIRECTION_SPEC.md` and archived 6 canonical reference sheets in `docs/art-references/`.
  - Replaced blocky `keeper_spritesheet.png` with the approved hi-bit `4×4` (`512×640 px`) transparent RGBA Gravekeeper sheet, added `zombie_shambler_spritesheet.png` (`512×640 px`, M4 ready) and `defense_spikes.png` (`128×128 px`), and produced all 37 `public/assets/tiles/*.png` assets (including warmer sandstone `tile_chapel_floor` contrasting against cold Zone cobblestones).
  - Deleted `src/game/assets/generateTerrainTextures.ts` (zero procedural terrain textures in production) and rebuilt `PreloadScene.ts`, `GameplayScene.ts`, and `GraveyardRenderer.ts` cleanly from scratch (zero synthetic ground shadows on static structures/props).
  - Implemented pure 47-tile 8-neighbor Blob Auto-Tiling (`src/game/core/wallAutoTile.ts` + `tests/wallAutoTile.test.ts`).
- **HUD Relocation & Desktop Responsive Scaling:**
  - Relocated HP (left) and Mana (right) bars in `HudOverlay.tsx` & `styles.css` to bottom-center directly above the action bar, matched to full action-bar width.
  - Added desktop-only `--u` viewport scaling (`~1.36×` at `1080p` 16:9, `~1.70×` at `1440p` 16:9 & `21:9` ultrawide, clamped at `2.15×` for 4K) while leaving mobile landscape untouched.
- **Process Rules Locked In:**
  - Codified **Rule #8 (Rebuild Modified Modules From Scratch)** and **Rule #9 (Mandatory Sample-and-Approve Gate for All New Graphics)** across `README.md`, `AGENTS.md`, and `ART_DIRECTION_SPEC.md`.
  - Updated `.gitignore` to ignore personal `.idea/` workspace state while preserving `.idea/runConfigurations/Run_GraveKeeper.xml`.

---

## Entry 2 — Milestones 1 & 2 Baseline (`2cdb0e4`)

- Built complete Vite + TypeScript + Phaser 3 + Preact + Vitest + `vite-plugin-pwa` scaffold.
- Implemented static balance data (`src/data/`), typed Preact ↔ Phaser bridge (`src/bridge/`), circle-vs-tile collision with wall sliding (`src/game/core/collision.ts`), unified Desktop + Mobile dual-stick input (`src/input/`), and mobile portrait rotate-lock overlay.
- Produced hi-res gothic landmark, station, lantern, and environmental prop PNGs (`chapel_building.png`, 5 `station_*.png`, `defense_lantern.png`, `prop_oak_tree.png`, `prop_cypress_tree.png`, `prop_boulder.png`).

---

## Entry 1 — Project Specification & Setup (`562b093`)

- Established Spec-Driven Development baseline (`README.md`, `GAME_DESIGN_SPEC.md`, `DATA_AND_BALANCE_SPEC.md`, `UI_AND_CONTROLS_SPEC.md`, `TECHNICAL_SPEC.md`, `IMPLEMENTATION_PLAN.md`, `IDEAS_TO_EXPLORE.md`, `DEV_SETUP.md`).

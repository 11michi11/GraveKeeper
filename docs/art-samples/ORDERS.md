# Nano Banana orders (2026-12-25)

All graphics the game still needs. Each order is one image: fulfill via Antigravity's `gk-art-fulfill` skill (paste `docs/art-samples/ART_RESUME.txt` into a fresh session), or attach the prepared files, paste the prompt into Gemini, and bring the result back. Every result goes through Sample-and-Approve (compare, place beside its real neighbours, your approval) before it enters the game. Paths are relative to `C:\Users\11mic\Desktop\Projekty\GraveKeeper\`.

**Single-session mode & status lifecycle:** Work `1–2` independent orders per fresh session using [ART_RESUME.txt](ART_RESUME.txt). Statuses move `Open` → `Sampled` → `Partial` (good cells kept, misses queued in `## Patch Sheet`) or `Approved` (archived to `docs/art-references/`) → `Integrated` (sliced into `public/assets/` with `npm run art:import -- <N>` and wired by Claude via `gk-art-brief` Part 2). The **Import recipe** in an order controls the slicing ([fields](../../scripts/art/README.md)).

**Suggested quota-safe rollout:** Pilot: **1 + 4** → Wave 2: **5 + 6** + **2 + 3** (all Integrated) → **Wall Redesign (Option A `128×160`, single-tile only, Order 12 Canceled): Pilot 16 (`stone_wall` + pillars) → 17–21 (remaining 5 wall families)** → Wave 3: **7** (gate) → Wave 4: **8 + 9 + 10** → Wave 5: **11**, plus 1 final **Patch Sheet** if any single cells missed.

| # | Image | Aspect | Key | Depends on | Status | Attempts | Candidate |
| :---: | :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| 1 | Item icons | `1:1` | `#00FFFF` | none | Integrated | 2 | docs/art-references/ref_item_icons_base.jpg + docs/art-references/ref_item_icons_row3_patch.jpg |
| 2 | Skill icons | `16:9` *(pad)* | `#FF00FF` | none | Integrated | 1 | docs/art-references/ref_skill_icons_base.jpg + docs/art-references/ref_wave2b_patch.jpg |
| 3 | Pickups and money | `3:2` | `#00FFFF` | none | Integrated | 1 | docs/art-references/ref_pickups_base.jpg + docs/art-references/ref_wave2b_patch.jpg |
| 4 | Ghoul | `4:5` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_zombie_ghoul_spritesheet.jpg |
| 5 | Blight Spitter | `4:5` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_zombie_blight_spitter_spritesheet.jpg |
| 6 | Dread Brute | `4:5` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_zombie_dread_brute_spritesheet.jpg |
| 7 | Standard graves `1x2` | `1:1` | `#FF00FF` | none | Integrated | 1 | docs/art-references/ref_graves_1x2.jpg |
| 8 | Large graves `2x2` | `16:9` *(pad)* | `#FF00FF` | Order 7 Approved | Integrated | 1 | docs/art-references/ref_graves_2x2.jpg |
| 9 | Keeper shooting | `4:5` | `#00FFFF` | none | Open | 0 | — |
| 10 | Keeper portrait | `2:3` | `#00FFFF` | none | Integrated | 1 | docs/art-references/ref_keeper_portrait.jpg |
| 11 | App icon | `1:1` | `opaque` | none | Integrated | 1 | docs/art-references/ref_app_icon.jpg |
| 12 | Vertical ivy, Zone 1 ([separate order](zone1-vertical-ivy/nano_banana_brief.md)) | `9:16` *(pad)* | `#FF00FF` | none | Canceled | 0 | Canceled — replaced by Order 17 |
| 13 | Skill effects: falling objects and impacts | `1:1` | `#FF00FF` | none | Partial | 1 | docs/art-references/ref_fx_falling_base.jpg |
| 14 | Skill effects: ground marks and rune ring | `3:2` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_fx_ground.jpg |
| 15 | Skill effects: the four older skills | `1:1` | `#FF00FF` | Order 13 Approved | Open | 0 | — |
| 16 | Option A Wall Pilot: stone_wall + pillars | `1:1` | `#FF00FF` | none | Integrated | 1 | docs/art-references/ref_option_a_stone_wall.jpg |
| 17 | Option A Wall: hedge (Zone 1 vine stone) | `1:1` | `#FF00FF` | Order 16 Approved | Integrated | 2 | docs/art-references/ref_option_a_hedge_wall.jpg |
| 18 | Option A Wall: garden_wall (Zone 2 brick) + pillar | `1:1` | `#FF00FF` | Order 16 Approved | Integrated | 1 | docs/art-references/ref_option_a_garden_wall.jpg |
| 19 | Option A Wall: crypt_wall (Zone 3 gothic) + pillar | `1:1` | `#FF00FF` | Order 16 Approved | Integrated | 1 | docs/art-references/ref_option_a_crypt_wall.jpg |
| 20 | Option A Wall: ossuary_wall (+ plain) + pillar | `1:1` | `#FF00FF` | Order 16 Approved | Integrated | 3 | docs/art-references/ref_option_a_ossuary_wall.jpg |
| 21 | Option A Wall: catacomb_wall (Zone 5 basalt) + pillar | `1:1` | `#FF00FF` | Order 16 Approved | Integrated | 1 | docs/art-references/ref_option_a_catacomb_wall.jpg |

---
## Order 1: Item icons

**Used for:** inventory grid, Blacksmith, Keeper Screen, Building Bar, potion buttons.
**Becomes:** 16 icons, `128x128 px` each, in `public/assets/ui/`

**Attach, in this order**
1. `public/assets/sprites/keeper_spritesheet.png` (the Keeper with his revolver: style and gun design)
2. `public/assets/sprites/station_blacksmith.png` (iron, wood and light of the Blacksmith)
3. `public/assets/sprites/defense_lantern.png` (the lantern post as it stands in the game)
4. `public/assets/sprites/defense_spikes.png` (the iron spikes as they lie in the game)

**Prompt (paste as is)**

```text
Draw one sheet of 16 inventory icons for a gothic graveyard game. Match the style of the attached game sprites.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: square canvas 2048x2048, a 4x4 grid of equal 512x512 cells (each is 128x128 at 4x enlargement). Guns and spades lie diagonally, business end towards the upper right.
Row 1: (1) plain steel revolver with a wooden grip, like the one in image 1; (2) blunderbuss, short, with a wide brass funnel muzzle; (3) heavy wooden crossbow with a loaded bolt; (4) plain old spade with a worn iron blade and wooden shaft.
Row 2: (1) silver-lined revolver, the gun of row 1 with bright engraved silver; (2) hellfire blunderbuss, the gun of row 1 in blackened iron with a dull ember glow in the muzzle; (3) sanctified crossbow, the crossbow of row 1 with pale gold fittings and a small cross; (4) blessed spade, a simple spade with a small pale-gold cross engraved in the blade and a prayer ribbon on the shaft.
Row 3: (1) gilded undertaker's shovel with a dull gold blade edge and a carved black shaft; (2) relic hunter's shovel, a tempered steel blade with small bone charms tied to the shaft; (3) pallbearer's grave-spade, long and heavy, with a black iron blade and a mourning band; (4) saint's reliquary spade, the most precious one, ivory shaft, gold fittings and a tiny glass reliquary at the neck.
Row 4: (1) round glass flask with dark red healing potion and a cork; (2) slim glass flask with deep blue mana potion and a cork; (3) the iron spike trap of image 4, seen at a slight angle; (4) the lantern post of image 3, shortened so the lit lantern is large.

Rules:
- One object per cell, centred, filling about 80% of the cell, nothing touching the cell edge.
- Every object must be recognisable at 44x44 px: strong silhouette, few details, clear light-dark contrast. It will stand on a very dark slot.
- All icons share one scale, outline weight and light direction, so they read as one set.
- No slot background, no border, no glow around the object unless named. No hands, no characters.
- The rare guns in row 2 keep the exact shape of the guns above them; only material and decoration change.

Background: one flat bright cyan (#00FFFF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** can you tell all 6 spades apart at a small size? Do the rare guns share the shape of the normal ones?

**Approved & archived:** `docs/art-references/ref_item_icons_base.jpg` (Rows 1, 2, 4; cyan `#00FFFF`) + `docs/art-references/ref_item_icons_row3_patch.jpg` (Row 3 replacement: patch `R1C1→R3C1`, `R1C2→R3C2`, `R2C1→R3C3`, `R2C2→R3C4`; magenta `#FF00FF`).
**Integration notes for Claude (`gk-art-brief` Part 2):** (1) Use flood-fill keying + chroma despill/dark-outline cleanup on both cyan (R1/R2/R4) and magenta (R3) sources to remove JPEG fringe; (2) scale Row 3 patched spades down ~6% inside their `128x128` cells to match `R1C4`/`R2C4` fill (~84%); (3) neutralize the faint light-blue sheen on `R3C4`'s tiny glass reliquary highlights to warm cream/pale gold; (4) preserve bright rim/ember readability on `R3C3` and `R2C2` during despill. (All 6 spades intentionally point blade lower-left.)
**Integrated 2026-12-25:** `public/assets/ui/icon_<id>.png`, hard alpha.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 1`)

```json
[
  {
    "source": "docs/art-references/ref_item_icons_base.jpg",
    "key": "cyan", "grid": [4, 4], "size": [128, 128],
    "out": "public/assets/ui/icon_{name}.png",
    "cells": [
      "revolver", "blunderbuss", "crossbow", "own_spade",
      "silver_revolver", "hellfire_blunderbuss", "sanctified_crossbow", "blessed_spade",
      null, null, null, null,
      "hp_potion", "mana_potion", "iron_spikes", "lantern_post"
    ],
    "keepColours": ["hp_potion", "mana_potion"]
  },
  {
    "source": "docs/art-references/ref_item_icons_row3_patch.jpg",
    "key": "magenta", "grid": [2, 2], "size": [128, 128], "scale": 0.94,
    "out": "public/assets/ui/icon_{name}.png",
    "cells": ["gilded_shovel", "relic_shovel", "pallbearer_spade", "saints_spade"],
    "tints": [{ "cell": "saints_spade", "area": [0.49, 0, 1, 0.527], "colour": [250, 236, 200] }]
  }
]
```

---
## Order 2: Skill icons

**Used for:** skill bar, Weapons Master, Chapel Altar, Keeper Screen. Now names.
**Becomes:** 10 icons, `128x128 px` each, in `public/assets/ui/`
**Pre-flight:** pad to a `16:9` blueprint (`5x2` grid) via `prepare_order.ps1` (`2560x1440`). Its cells are `512x720`; the art stays in the middle square of each cell, and the recipe's `scale` brings it back to full size. *(Optional quota saver: combine these 10 icons + Order 3's 6 pickups into one `4x4` `1:1` sheet.)*

**Attach, in this order**
1. `public/assets/sprites/keeper_spritesheet.png` (style and equipment of the Keeper)
2. `public/assets/sprites/station_chapel_altar.png` (holy light and gold)
3. `public/assets/sprites/station_weapons_master.png` (iron and leather)

**Prompt (paste as is)**

```text
Draw one sheet of 10 skill icons for a gothic graveyard game. The top row is martial (steel, gunsmoke, muted red), the bottom row is holy (pale gold, candle light, muted blue).

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: landscape canvas 2560x1440, a grid of 5 columns and 2 rows, each cell 512 wide and 720 high. Each icon stays inside the 512x512 square in the middle of its cell (128x128 at 4x enlargement); above and below it is only background.
Row 1: (1) Shovel Sweep: a spade with a wide curved swing trail; (2) Evade Roll: a wide-brimmed hat and coat tail in a round motion trail, no face; (3) Fan Volley: seven bullets spreading in a fan; (4) Gravebreaker Shot: one heavy bullet smashing through a headstone; (5) Lead Tempest: a circle of silver bullets raining down.
Row 2: (1) Sanctuary Ward: a round holy shield with a cross; (2) Hallowed Chains: glowing chains crossing over a circle; (3) Consecrated Bolt: a straight beam of pale gold light; (4) Lantern Flare: a breaking lantern with a ring of flames; (5) Divine Judgment: a pillar of dawn light striking the ground.

Rules:
- One object per cell, centred, filling about 80% of that square, nothing touching its edge.
- Every object must be recognisable at 44x44 px: strong silhouette, few details, clear light-dark contrast. It will stand on a very dark slot.
- All icons share one scale, outline weight and light direction, so they read as one set.
- No slot background, no border, no glow around the object unless named. No faces, no full characters.
- Motion trails and light are solid pixel shapes, not soft glows.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** do Lead Tempest and Fan Volley look different? Is Consecrated Bolt clearly a beam, and Divine Judgment a pillar?

**Attempt 1 (Sampled, 2026-12-26):** `docs/art-samples/candidates/order-2-attempt-1.jpg` (`1344x756`, `16:9`, `604898 bytes`, SHA-256 `E5FEB4EF32BFDCBD6B036081B67B8D07AE2F855F1BFFA5C35078B9593BAA45FB`). Pre-flight: `docs/art-samples/work/order-2/blueprint_square.png` (custom `2560x1440` `5x2` magenta grid with centered `420x420` dashed square safe-zones inside each `512x720` cell, attached with `keeper_spritesheet.png` + `station_chapel_altar.png`). Previews: `docs/art-samples/work/order-2/qa_sheet.png`, `docs/art-samples/work/order-2/import/compare.png`.
- **Automated checks:**
  - `qa_candidate.ps1`: `Input: 1344x756 (aspect 1.778), grid 5x2, key=magenta, mode=grid` | `Edge-touching warnings: none` *(note: `qa_sheet.png` squashes `512x720` cells to `128x128` vertically; judge aspect ratio & final crop from `import/compare.png`)*.
  - `npm run art:import -- 2 --try docs/art-samples/candidates/order-2-attempt-1.jpg`: `art:import PASS: candidate only, no game file was changed` (`0 FAIL`, `0 NOTE`, exit `0`). All 10 cells: `residue=0`. Output margins (`128x128`): Row 1 sits slightly low (`top 18..22, bottom 5..8, left 12..18, right 12..18`); Row 2 sits slightly high (`top 7..12, bottom 15..17, left 11..23, right 11..23`).
- **Honest cell-by-cell audit (`import/compare.png` + `44x44` thumbnails):**
  - `R1C1` `shovel_sweep`: **Pass.** Crisp spade + solid curved reddish-grey swing arc; clear at `44x44`. Tightest bottom margin (`5 px`).
  - `R1C2` `evade_roll`: **Pass (minor contrast note).** Hat + coat tail + swirl trail, no face or full character; dark coat/hat reads slightly dim on `#14151a` slot at `44x44`.
  - `R1C3` `fan_volley`: **Pass.** Exact 7 bullets fanning symmetrically from bottom-center; sharp V-fan silhouette at `44x44`.
  - `R1C4` `gravebreaker_shot`: **Pass.** Heavy bullet smashing cracked gothic headstone with solid smoke puff; clear at `44x44`.
  - `R1C5` `lead_tempest`: **Pass (minor prompt deviation).** Clearly distinct from `fan_volley` at `44x44`, though drawn as 8 parallel diagonal silver/brass bullets raining down rather than a literal circular ring.
  - `R2C1` `sanctuary_ward`: **Pass (minor prompt deviation).** Crisp gothic heater/pointed shield with cross (rather than round) matching Chapel Altar gold; strong at `44x44`.
  - `R2C2` `hallowed_chains`: **Pass (minor clip note).** Crossed chains over pale blue-gold ring, strong X-over-ring silhouette at `44x44`, zero magenta trapped in links; outermost corner links hit the dashed box (`left=23, right=24, top=70, bottom=86` in `269x378` raw cell) with tiny flat nibs.
  - `R2C3` `consecrated_bolt`: **Miss (box-cropped corners).** Reads clearly as a diagonal beam (distinct from `divine_judgment`'s vertical pillar at `44x44`), **but** both top-left (`left=23, top=70`) and bottom-right (`right=23, bottom=86`) ends are chopped into blunt flat right-angle box cuts where the model stopped at the blueprint's dashed safe-zone box.
  - `R2C4` `lantern_flare`: **Pass.** Breaking lantern + glass shards + solid jagged flame ring; clear at `44x44`. Magenta despill shifts raw neon yellow rays slightly warmer peach-orange (fits flame nicely).
  - `R2C5` `divine_judgment`: **Pass (minor flat-top note).** Vertical dawn pillar striking a gothic stone altar/pedestal with ground flare — unmistakably a vertical pillar vs `consecrated_bolt`'s diagonal beam at `44x44`. Flat horizontal cut at `top=70` reads cleanly as sky light.
- **Recommendation:** `9/10` (`90%`) clean/usable — recommend **Partial** (keep 9 cells, queue `consecrated_bolt` on `## Patch Sheet` without regenerating the sheet), or **Approve** if `consecrated_bolt`'s flat-cut beam ends are acceptable.

**Partial-approved & base archived (2026-12-26):** `docs/art-references/ref_skill_icons_base.jpg` (`1344x756`, `16:9`, magenta `#FF00FF`, SHA-256 `E5FEB4EF32BFDCBD6B036081B67B8D07AE2F855F1BFFA5C35078B9593BAA45FB`).
- **Good cells kept (9/10):** `R1C1` `shovel_sweep`, `R1C2` `evade_roll`, `R1C3` `fan_volley`, `R1C4` `gravebreaker_shot`, `R1C5` `lead_tempest`, `R2C1` `sanctuary_ward`, `R2C2` `hallowed_chains`, `R2C4` `lantern_flare`, `R2C5` `divine_judgment`.
- **Missed cell queued (1/10):** `R2C3` `consecrated_bolt` → queued as **Patch #1** in `## Patch Sheet` (redo on magenta `#FF00FF` with complete, tapered ends well inside the cell safe-zone, no flat box-cropped corners). Once Patch #1 is approved, turn the recipe below into a 2-part recipe (`ref_skill_icons_base.jpg` with `null` at `R2C3` + the approved patch sheet for `consecrated_bolt`).

**Approved & archived (2026-12-26):** `docs/art-references/ref_skill_icons_base.jpg` (9/10 cells, SHA-256 `E5FEB4EF32BFDCBD6B036081B67B8D07AE2F855F1BFFA5C35078B9593BAA45FB`) + `docs/art-references/ref_wave2b_patch.jpg` (Cell `C1` for `consecrated_bolt`, user-approved `"scale": 1.25`, SHA-256 `4FBB7B484FE8D238F30FC90E3C5201EABD9F931BC0298014F5E467C72ADC6037`).
**Integration notes for Claude (`gk-art-brief` Part 2):** Run `npm run art:import -- 2` to slice all 10 icons into `public/assets/ui/icon_<name>.png`, then wire skill icons across the skill bar, Weapons Master, Chapel Altar, and Keeper Screen per specs.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 2`)

```json
[
  {
    "source": "docs/art-references/ref_skill_icons_base.jpg",
    "key": "magenta", "grid": [5, 2], "size": [128, 128], "scale": 1.40625,
    "out": "public/assets/ui/icon_{name}.png",
    "cells": [
      "shovel_sweep", "evade_roll", "fan_volley", "gravebreaker_shot", "lead_tempest",
      "sanctuary_ward", "hallowed_chains", null, "lantern_flare", "divine_judgment"
    ]
  },
  {
    "source": "docs/art-references/ref_wave2b_patch.jpg",
    "key": "magenta", "grid": [2, 1], "size": [128, 128], "scale": 1.25,
    "out": "public/assets/ui/icon_{name}.png",
    "cells": ["consecrated_bolt", null]
  }
]
```

---
## Order 3: Pickups and money

**Used for:** loot on the ground at night, bile shots, and the resource bar. Now simple shapes drawn by code or CSS.
**Becomes:** 6 sprites, `64x64 px` each, in `public/assets/ui/`

**Attach, in this order**
1. `public/assets/sprites/station_sacrificial_altar.png` (the place where Relics are used)
2. `public/assets/sprites/zombie_shambler_spritesheet.png` (scale and style of the creatures that drop them)
3. `public/assets/tiles/tile_path_0.png` (the ground they lie on)

**Prompt (paste as is)**

```text
Draw one sheet of 6 small objects for a gothic graveyard game. They must be easy to see at night on the dark cobblestones of image 3.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: landscape canvas 1536x1024, a grid of 3 columns and 2 rows, each cell 512x512 (64x64 at 8x enlargement).
Row 1: (1) Relic: a small old bone-and-silver reliquary pendant; (2) Healing Soul: a small pale-green spirit flame; (3) rare item: a small iron-bound bundle in violet cloth with a gold seal.
Row 2: (1) Gold: a few old gold coins; (2) Faith: a small pale-gold prayer candle with a cross; (3) bile: a round blob of sickly green slime with a dark outline.

Rules:
- One object per cell, centred, filling about 80% of the cell, nothing touching the cell edge.
- Every object must be recognisable at 24x24 px: strong silhouette, few details, clear light-dark contrast. It will stand on a very dark slot.
- All icons share one scale, outline weight and light direction, so they read as one set.
- No slot background, no border, no glow around the object unless named. No hands, no characters.

Background: one flat bright cyan (#00FFFF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** does each one still read at 24 px on the ground picture?

**Attempt 1 (Sampled, 2026-12-26):** `docs/art-samples/candidates/order-3-attempt-1.jpg` (`1248x832`, `3:2`, `497844 bytes`, SHA-256 `B64DAFD6E7CE8341793537AA1AEA4B54F13298775EA12CEB8CB7A078655E6ED3`). Pre-flight: `docs/art-samples/work/order-3/blueprint.png` (`1536x1024` `3x2` cyan grid, attached with `station_sacrificial_altar.png` as image 1 and `tile_path_0.png` as image 3). Previews: `docs/art-samples/work/order-3/qa_sheet.png`, `docs/art-samples/work/order-3/import/compare.png`.
- **Automated checks:**
  - `qa_candidate.ps1`: `Input: 1248x832 (aspect 1.5), grid 3x2, key=cyan, mode=grid` | `Edge-touching warnings: none`.
  - `npm run art:import -- 3 --try docs/art-samples/candidates/order-3-attempt-1.jpg`: `art:import PASS: candidate only, no game file was changed` (`0 FAIL`, `0 NOTE`, exit `0`). All 6 cells: `residue=0`. Output margins (`64x64`): `10..22 px` on all sides.
- **Honest cell-by-cell audit (`qa_sheet.png` cobblestones + `import/compare.png`):**
  - `R1C1` `relic`: **Pass (minor `24 px` contrast note).** Strong bone-and-silver skull pendant raw and at `64x64`; at `24x24` on dark cobblestones the silver frame and thin chain links blend slightly into the grey stone.
  - `R1C2` `healing_soul`: **FAIL in `art:import` conversion (raw art is good).** In `qa_sheet.png`'s simple keyer the pale-green spirit flame looks sharp and legible at `24x24`, **but** `art:import`'s `cutOut()` cyan flood-fill + `band` despill + `cleanUp()` (`MIN_SPECK_PX=6`) ate away the upper aqua-mint flame tongue and rim (`srcM top=66` px raw vs `outM top=20` px in `64x64` — ~10 native px of flame height destroyed), leaving a chewed-up stub with detached dark outline specks.
  - `R1C3` `rare_item`: **Pass (minor `24 px` contrast note).** Crisp iron-bound violet cloth bundle with gold cross seal; reads well at `64x64`, slightly dark on cobblestones at `24x24` though the violet body and gold seal still stand out.
  - `R2C1` `gold`: **Pass.** Five old gold coins with cross emblems; crisp and clearly legible at `64x64` and `24x24` on cobblestones.
  - `R2C2` `faith`: **Pass.** Pale-gold prayer candle with gothic cross base and crisp flame; strongest `24x24` cobblestone silhouette.
  - `R2C3` `bile`: **Pass (minor outline softening).** Sickly green slime blob pops strongly at `64x64` and `24x24` on cobblestones; thin raw dark outline softened into mid-green after `0.1538x` area-downscale (`416→64`) + cyan despill.
- **Recommendation:** `5/6` (`83.3%`) clean/usable — recommend either **Partial** (keep 5 cells, queue `healing_soul` alone on `## Patch Sheet` using magenta `#FF00FF` so pale mint-green cannot collide with cyan) **or Approve** with a 0-quota keying fix for `healing_soul` during integration (protect pale green-cyan flame / `keepColours` in `scripts/art/convert.mjs`).

**Partial-approved & base archived (2026-12-26):** `docs/art-references/ref_pickups_base.jpg` (`1248x832`, `3:2`, cyan `#00FFFF`, SHA-256 `B64DAFD6E7CE8341793537AA1AEA4B54F13298775EA12CEB8CB7A078655E6ED3`).
- **Good cells kept (5/6):** `R1C1` `relic`, `R1C3` `rare_item`, `R2C1` `gold`, `R2C2` `faith`, `R2C3` `bile`.
- **Missed cell queued (1/6):** `R1C2` `healing_soul` → queued as **Patch #2** in `## Patch Sheet` (redo on **magenta `#FF00FF`**, not cyan, so `art:import`'s keying/despill preserves the full pale-green spirit flame). Once Patch #2 is approved, turn the recipe below into a 2-part recipe (`ref_pickups_base.jpg` with `null` at `R1C2` + the approved magenta patch sheet for `healing_soul`).

**Approved & archived (2026-12-26):** `docs/art-references/ref_pickups_base.jpg` (5/6 cells, SHA-256 `B64DAFD6E7CE8341793537AA1AEA4B54F13298775EA12CEB8CB7A078655E6ED3`) + `docs/art-references/ref_wave2b_patch.jpg` (Cell `C2` for `healing_soul`, user-approved `"scale": 1.45`, SHA-256 `4FBB7B484FE8D238F30FC90E3C5201EABD9F931BC0298014F5E467C72ADC6037`).
**Integration notes for Claude (`gk-art-brief` Part 2):** Run `npm run art:import -- 3` to slice all 6 sprites into `public/assets/ui/icon_<name>.png`, then wire ground loot pickups, bile projectile, and HUD resource bar money icons per specs.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 3`)

```json
[
  {
    "source": "docs/art-references/ref_pickups_base.jpg",
    "key": "cyan", "grid": [3, 2], "size": [64, 64],
    "out": "public/assets/ui/icon_{name}.png",
    "cells": ["relic", null, "rare_item", "gold", "faith", "bile"],
    "ground": "public/assets/tiles/tile_path_0.png"
  },
  {
    "source": "docs/art-references/ref_wave2b_patch.jpg",
    "key": "magenta", "grid": [2, 1], "size": [64, 64], "scale": 1.45,
    "out": "public/assets/ui/icon_{name}.png",
    "cells": [null, "healing_soul"],
    "ground": "public/assets/tiles/tile_path_0.png"
  }
]
```

---
## Order 4: Ghoul walking sheet

**Used for:** the Ghoul at night.
**Becomes:** `public/assets/sprites/zombie_ghoul_spritesheet.png`, `512x640 px`

**Attach, in this order** *(positive references only — do not attach the Keeper)*
1. `public/assets/sprites/zombie_shambler_spritesheet.png` (the approved Shambler: style, layout, scale and poses to follow; upscale 4x in pre-flight)
2. `docs/art-references/ref_zombie_shambler_spritesheet.jpg` (its approved reference picture)
3. *(prepared `4x4` `4:5` magenta blueprint grid from `prepare_order.ps1`)*

**Prompt (paste as is)**

```text
Draw a walking sprite sheet for a new undead enemy, the Ghoul, in the same style and layout as the Shambler in image 1. A fast hunter: low, crouched, predatory sprint, lean gaunt limbs with long claws, ragged dark-ash cloth wraps, sickly pale skin, pale eyes.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: portrait canvas 2048x2560, a 4x4 grid of equal cells, each 512x640 (this is 128x160 at 4x enlargement).
Row 1: walking towards the viewer (down). Row 2: walking left. Row 3: walking right. Row 4: walking away (up, back view).
Columns in every row: 1 standing, 2 left foot forward, 3 passing, 4 right foot forward.

Rules:
- Same character, height, proportions, clothes and colours in all 16 cells.
- Feet stand on the same line in every cell, body centred, at least 6 px (native) free on every side. Nothing cut off.
- Rows 2 and 3 show the same poses facing opposite ways. The walk must read as a loop.
- Pallid, desaturated skin and cloth, so the creature stands out from dark soil and never resembles a dark-coated human.
- One creature per cell. No weapons unless named, no blood splashes, no effects around it.
- It is lower than the Shambler: crouched, about 80% of its height in the cell.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** feet on one line in all rows, same height everywhere, silhouette recognisable at thumbnail size next to the Shambler, no pink fringe.

**Approved & archived:** `docs/art-references/ref_zombie_ghoul_spritesheet.jpg` (`864x1152`, `3:4` JPEG; magenta `#FF00FF`).
**Integration notes for Claude (`gk-art-brief` Part 2):** (1) Run flood-fill magenta keying + aggressive chroma despill and `#14151a` dark-outline cleanup to strip purple JPEG fringe against dark soil tiles; (2) preserve aspect without horizontal stretch by padding each `216x288` (`3:4`) cell by ~7 px transparent margin left and right (to `230x288`, exact `4:5`) before scaling to `128x160` (also widens tight `5.9 px` side margins); (3) swap `R3C2` and `R3C4` when slicing so Row 3 (right) mirrors Row 2 (left) column-for-column; (4) keep feet aligned on one baseline across all 16 cells (and optionally dampen the ~10 px crouch bob on `R1C3`/`R4C3` only if needed in-game).
**Integrated 2026-12-25:** all notes applied, feet on row 152 of 160 in every cell; the crouch bob was kept.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 4`)

```json
[
  {
    "source": "docs/art-references/ref_zombie_ghoul_spritesheet.jpg",
    "key": "magenta", "grid": [4, 4], "size": [128, 160], "feetRow": 152,
    "swap": [["R3C2", "R3C4"]],
    "sheet": "public/assets/sprites/zombie_ghoul_spritesheet.png",
    "ground": "public/assets/tiles/tile_dirt_0.png",
    "beside": "public/assets/sprites/zombie_shambler_spritesheet.png", "frameMs": 99
  }
]
```

---
## Order 5: Blight Spitter walking sheet

**Used for:** the Blight Spitter at night. Now a tinted, scaled Shambler.
**Becomes:** `public/assets/sprites/zombie_blight_spitter_spritesheet.png`, `512x640 px`

**Attach, in this order** *(positive references only — do not attach the Keeper)*
1. `public/assets/sprites/zombie_shambler_spritesheet.png` (the approved Shambler: style, layout, scale and poses to follow; upscale 4x in pre-flight)
2. `docs/art-references/ref_zombie_shambler_spritesheet.jpg` (its approved reference picture)
3. *(prepared `4x4` `4:5` magenta blueprint grid from `prepare_order.ps1`)*

**Prompt (paste as is)**

```text
Draw a walking sprite sheet for a new undead enemy, the Blight Spitter, in the same style and layout as the Shambler in image 1. A stooped, bloated undead in a torn robe with toxic-green pustules on back and throat and a swollen green jaw. It spits bile from a distance.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: portrait canvas 2048x2560, a 4x4 grid of equal cells, each 512x640 (this is 128x160 at 4x enlargement).
Row 1: walking towards the viewer (down). Row 2: walking left. Row 3: walking right. Row 4: walking away (up, back view).
Columns in every row: 1 standing, 2 left foot forward, 3 passing, 4 right foot forward.

Rules:
- Same character, height, proportions, clothes and colours in all 16 cells.
- Feet stand on the same line in every cell, body centred, at least 6 px (native) free on every side. Nothing cut off.
- Rows 2 and 3 show the same poses facing opposite ways. The walk must read as a loop.
- Pallid, desaturated skin and cloth, so the creature stands out from dark soil and never resembles a dark-coated human.
- One creature per cell. No weapons unless named, no blood splashes, no effects around it.
- Toxic green only on the pustules and jaw, as solid pixel highlights, visible from all four sides.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** feet on one line in all rows, same height everywhere, silhouette recognisable at thumbnail size next to the Shambler, no pink fringe.

**Attempt 1 (Rejected, 2026-12-25):** `docs/art-samples/candidates/order-5-attempt-1.jpg` (`864x1152`, `3:4`). Technically clean (`qa_candidate.ps1`: `none` edge warnings, raw feet spread 0–1 px; `art:import --try`: `PASS`, 0 `FAIL`, 0 `NOTE`, 0 magenta/pink fringe; heights `124–126 px`, margins `L/R=14..30`, `T=26..28`, `B=8`; R2/R3 mirror IoU `92.9–97.4%`). **Rejected because:** (1) design cloned the Shambler (same trenchcoat, vest, balding hair, upright-leaning posture, width `74–78 px` vs Shambler `70–73 px`) with green pustules added rather than a distinct slimy, bloated, blight-dripping undead; (2) weak walk cycle — R1 `C2/C3/C4` lift the same leg, R2/R3 `C2` and `C4` are near-duplicates (`2.5%` / `2.0%` silhouette diff), and arms barely/never swing in any row.

**Attempt 2 fix (prompt & blueprint):**
- **Blueprint:** `docs/art-samples/work/order-5-v2/blueprint_spitter_v2.png` (`1920x2560`, `4x4`, magenta), squat/wide dashed safe-zone box `X=28..452`, `Y=148..595` (`106x112 native px`, feet baseline `93.0%`). At `scale: 0.70`, this yields roughly `74–78 px` tall × `68–74 px` wide at desktop zoom `1.0` (bloated and distinct without towering over the `84 px` Keeper).
- **Attach ONLY 2 positive refs:** (1) `public/assets/sprites/zombie_shambler_spritesheet.png` (pixel-art style, outline weight, palette discipline, 4-row order ONLY) + (2) `blueprint_spitter_v2.png`. Do **NOT** attach `order-5-attempt-1.jpg` or `ref_zombie_shambler_spritesheet.jpg`.
- **Prompt changes:** explicitly forbid copying the Shambler's trenchcoat, lapels, vest, hair, or upright posture. Describe a **massively bloated, hunched, slimy undead in a ragged burial shroud / tattered robe**, glistening wet skin, dense clusters of toxic-green blight pustules across back/shoulders/throat, swollen dripping jaw, and **solid-pixel dripping blight slime** clinging to chin, chest, forearms, and torn robe hem (no detached ground puddles or floating droplets), visible on all 4 views. Enforce **unmistakable alternating left/right leg stride AND opposite arm swing** across all 4 rows (`C2` and `C4` clearly opposite strides, never duplicates).

**Attempt 2 (Sampled, 2026-12-25):** `docs/art-samples/candidates/order-5-attempt-2.jpg` (`864x1152`, `3:4`). Previews: `docs/art-samples/work/order-5-v2/qa_sheet.png`, `docs/art-samples/work/order-5/import/compare.png`, `docs/art-samples/work/order-5/import/walk.gif`, `docs/art-samples/work/order-5-v2/r2_vs_r3_mirror.png`, `docs/art-samples/work/true_scale_lineup_v2.png`.
- **Automated checks:** `qa_candidate.ps1`: `Edge-touching warnings: none`, raw feet baseline Y range R1 `152..153` (`1 px`), R2 `152..154` (`2 px`), R3 `152..155` (`3 px`), R4 `152..153` (`1 px`). `npm run art:import -- 5 --try docs/art-samples/candidates/order-5-attempt-2.jpg`: `art:import PASS: candidate only, no game file was changed` (`0 FAIL`, `0 NOTE`, exit `0`). Chroma: `residue(>13)=0 px`, `softPinkFringe(>35)=0 px`.
- **Measurements:** placed heights `134..137 px` (R1 `135..137`, R2 `134..136`, R3 `134..136`, R4 `136`), widths R1 `104`, R2 `92..99`, R3 `91..92`, R4 `103..104`, min margins `L=12, R=12, T=15, B=8`, raw feet spread R1 `1.7`, R2 `1.7`, R3 `1.7`, R4 `0.0 px`, raw top `16.7..19.4 px`. R2 vs `flipX(R3)` IoU: `C1 98.50%`, `C2 88.99%`, `C3 97.50%`, `C4 96.43%` (cross-check `R2C2` vs `flipX(R3C4)` `90.59%`, `R2C4` vs `flipX(R3C2)` **`97.77%`**). `C2↔C4` silhouette diff: R1 `3.85%`, R2 `11.30%`, R3 `3.21%`, R4 `6.00%` (`C1↔C3`: R1 `11.55%`, R2 `18.27%`, R3 `18.17%`, R4 `8.56%`).
- **Visual audit & flaws:** Design fix **succeeded** (distinct bloated, hunched undead in ragged burial shroud, wet grey-green skin, dense toxic-green pustules visible on all 4 rows including Row 4 back, clinging bile strands, zero detached puddles, zero Shambler trenchcoat/vest/hair). Remaining flaws: (1) **`R3C2` duplicated `flipX(R2C4)`** (`97.77%` IoU) instead of mirroring `R2C2` (`88.99%`), collapsing R3 `C2↔C4` diff to `3.21%` vs R2 `11.30%` *(optional 0-quota fix on user approval: overwrite R3 with `flipX(R2)` during import)*; (2) **scale overshoot vs blueprint** — sprite filled `134..137 px` tall instead of the `112 px` squat box, so at `scale 0.70` it measures `74x96 px` front / `70x94 px` left (taller than the `84 px` Keeper; `~0.58–0.62` would stay at or under Keeper height while remaining wide); (3) **walk cycle weakness** — Row 1 `C2↔C4` diff is only `3.85%` (arms barely move in R1/R4), and in R2 both `C2` and `C4` place the far leg forward/near leg back (only the arms strongly alternate in R2; R4 alternates feet `6.00%`).

**Approved & archived (2026-12-25):** `docs/art-references/ref_zombie_blight_spitter_spritesheet.jpg` (`864x1152`, `3:4` JPEG; magenta `#FF00FF`; lossless archive of Attempt 2, SHA-256 `71FD4EED71EE75626024E003752950278BDE83E689B89F2F10C33DE84DB520D4`). Both fixes below were explicitly approved by the user for integration.
**Integration notes for Claude (`gk-art-brief` Part 2):**
1. **Deterministic `R3 = flipX(R2)` mirror fix (user-approved):** Add recipe support for mirroring a row horizontally (e.g., `"mirrorRow": [[2, 3]]` or equivalent in `scripts/art/convert.mjs`, `scripts/art/import.mjs`, `scripts/art/README.md`, and `tests/artConvert.test.ts` — verify Orders 1 and 4 remain byte-identical), and enable it in Order 5's import recipe so Row 3 (`R3C1..R3C4`) is generated from `flipX(Row 2)` (`R2C1..R2C4`) after keying/placement (restoring `100.00%` mirror IoU and Row 2's `11.30%` `C2↔C4` arm swing instead of `R3C2` duplicating `flipX(R2C4)`). Preview verified at `docs/art-samples/work/order-5-v2/walk_r3_fixed.gif`.
2. **Scale adjustment to `0.60` (user-approved, reduced from `0.70`):** Because Attempt 2 filled `134..137 px` native height instead of `112 px`, render at **`scale: 0.60`** in `zombieView.ts` (no tint), yielding **`63x82 px` front / `60x80 px` left** at desktop zoom `1.0` (wider than Keeper `48x84` and Shambler `34x64` without towering over the `84 px` Keeper; preview verified at `docs/art-samples/work/true_scale_lineup_v2_approved.png`).
3. Update specs first, then update `blight_spitter` hitbox (`ZOMBIE_HITBOX_BOUNDS`), collision radius (`collisionRadiusPx`), ground shadow, and HP bar (`barWidth`, `headOffsetY`) in code to match the `0.60` visual size.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 5`)

```json
[
  {
    "source": "docs/art-references/ref_zombie_blight_spitter_spritesheet.jpg",
    "key": "magenta", "grid": [4, 4], "size": [128, 160], "feetRow": 152,
    "sheet": "public/assets/sprites/zombie_blight_spitter_spritesheet.png", "mirrorRows": [[2, 3]],
    "ground": "public/assets/tiles/tile_dirt_0.png",
    "beside": "public/assets/sprites/zombie_shambler_spritesheet.png", "frameMs": 150
  }
]
```

---
## Order 6: Dread Brute walking sheet

**Used for:** the Dread Brute at night. Now a tinted, scaled Shambler.
**Becomes:** `public/assets/sprites/zombie_dread_brute_spritesheet.png`, `512x640 px`

**Attach, in this order** *(positive references only — do not attach the Keeper)*
1. `public/assets/sprites/zombie_shambler_spritesheet.png` (the approved Shambler: style, layout, scale and poses to follow; upscale 4x in pre-flight)
2. `docs/art-references/ref_zombie_shambler_spritesheet.jpg` (its approved reference picture)
3. *(prepared `4x4` `4:5` magenta blueprint grid from `prepare_order.ps1`)*

**Prompt (paste as is)**

```text
Draw a walking sprite sheet for a new undead enemy, the Dread Brute, in the same style and layout as the Shambler in image 1. A towering, broad juggernaut in grave armour: rusted iron shoulder plates, broken chains, a cracked piece of grave slab on its back, heavy plodding steps.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: portrait canvas 2048x2560, a 4x4 grid of equal cells, each 512x640 (this is 128x160 at 4x enlargement).
Row 1: walking towards the viewer (down). Row 2: walking left. Row 3: walking right. Row 4: walking away (up, back view).
Columns in every row: 1 standing, 2 left foot forward, 3 passing, 4 right foot forward.

Rules:
- Same character, height, proportions, clothes and colours in all 16 cells.
- Feet stand on the same line in every cell, body centred, at least 6 px (native) free on every side. Nothing cut off.
- Rows 2 and 3 show the same poses facing opposite ways. The walk must read as a loop.
- Pallid, desaturated skin and cloth, so the creature stands out from dark soil and never resembles a dark-coated human.
- One creature per cell. No weapons unless named, no blood splashes, no effects around it.
- It is much broader than the Shambler and fills the cell height, but arms and armour stay inside the cell.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** feet on one line in all rows, same height everywhere, silhouette recognisable at thumbnail size next to the Shambler, no pink fringe.

**Attempt 1 (Rejected, 2026-12-25):** `docs/art-samples/candidates/order-6-attempt-1.jpg` (`864x1152`, `3:4`). Technically clean (`qa_candidate.ps1`: `none` edge warnings, raw feet spread 0–2 px; `art:import --try`: `PASS`, 0 `FAIL`, 0 `NOTE`, 0 magenta/pink fringe; heights `133–136 px`, widths R1 `94–98 px` / R4 `96–97 px`, margins `L/R=15..28`, `T=16..19`, `B=8`). Strong armour/chains/grave-slab design praised by user. **Rejected for targeted Attempt 2 polish because:** (1) the cracked stone tombstone on its back is **not visible when facing front (Row 1)**; (2) `R3C2` duplicated `R3C4`/`flip(R2C4)` instead of mirroring `R2C2` (IoU `83.5%` vs `R2C2`, `97.3%` vs `R2C4`; `R3C2`–`R3C4` silhouette diff `4.2%` vs `R2C2`–`R2C4` `10.0%`), losing Row 2's full arm alternation; (3) minor hanging wrist chain drift across frames (`R1C1` both wrists, `C2`/`C4` viewer-left, `C3` viewer-right; `R4C2` viewer-right vs others viewer-left) and slight grave-slab tilt shift in `R4C3`.

**Attempt 2 fix (prompt & blueprint):**
- **Blueprint:** `docs/art-samples/work/order-6-v2/blueprint_brute_v2.png` (`1920x2560`, `4x4`, magenta), tall/broad dashed safe-zone box `X=30..450`, `Y=36..595` (`105x140 native px`, feet baseline `93.0%`, ~`9 native px` raw / `12 native px` placed headroom above the tombstone crest).
- **Attach 3 positive refs (in order):** (1) `public/assets/sprites/zombie_shambler_spritesheet.png` (style/palette/4-row layout anchor), (2) `docs/art-samples/candidates/order-6-attempt-1.jpg` (approved heavy rusted pauldrons, broken chains, and cracked stone grave slab design to keep), and (3) `blueprint_brute_v2.png`. Do **NOT** attach `ref_zombie_shambler_spritesheet.jpg`.
- **Prompt changes:** preserve Attempt 1's armour/chains/slab design and apply 3 fixes: (a) **raise the cracked stone grave slab** on its back slightly so its weathered arched top clearly rises behind the shoulders and head in **Row 1 (front view)** too, staying strictly inside the top dashed box margin (`>= 8 native px` headroom); (b) enforce strict column-for-column horizontal mirroring between Row 2 and Row 3 so **`R3C2` mirrors `R2C2`** (preserving Row 2's full alternating arm swing); (c) keep hanging wrist chains consistent on both wrists or the same side across all frames.

**Attempt 2 (Sampled, 2026-12-25):** `docs/art-samples/candidates/order-6-attempt-2.jpg` (`864x1152`, `3:4`). Previews: `docs/art-samples/work/order-6-v2/qa_sheet.png`, `docs/art-samples/work/order-6/import/compare.png`, `docs/art-samples/work/order-6/import/walk.gif`, `docs/art-samples/work/order-6-v2/r2_vs_r3_mirror.png`, `docs/art-samples/work/true_scale_lineup_v2.png`.
- **Automated checks:** `qa_candidate.ps1`: `Edge-touching warnings: none`, raw feet baseline Y range R1 `153..154` (`1 px`), R2 `154..155` (`1 px`), R3 `153..155` (`2 px`), R4 `153..153` (`0 px`). `npm run art:import -- 6 --try docs/art-samples/candidates/order-6-attempt-2.jpg`: `art:import PASS: candidate only, no game file was changed` (`0 FAIL`, `0 NOTE`, exit `0`). Chroma: `residue(>13)=0 px`, `softPinkFringe(>35)=0 px`.
- **Measurements:** placed heights `134..143 px` (R1 `142..143`, R2 `135..136`, R3 `135..136`, R4 `134..135`), widths R1 `94..98`, R2 `82..90`, R3 `82..86`, R4 `96..98`, min margins `L=15, R=14, T=9, B=8`, raw feet spread R1 `0.0`, R2 `0.6`, R3 `0.6`, R4 `0.6 px`, raw top R1 `11.7..12.2 px` / R2–R4 `19.4 px`. R2 vs `flipX(R3)` IoU: `C1 97.98%`, `C2 90.11%`, `C3 95.71%`, `C4 96.40%` (cross-check `R2C2` vs `flipX(R3C4)` `90.23%`, `R2C4` vs `flipX(R3C2)` **`96.31%`**). `C2↔C4` silhouette diff: R1 `3.96%`, R2 `10.02%`, R3 `4.00%`, R4 `3.84%` (`C1↔C3`: R1 `13.09%`, R2 `18.91%`, R3 `18.46%`, R4 `7.70%`). At `scale 0.80`: `78x115 px` front / `72x108 px` left.
- **Visual audit & flaws:** Fixes 1 & 3 mostly **succeeded**: Attempt 1's armour/pauldrons/chains/slab kept intact; arched cracked stone slab now clearly rises behind head/shoulders in **all 4 Row 1 frames** (`T=9..10 px`, `>= 8 native px` headroom); Row 4 slab tilt is consistent across all 4 frames; dangling wrist chains appear consistently on **both wrists** in all R1 and R4 frames. Remaining flaws: (1) **`R3C2` still duplicated `flipX(R2C4)`** (`96.31%` IoU) instead of mirroring `R2C2` (`90.11%`), collapsing R3 `C2↔C4` diff to `4.00%` vs R2 `10.02%`; (2) minor side-profile wrist-chain drift in `R3C3` (extra dangling chain strand vs `R2C3`/`R3C1,C2,C4`) *(both flaws 1 & 2 can be fixed with 0 quota if user approves overwriting R3 with `flipX(R2)` during import)*; (3) Row 1 slab arches `~7–8 px` higher (`142..143 px`) than Rows 2–4 (`134..136 px`) and sits upright/centered in R1 vs diagonally tilted in R4; (4) subtle `C2↔C4` diffs in R1 (`3.96%`) and R4 (`3.84%`), though R4 alternates feet cleanly and R2 has strong arm swing (`10.02%`).

**Approved & archived (2026-12-25):** `docs/art-references/ref_zombie_dread_brute_spritesheet.jpg` (`864x1152`, `3:4` JPEG; magenta `#FF00FF`; lossless archive of Attempt 2, SHA-256 `90CC11C1722F1ED08B55D4EE68542A564EE799AA78C40370A84D288554AFFBC6`). User approved Attempt 2 with the deterministic Row 3 mirror fix below.
**Integration notes for Claude (`gk-art-brief` Part 2):**
1. **Deterministic `R3 = flipX(R2)` mirror fix (user-approved):** Enable the same `import.mjs` row-mirroring recipe option as Order 5 so Row 3 (`R3C1..R3C4`) is generated from `flipX(Row 2)` (`R2C1..R2C4`) after keying/placement — restoring `100.00%` mirror IoU, preserving Row 2's `10.02%` `C2↔C4` arm swing (fixing `R3C2` duplicating `flipX(R2C4)`), and removing the stray dangling wrist chain in `R3C3`. Preview verified at `docs/art-samples/work/order-6-v2/walk_r3_fixed.gif`.
2. Render at **`scale: 0.80`** in `zombieView.ts` (no tint; **`78x115 px` front / `72x108 px` left** at desktop zoom `1.0`; preview verified at `docs/art-samples/work/true_scale_lineup_v2_approved.png`).
3. Update specs first, then update `dread_brute` hitbox (`ZOMBIE_HITBOX_BOUNDS`), collision radius (`DREAD_BRUTE_COLLISION_RADIUS_PX`), ground shadow, and HP bar (`barWidth`, `headOffsetY`) in code so hitboxes and collisions match the `0.80` visual size. Also check corridor clearance and the open item on wall-top shooting clearance.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 6`)

```json
[
  {
    "source": "docs/art-references/ref_zombie_dread_brute_spritesheet.jpg",
    "key": "magenta", "grid": [4, 4], "size": [128, 160], "feetRow": 152,
    "sheet": "public/assets/sprites/zombie_dread_brute_spritesheet.png", "mirrorRows": [[2, 3]],
    "ground": "public/assets/tiles/tile_dirt_0.png",
    "beside": "public/assets/sprites/zombie_shambler_spritesheet.png", "frameMs": 183
  }
]
```

---
## Order 7: Standard graves 1x2

**Used for:** the normal grave, 1 square wide and 2 long. Now enlarged `1x1` art; tiers 4 and 5 use tier 3.
**Becomes:** 7 images, `128x256 px` each, in `public/assets/tiles/`

**Attach, in this order**
1. `docs/art-references/ref_graves_spikes_decals.jpg` (the approved graves: style and steps between tiers)
2. `public/assets/tiles/tile_path_0.png` (the ground beside the graves)
3. `docs/art-references/ref_option_b_unified_walls.jpg` (the walls near the graves; the stone must fit, the shape must differ)

**Prompt (paste as is)**

```text
Draw seven graves of the same size, each one square wide and two squares long, seen from the 3/4 top-down view of the game. They extend the approved graves in image 1 to a longer shape; do not stretch those.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: square canvas 2048x2048, a grid of 4 columns and 2 rows, each cell 512 wide and 1024 high (128x256 at 4x enlargement).
Top row, left to right: (1) empty plot: open rectangular grave pit with a low stone border and fresh dark earth inside; (2) Earth Grave: the same border with a full earth mound and a wooden cross at the head; (3) Stone Headstone: grass inside the border and an arched headstone at the head; (4) Stone Tomb: a closed stone slab with a small gothic gable at the head.
Bottom row, left to right: (1) Reinforced Crypt: the tomb with heavy iron bands and corner bolts across the slab and a barred gable; (2) Hallowed Vault: the richest grave, pale stone, dull gold inlay and a small carved angel at the head; (3) Consecrated Grave: a stone tomb with a lit candle in the gable and a warm golden sacred sign glowing on the slab; (4) nothing, only background.

Rules:
- All graves have exactly the same outer footprint and position in their cell; only the content changes. The head is at the top.
- The grave fills its cell except for about 6 px (native) of background on the left and right and about 4 px (native) at the top and bottom. Gables and crosses rise inside that space. Nothing touches the cell edge.
- Graves become richer from tier to tier, but keep one stone colour family. Stone blocks have the same size as in image 1.
- They must read as free-standing graves, never as a piece of wall.
- No grass or earth outside the stone border. No characters, no zombies.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** same footprint in every cell, tiers 4 and 5 clearly better than tier 3, stone blocks the same size as in the approved picture.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 7`)

```json
[
  {
    "source": "docs/art-references/ref_graves_1x2.jpg",
    "key": "magenta", "grid": [4, 2], "size": [128, 256],
    "out": "public/assets/tiles/tile_grave_1x2_{name}.png",
    "cells": ["empty", "t1", "t2", "t3", "t4", "t5", "consecrated", null],
    "ground": "public/assets/tiles/tile_path_0.png"
  }
]
```

**Attempt 1 QA (2026-12-26):** Generated solo using 3 `ImagePaths` (`ref_graves_spikes_decals.jpg`, `ref_option_b_unified_walls.jpg`, `blueprint.png`; `tile_path_0.png` dropped due to `generate_image` `maxItems: 3` limit). Hit 1 HTTP 503 capacity error (no image produced, not counted as an attempt), waited 60s via `schedule`, succeeded on retry 1.
- **Automated checks:**
  - `qa_candidate.ps1`: `Input: 1024x1024 (aspect 1), grid 4x2, key=magenta, mode=grid`, `Edge-touching warnings: none`.
  - `npm run art:import -- 7 --try docs/art-samples/candidates/order-7-attempt-1.jpg`: **PASS** (0 `FAIL`, 0 `NOTE`; `Compare: docs/art-samples/work/order-7/import/compare.png`).
- **Footprint & margins (native `128x256` px, sharp threshold > 48 from `#FF00FF`):**
  - `R1C1 (empty)`: `L=9.0, R=9.0, T=81.0, B=13.5` (W=`110.0`, body@75%Y W=`109.5`)
  - `R1C2 (t1)`: `L=9.0, R=9.0, T=28.0, B=13.5` (W=`110.0`, body@75%Y W=`109.5`)
  - `R1C3 (t2)`: `L=9.0, R=9.0, T=24.5, B=13.5` (W=`110.0`, body@75%Y W=`109.5`)
  - `R1C4 (t3)`: `L=9.5, R=9.5, T=17.0, B=13.5` (W=`109.0`, body@75%Y W=`107.5`)
  - `R2C1 (t4)`: `L=9.5, R=9.5, T=17.0, B=13.5` (W=`109.0`, body@75%Y W=`109.0`)
  - `R2C2 (t5)`: `L=9.5, R=9.5, T=17.0, B=14.0` (W=`109.0`, body@75%Y W=`105.0`)
  - `R2C3 (consecrated)`: `L=9.5, R=9.5, T=16.5, B=14.5` (W=`109.0`, body@75%Y W=`107.5`)
  - `R2C4`: **EMPTY (`0 px`)**
- **Visual QA (raw, `qa_sheet.png`, `compare.png`):**
  - **Footprint & position:** Tightly locked across all 7 cells — left/right margins match within `0.5 px` native (`9.0–9.5 px`), bottom baseline within `1.0 px` (`13.5–14.5 px`), and gothic gables align within `0.5 px`.
  - **Tier progression:** Very clear progression across all 7 plots: `empty` (deep earth pit) → `t1` (mound + tilted wooden cross) → `t2` (grass + arched headstone) → `t3` (closed stone tomb + gothic trefoil gable) → `t4` (heavy riveted iron bands, corner bolts, barred gable) → `t5` (pale stone, dull gold filigree inlay, decorative frieze, praying angel) + `consecrated` (stone tomb + lit candle in gable + glowing golden diamond sign). Tiers 4 and 5 are unmistakably richer than tier 3.
  - **Style & cohesion:** Stone block scale, palette, weathering, moss, crisp dark outlines, and upper-left lighting match `ref_graves_spikes_decals.jpg`. Reads clearly as free-standing graves (never walls), zero grass/earth outside borders, zero characters/zombies, zero blueprint grid residue.
  - **Minor flaws to review:** (1) Output is `1024x1024` rather than `2048x2048` (exact `1:1`, `2x` native `128x256`). (2) Side/bottom margins (`9.0–9.5 px` / `13.5–14.5 px` native) are slightly wider than the prompt's ~6 px / ~4 px (safe breathing room, no clipping). (3) `t5`'s lower plinth steps slightly inward at 75% Y (`105 px` wide vs `109–109.5 px`), though its flared foot matches `t3`/`t4`/`consecrated`. (4) `t5` uses bright pale cream-grey stone as requested — check in-game contrast beside dark paths/walls. (5) `qa_sheet.png` quick preview shows faint magenta outline fringe from JPEG, completely stripped in `art:import`'s `compare.png`.
- **Recommendation:** **Approve** (archives to `docs/art-references/ref_graves_1x2.jpg` and unblocks Order 8).
- **Approved & archived:** `docs/art-references/ref_graves_1x2.jpg`
- **Integrated (2026-12-26):** no recipe changes; all 7 pictures are used by the `1x2` graves. Tier 5 looked at beside Zone 5 walls by day and at night. Large `2x2` graves keep the enlarged older art (tiers 4 and 5 show tier 3) until Order 8.
- **Integration notes for Claude (`gk-art-brief` Part 2):**
  1. Run `npm run art:import -- 7` (recipe already points to `docs/art-references/ref_graves_1x2.jpg`, dry-run passed with 0 `FAIL`, 0 `NOTE`) to slice all 7 `128x256` tiles (`tile_grave_1x2_{empty,t1,t2,t3,t4,t5,consecrated}.png`).
  2. Wire `1x2` standard graves and unlock distinct tier 4 (`t4`) and tier 5 (`t5`) visuals replacing the enlarged `1x1` / tier-3 fallbacks.
  3. Check `t5` (Hallowed Vault) pale cream-grey stone contrast in-game beside dark paths and Zone 5 walls; adjust only if needed in code/slice without editing `docs/art-references/ref_graves_1x2.jpg`.

---
## Order 8: Large graves 2x2

**Used for:** the big landmark graves, 2 by 2 squares. Now enlarged `1x1` art.
**Becomes:** 7 images, `256x256 px` each, in `public/assets/tiles/`
**Pre-flight:** pad to a `16:9` blueprint (`4x2` grid) via `prepare_order.ps1` (`2048x1152`). Its cells are `512x576`; the art stays in the middle square of each cell, and the recipe's `scale` brings it back to full size. **Depends on:** Order 7 `Approved`.

**Attach, in this order**
1. `docs/art-references/ref_graves_spikes_decals.jpg` (the approved graves: style and steps between tiers)
2. `public/assets/tiles/tile_path_0.png` (the ground beside the graves)
3. `docs/art-references/ref_option_b_unified_walls.jpg` (the walls near the graves; the stone must fit, the shape must differ)
4. `docs/art-references/ref_graves_1x2.jpg` (the approved result of Order 7 — same graves in standard size)

**Prompt (paste as is)**

```text
Draw the seven graves of image 4 as large family graves, two squares wide and two squares long, in the same style, materials and tier steps. Design them for the wide shape (double slab, wider gable); do not stretch the narrow ones.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: landscape canvas 2048x1152, a grid of 4 columns and 2 rows, each cell 512 wide and 576 high. Each grave stays inside the 512x512 square in the middle of its cell (256x256 at 2x enlargement); above and below it is only background.
Top row, left to right: (1) empty plot: open rectangular grave pit with a low stone border and fresh dark earth inside; (2) Earth Grave: the same border with a full earth mound and a wooden cross at the head; (3) Stone Headstone: grass inside the border and an arched headstone at the head; (4) Stone Tomb: a closed stone slab with a small gothic gable at the head.
Bottom row, left to right: (1) Reinforced Crypt: the tomb with heavy iron bands and corner bolts across the slab and a barred gable; (2) Hallowed Vault: the richest grave, pale stone, dull gold inlay and a small carved angel at the head; (3) Consecrated Grave: a stone tomb with a lit candle in the gable and a warm golden sacred sign glowing on the slab; (4) nothing, only background.

Rules:
- All graves have exactly the same outer footprint and position in their cell; only the content changes. The head is at the top.
- The grave fills the middle square of its cell except for about 6 px (native) of background on every side. Gables and crosses rise inside that space. Nothing touches the edge of the square.
- Graves become richer from tier to tier, but keep one stone colour family. Stone blocks have the same size as in image 1.
- They must read as free-standing graves, never as a piece of wall.
- No grass or earth outside the stone border. No characters, no zombies.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** same footprint in every cell, tiers 4 and 5 clearly better than tier 3, stone blocks the same size as in the approved picture. Compare with Order 7.

**Attempt 1 QA (2026-12-26):**
- **Candidate:** `docs/art-samples/candidates/order-8-attempt-1.jpg` (`1344x756`, exact `16:9`, `1,592,765` bytes)
- **Automated checks:** `qa_candidate.ps1` (`grid`, magenta, `Edge-touching warnings: none`); `npm run art:import -- 8 --try` **PASS** (zero `FAIL`/`NOTE` lines; clean dark outlines on `tile_path_0.png` with no magenta halo in `compare.png` — note `qa_sheet.png`'s crude preview keyer shows faint purple fringe and squashes cells vertically, whereas `compare.png` shows the real `1:1` game output).
- **Raw cell measurements (`4x2`, cells `336x378`, non-magenta `dist(#FF00FF) > 60`):** `R1C1` `258x233` (`L/R/T/B 39/39/121/24`), `R1C2` `258x311` (`39/39/44/23`), `R1C3` `258x328` (`39/39/26/24`), `R1C4` `258x330` (`39/39/24/24`), `R2C1` `257x332` (`40/39/24/22`), `R2C2` `258x333` (`39/39/23/22`), `R2C3` `256x331` (`40/40/24/23`), `R2C4` **EMPTY (`0 px`)**. Footprint spread across all 7 graves: width `256..258` (`delta 2 px`), baseline `maxY` `353..355` (`delta 2 px`).
- **Actual `256x256` output margins (`convert.mjs`, `scale: 1.125`):** `empty` `L30/T77/R30/B2`, `t1` `L30/T18/R30/B2`, `t2` `L30/T5/R30/B2`, `t3` `L30/T3/R30/B2`, `t4` `L30/T2/R30/B1`, `t5` `L30/T2/R30/B2`, `consecrated` `L30/T2/R30/B2`. Zero clipping; dead-center horizontal symmetry (`L30/R30` on all 7).
- **Honest visual QA:** True wide `2x2` family grave designs (double-tablet headstone in `t2`, twin lancet arches & double slab in `t3`, wide barred arch gable in `t4`, angel niche flanked by gold lancets & double filigree slab in `t5`, glowing sacred rune & candle in `consecrated`). Matches Order 7 (`ref_graves_1x2.jpg`) and `ref_graves_spikes_decals.jpg` in stone block scale, outline weight, palette, and tier steps (`t4`/`t5` clearly richer than `t3`). Zero grid lines/dashed boxes leaked, reads as free-standing graves. **Minor notes:** (1) `t1` wooden cross is slightly slim relative to the wide square mound (matches Order 7 faithfully); (2) `t4` uses one broad iron-strapped slab rather than visibly twin slabs; (3) `t5` pale cream-ivory limestone contrasts strongly with grey stone tiers (intentional, matching Order 7 `R2C2`); (4) finished `256x256` sprites sit `196 px` wide (`30 px` side margins) while `t3..consecrated` leave only `1–3 px` top/bottom margin at `scale: 1.125` (no clipping, tight vertical fit).
- **Approved & archived:** `docs/art-references/ref_graves_2x2.jpg`
- **Integrated (2026-12-26):** no recipe changes; all 7 pictures are used by the `2x2` graves. Tier 5 looked at beside `1x2` graves and Zone 5 walls by day and at night.
- **Integration notes for Claude (`gk-art-brief` Part 2):**
  1. Run `npm run art:import -- 8` (recipe points to `docs/art-references/ref_graves_2x2.jpg`, `"scale": 1.125`, dry-run passed with 0 `FAIL`, 0 `NOTE`) to slice all 7 `256x256` tiles (`public/assets/tiles/tile_grave_2x2_{empty,t1,t2,t3,t4,t5,consecrated}.png`).
  2. Wire `2x2` landmark graves to use the dedicated `tile_grave_2x2_*` textures across all tiers/states (replacing enlarged `1x1` art and tier-3 fallbacks for tiers 4 & 5).
  3. Check `2x2` grave alignment beside `1x2` graves, stone paths, and zone walls — including `t5` (Hallowed Vault) pale cream-ivory stone contrast by day and at night — without modifying `docs/art-references/ref_graves_2x2.jpg`.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 8`)

```json
[
  {
    "source": "docs/art-references/ref_graves_2x2.jpg",
    "key": "magenta", "grid": [4, 2], "size": [256, 256], "scale": 1.125,
    "out": "public/assets/tiles/tile_grave_2x2_{name}.png",
    "cells": ["empty", "t1", "t2", "t3", "t4", "t5", "consecrated", null],
    "ground": "public/assets/tiles/tile_path_0.png"
  }
]
```

---
## Order 9: Keeper shooting

**Used for:** the Keeper while firing. Now the walking sheet is used.
**Becomes:** `public/assets/sprites/keeper_shoot_spritesheet.png`, `512x640 px`

**Attach, in this order**
1. `public/assets/sprites/keeper_spritesheet.png` (the approved Keeper: copy face, clothes, size and position exactly)
2. `docs/art-references/ref_keeper_spritesheet.jpg` (the approved reference picture)

**Prompt (paste as is)**

```text
Draw a shooting sprite sheet for the character in image 1. It is the same man with the same clothes, hat, crimson scarf, belt lantern and revolver.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: portrait canvas 2048x2560, a 4x4 grid of equal cells, each 512x640 (128x160 at 4x enlargement).
Row 1: aiming towards the viewer (down). Row 2: aiming left. Row 3: aiming right. Row 4: aiming away (up, back view).
Columns in every row: 1 arm raised and aiming, 2 the shot with slight recoil, 3 strongest recoil with the hand pushed up, 4 returning to aim.

Rules:
- Revolver arm stretched out at chest height in the firing direction; the muzzle is at the same height in all 4 frames of a row, except for the recoil.
- Feet, body height and position in the cell match image 1 exactly, so switching between both sheets does not jump.
- No muzzle flash, no smoke, no bullet: the game adds them. Coat and scarf may swing slightly.

Background: one flat bright cyan (#00FFFF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** lay it over the walking sheet: hat and feet must not jump. The gun must stay in the same hand.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 9`)

```json
[
  {
    "source": "docs/art-references/ref_keeper_shoot_spritesheet.jpg",
    "key": "cyan", "grid": [4, 4], "size": [128, 160], "feetRow": 152,
    "sheet": "public/assets/sprites/keeper_shoot_spritesheet.png",
    "ground": "public/assets/tiles/tile_dirt_0.png",
    "beside": "public/assets/sprites/keeper_spritesheet.png", "frameMs": 120
  }
]
```

---
## Order 10: Keeper portrait

**Used for:** the Keeper Screen. Now the enlarged walking sprite.
**Becomes:** `public/assets/ui/keeper_portrait.png`, `256x384 px`

**Attach, in this order**
1. `public/assets/sprites/keeper_spritesheet.png` (the approved Keeper)
2. `docs/art-references/ref_keeper_spritesheet.jpg` (the approved reference picture)
3. `public/assets/sprites/sprite_keeper.png` (the original standing Keeper)

**Prompt (paste as is)**

```text
Draw one full-body portrait of the character in image 1 for an equipment screen: standing, facing the viewer, revolver in one hand, spade in the other.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: portrait canvas 1024x1536, one figure (256x384 at 4x enlargement).
The figure is centred, the whole body from hat to boots is visible, with about 5% free space on every side.

Rules:
- Same face, wide-brimmed hat with brass band, charcoal greatcoat, crimson scarf and lit brass belt lantern as in image 1, with more detail because it is larger.
- Calm, resolute stance. No scenery, no other characters.

Background: one flat bright cyan (#00FFFF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** is he clearly the same man as in the game? Spade and gun not cut off?

**Import recipe** (not part of the prompt; used by `npm run art:import -- 10`)

```json
[
  {
    "source": "docs/art-references/ref_keeper_portrait.jpg",
    "key": "cyan", "grid": [1, 1], "size": [256, 384],
    "out": "public/assets/ui/{name}.png",
    "cells": ["keeper_portrait"]
  }
]
```

**Attempt 1 QA (2026-12-26):** Generated solo using 3 `ImagePaths` (`keeper_spritesheet.png`, `sprite_keeper.png` upscaled `4x`, `blueprint.png`; `ref_keeper_spritesheet.jpg` dropped due to `generate_image` `maxItems: 3` limit and its magenta `#FF00FF` background risking chroma bleed against cyan `#00FFFF`). Succeeded on first call (no 503).
- **Automated checks:**
  - `qa_candidate.ps1`: `Input: 832x1248 (aspect 0.667), grid 1x1, key=cyan, mode=single`, `Edge-touching warnings: none`.
  - `npm run art:import -- 10 --try docs/art-samples/candidates/order-10-attempt-1.jpg`: **PASS** (0 `FAIL`, 0 `NOTE`; `Compare: docs/art-samples/work/order-10/import/compare.png`).
- **Margins (native `256x384` px, sharp threshold > 48 from `#00FFFF`):**
  - `raw=[53..778, 52..1223]` inside `832x1248`
  - `L=16.3 px (6.4%)`, `R=16.3 px (6.4%)`, `T=16.0 px (4.2%)`, `B=7.4 px (1.9%)`
- **Visual QA (raw, `qa_sheet.png`, `compare.png`):**
  - **Likeness & details:** Strongly matches the in-game Keeper (`keeper_spritesheet.png` / `sprite_keeper.png`) — same stern face, wide-brimmed hat with dull brass band, charcoal double-breasted greatcoat with caped shoulders and leather collar clasp, crimson scarf, dark gloves, laced brown boots, and glowing brass belt lantern at his right hip.
  - **Composition & keying:** Whole body head-to-boots visible in a calm, resolute stance, revolver cleanly held in right hand (viewer's left) and iron spade in left hand (viewer's right). Nothing clipped, zero scenery/ground/cast shadow, zero blueprint border residue. Cyan `#00FFFF` keys out cleanly in `compare.png` including interior gaps (between boots, under arms, revolver trigger guard, spade shaft gap) with crisp dark outlines and zero cyan halo.
  - **Minor flaws to review:** (1) Output is `832x1248` rather than `1024x1536` (exact `2:3` ratio `0.667`, `3.25x` native `256x384`). (2) Bottom margin (`1.9%` / `7.4 px` native) is tighter than the requested ~5% (`T=4.2%`, `L/R=6.4%`); figure sits slightly low with viewer-right boot stepped lower in a subtle 3/4 stance, though nothing clips or touches the edge. (3) Minor higher-res detail variations vs. `sprite_keeper.png` (slightly fuller crimson scarf drape, collar clasp positioned slightly lower on the cape).
- **Recommendation:** **Approve** (archives to `docs/art-references/ref_keeper_portrait.jpg`; tight `1.9%` bottom margin can be padded vertically in UI/recipe if ever desired without regenerating).
- **Approved & archived:** `docs/art-references/ref_keeper_portrait.jpg`
- **Integrated (2026-12-26):** no recipe changes; shown on the Keeper Screen on all QA screen sizes, no extra padding needed.
- **Integration notes for Claude (`gk-art-brief` Part 2):**
  1. Run `npm run art:import -- 10` (recipe already points to `docs/art-references/ref_keeper_portrait.jpg`, dry-run passed with 0 `FAIL`, 0 `NOTE`) to write `public/assets/ui/keeper_portrait.png` (`256x384`).
  2. Wire `keeper_portrait.png` into the Keeper Screen, replacing the enlarged walking sprite.
  3. Verify bottom breathing room in the Keeper Screen layout (bottom margin in the image is `1.9%` / `7.4 px` native); pad in CSS/layout if needed without editing `docs/art-references/ref_keeper_portrait.jpg`.

---
## Order 11: App icon

**Used for:** the icon on the phone home screen. Now made from the Chapel medallion.
**Becomes:** `pwa-icon-192.png`, `pwa-icon-512.png`, `pwa-icon-maskable-512.png`

**Attach, in this order**
1. `public/assets/sprites/keeper_spritesheet.png` (the Keeper: hat, scarf and lantern)
2. `public/assets/tiles/tile_grave_t2.png` (headstone style)
3. `public/pwa-icon-512.png` (the current stand-in, only to show the size)

**Prompt (paste as is)**

```text
Draw an app icon for a gothic graveyard game: a headstone with a spade leaning on it and a lit brass lantern in front, with a strip of crimson cloth on the spade, under a cold blue-grey night sky.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: square canvas 1024x1024, one picture, filled to all four edges (512x512 at 2x enlargement).
All important parts lie inside the middle circle with 80% of the width, because phones cut the corners off.

Rules:
- Readable at 48x48 px: three large shapes, strong contrast, the warm lantern as the only bright spot.
- No magenta anywhere.
- No letters, no frame, no rounded corners.

Background: the dark night sky described above, opaque to every edge. No text, no numbers, no labels.
```

**Check in the result:** shrink it to thumb size: are headstone, spade and lantern still clear?

**Attempt 1 QA (2026-12-26):**
- **Candidate:** `docs/art-samples/candidates/order-11-attempt-1.jpg` (`1024x1024`, exact `1:1`)
- **Automated checks:** `qa_candidate.ps1` (`single`, `key=none`; `EDGE WARN: 1 (2044 edge px)` is expected for a full-bleed opaque `512x512` preview); `npm run art:import -- 11 --try` **PASS** (generated `compare-1.png`, `compare-2.png`, `compare-3.png`). Magenta-like pixel count: **`0`**. All 4 borders and corners opaque (`minA=255`): top sky `avg (24.2,28.1,39.2)`, bottom earth `avg (23.8,26.2,30.3)`, left/right `avg (28.6,35.5,45.8)` / `(27.5,34.0,44.1)`, corners `TL (25.5,28.5,40.1)` `TR (24.0,27.8,39.0)` `BL (20.4,23.4,30.4)` `BR (20.2,23.2,30.2)` — zero white/transparent corners, zero frame or rounded corners.
- **Honest visual QA:** Strong composition, lighting, and atmosphere — warm golden-amber brass lantern is the sole bright spot against cold dark blue-grey night sky with subtle fog and distant dead-tree silhouettes; zero text, borders, characters, or Chapel medallion leakage. **Flaws / notes to review in Mode B:** (1) **80% maskable safe-zone overhang** (`docs/art-samples/work/order-11/safezone_check.png`): while everything fits cleanly inside the **100% full-diameter circular crop**, the upper-left and upper-right headstone shoulders, the lower-right plinth corner, the bottom tip of the spade blade, and the very bottom edge of the lantern base poke slightly **outside the 80% center circle** (a tight Android maskable safe-zone crop would nick them). (2) **`48x48` px legibility:** headstone and warm glowing lantern are unmistakably readable and the crimson cloth shows as a small red accent, though the dark steel spade blade blends somewhat into the shadow behind it at `48x48` px. (3) Shading/resolution is slightly smoother and finer than the chunky `128x128` `tile_grave_t2.png` reference (good look for a `512x512` icon, minor craft-scale mismatch if strict chunky pixels are preferred).
- **Approved & archived:** `docs/art-references/ref_app_icon.jpg`
- **Integrated (2026-12-26):** no recipe changes; the three icons replace the medallion placeholder. The round Android crop nicks the spade tip and the stone's shoulders, as approved.
- **Integration notes for Claude (`gk-art-brief` Part 2):**
  1. Run `npm run art:import -- 11` (recipe points to `docs/art-references/ref_app_icon.jpg`; dry-run passed with 0 `FAIL`, 0 `NOTE`) to write `public/pwa-icon-192.png`, `public/pwa-icon-512.png`, and `public/pwa-icon-maskable-512.png`.
  2. Verify PWA manifest (`vite.config.ts` / generated manifest) and `index.html` icon links serve the updated icons cleanly; do not alter `docs/art-references/ref_app_icon.jpg` (user approved Attempt 1 as-is, noting minor overhang outside the strict 80% safe circle while fitting cleanly inside a 100% circular crop).

**Import recipe** (not part of the prompt; used by `npm run art:import -- 11`)

```json
[
  {
    "source": "docs/art-references/ref_app_icon.jpg",
    "key": "none", "grid": [1, 1], "size": [192, 192],
    "out": "public/pwa-icon-{name}.png", "cells": ["192"]
  },
  {
    "source": "docs/art-references/ref_app_icon.jpg",
    "key": "none", "grid": [1, 1], "size": [512, 512],
    "out": "public/pwa-icon-{name}.png", "cells": ["512"]
  },
  {
    "source": "docs/art-references/ref_app_icon.jpg",
    "key": "none", "grid": [1, 1], "size": [512, 512],
    "out": "public/pwa-icon-{name}.png", "cells": ["maskable-512"]
  }
]
```

---

## Order 12: Vertical ivy, Zone 1

**Canceled (2026-12-26):** Superseded by **Order 17** (`wall_hedge`, Option A `128×160` single-tile wall redesign with slim `36 px` vine-draped vertical walls). Do NOT generate this strip.

The full order is in [zone1-vertical-ivy/nano_banana_brief.md](zone1-vertical-ivy/nano_banana_brief.md), with its attachments in the same folder. **Pre-flight:** pad `source_strip.png` (`512x2048`, `1:4`) onto a native `9:16` magenta canvas via `prepare_order.ps1 -PadSource` before sending, so Nano Banana does not crop the wall ends. The recipe only cuts the strip into its 4 frames for the check and for later work; it changes nothing in the game.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 12`)

```json
[
  {
    "source": "docs/art-references/ref_zone1_vertical_ivy.jpg",
    "key": "magenta", "grid": [1, 4], "size": [128, 128], "scale": 2.25,
    "out": "docs/art-samples/zone1-vertical-ivy/frames/{name}.png",
    "cells": ["far_end", "middle_a", "middle_b", "near_end"],
    "touchesEdge": ["far_end", "middle_a", "middle_b", "near_end"]
  }
]
```

---

## Order 13: Skill effects: falling objects and impacts

**Used for:** the six aimed skills at night. Code moves, turns and fades the pieces.
**Becomes:** 16 sprites, `128x128 px` each, in `public/assets/fx/`

**Attach, in this order**
1. `public/assets/sprites/defense_lantern.png` (the lantern: iron, glass and flame colours)
2. `public/assets/sprites/station_chapel_altar.png` (holy light and gold)
3. *(prepared `4x4` `1:1` magenta blueprint grid from `prepare_order.ps1`)*

**Prompt (paste as is)**

```text
Draw one sheet of 16 spell effect pieces for a gothic graveyard game, seen from the same slightly raised view as the attached game sprites. Objects fall from the sky and hit the ground.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028) on solid objects, hard edges, light from the upper left. Light, fire, smoke and sparks are solid pixel shapes in 3 to 4 flat tones, bright core to darker rim, without a dark outline. No blur, no soft glow, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: square canvas 2048x2048, a 4x4 grid of equal 512x512 cells (each is 128x128 at 4x enlargement).
Row 1, objects falling straight down, upright, centred: (1) a heavy pale-blue ghostly iron chain, vertical, with a sharp iron spike at its lower end; (2) a burning brass graveyard lantern, flames streaming upwards behind it; (3) one silver bullet, nose down, with a short straight steel-white streak above it; (4) a slim spear of pale gold light, point down.
Row 2, the matching impacts on the ground, each a burst that opens upwards and to the sides from the lower middle of the cell: (1) stone splinters and pale-blue sparks around an iron spike stuck in the ground; (2) broken lantern glass, brass pieces and a splash of orange fire; (3) a small puff of grey dust with two or three silver sparks; (4) a crown of pale gold light shards.
Row 3: (1) a loop of the same pale-blue chain lying around an invisible standing body, seen slightly from above, open in the middle; (2), (3) and (4) three animation frames of one low ground flame, orange with a pale yellow core, same base and width, different tongues.
Row 4: (1) one large heavy lead bullet flying to the right, glowing orange at the back; (2) a burst of grey stone splinters and dust flying to the left; (3) one round puff of grey gunsmoke; (4) a horizontal beam of pale gold light, white core, uneven flickering edges, that touches the left and right cell edges.

Rules:
- One piece per cell, centred, filling about 80% of the cell and not touching the cell edge. Only the beam in row 4, cell 4 reaches the left and right edges, and its two ends match, so copies can be joined into one long beam.
- Every piece must be recognisable at 48x48 px on dark cobblestones at night: strong silhouette, few details, clear contrast.
- Pieces of one spell share the same colours: chains pale blue and iron, lantern orange and brass, bullets silver and grey, holy light pale gold.
- No ground, no characters, no hands.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells and in the holes inside the art. No pink or violet in the art. No cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** do the falling objects and their impacts clearly belong together? Do the three flames stand on the same base? Do two copies of the beam join without a seam?

**Integration notes for Claude:** the `beam` cell touches its edges on purpose (`touchesEdge`). The pillar of Divine Judgment is the beam turned upright and enlarged.

**Attempt 1 QA (2026-12-26):** `docs/art-samples/candidates/order-13-attempt-1.jpg` (`1024x1024`, `1:1`, flat magenta `#FF00FF`, zero grid lines; QA previews in `docs/art-samples/work/order-13/`).
- `art:import -- 13 --try`: **`FAIL (6)`** — `chain_fall` (`R1C1`), `lantern_fall` (`R1C2`), and `spear_fall` (`R1C4`) touch the top edge (`T=0`) and are flagged cut off. The other 12 non-beam cells have zero edge hits and `residue=0`.
- `qa_candidate.ps1`: `Edge-touching warnings: R1C1 (13 edge px), R1C2 (31 edge px), R1C4 (12 edge px), R4C3 (22 edge px), R4C4 (53 edge px)`. Check of `x=766..767` confirmed `0` non-magenta pixels on `R4C3`'s right edge (the warning is JPEG compression fringe next to `beam` at `x=768`); `art:import` passed `smoke_puff` cleanly (`L=25 R=25 T=27 B=26`).
- Flames (`R3C2..R3C4`): exact shared base/width (`leftX=32 rightX=95 width=64 centerX=63.5 bottomY=115`, heights `77/75/78`), subtle tongue variation. **Design caveat:** drawn with crossed campfire logs beneath all 3 flames rather than bare ground flames.
- Beam (`R4C4`, `beam_tile_2x.png`): touches `L=0` and `R=0` (`bbox=128x36`), **minor seam mismatch** (`col 0: y=50..78 span=29` vs `col 127: y=52..78 span=27`, `alphaMismatch=4`, `meanRGBDiff=15.13`) plus slight salmon-pink edge tint on outer anti-aliased wisps after keying.
- Style & readability: `R1` falling objects match `R2` impacts in colour/design; all 16 pieces are recognisable at `48x48` on dark cobblestones; `art:import` cleans magenta fringe cleanly on `stone_burst` and `smoke_puff` (faint pink tint remains only on thin glow wisps). Suggested Mode B option: **Partial** (patch clipped `R1C1/R1C2/R1C4`, optional log-free flames, and seamless `R4C4` beam) or **Reject/Approve** per user preference.

**Partial-approved & base archived (2026-12-26):** `docs/art-references/ref_fx_falling_base.jpg` (Attempt 1, lossless copy). Approved 13/16 cells (`chain_fall`, `lantern_fall`, `bullet_fall`, `spear_fall`, `chain_hit`, `lantern_hit`, `bullet_hit`, `spear_hit`, `chain_loop`, `heavy_bullet`, `stone_burst`, `smoke_puff`, `beam`). Missed 3/16 cells (`R3C2` `flame_1`, `R3C3` `flame_2`, `R3C4` `flame_3` — drawn as campfires with wooden logs instead of bare low ground flames) queued as Patch #3 in `## Patch Sheet`. Note for final 2-part recipe once Patch #3 is approved: include `"touchesEdge": ["chain_fall", "lantern_fall", "spear_fall", "beam"]` since the 3 top-trailing Row 1 sprites were approved.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 13`)

```json
[
  {
    "source": "docs/art-references/ref_fx_falling.jpg",
    "key": "magenta", "grid": [4, 4], "size": [128, 128],
    "out": "public/assets/fx/fx_{name}.png",
    "cells": [
      "chain_fall", "lantern_fall", "bullet_fall", "spear_fall",
      "chain_hit", "lantern_hit", "bullet_hit", "spear_hit",
      "chain_loop", "flame_1", "flame_2", "flame_3",
      "heavy_bullet", "stone_burst", "smoke_puff", "beam"
    ],
    "touchesEdge": ["beam"],
    "ground": "public/assets/tiles/tile_path_0.png"
  }
]
```

---

## Order 14: Skill effects: ground marks and rune ring

**Used for:** what lies on the ground while a circle skill works, and the aiming preview.
**Becomes:** 6 sprites, `512x512 px` each, in `public/assets/fx/`

**Attach, in this order**
1. `public/assets/tiles/tile_path_0.png` (the cobblestones the marks lie on)
2. `public/assets/sprites/station_chapel_altar.png` (holy light and gold)
3. *(prepared `3x2` `3:2` magenta blueprint grid from `prepare_order.ps1`)*

**Prompt (paste as is)**

```text
Draw one sheet of 6 round ground marks for spells in a gothic graveyard game. They lie flat on the cobblestones of image 1 and are seen exactly from above.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028) on solid objects, hard edges, light from the upper left. Light, fire, smoke and sparks are solid pixel shapes in 3 to 4 flat tones, bright core to darker rim, without a dark outline. No blur, no soft glow, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: landscape canvas 1536x1024, a grid of 3 columns and 2 rows, each cell 512x512.
Row 1: (1) Hallowed Chains: thin pale-blue glowing cracks running outwards from the middle, with a few flat chain links between them; (2) Lantern Flare: scorched black earth patches with glowing orange embers and cracks; (3) Lead Tempest: many small scattered bullet holes with grey dust and short cracks, evenly spread.
Row 2: (1) Divine Judgment: a pale gold sun mark, a small cross in the middle and broken rays outwards; (2) rune ring: one thin perfect circle line of worn, chipped bone-white stone with small simple carved marks along it, empty inside; (3) a small round crater with cracked stones, filling only the middle third of the cell.

Rules:
- Marks 1 to 4 are round, centred and fill 94% of the cell width. They are loose: large open gaps show the background through them, and towards the rim they break up into single cracks, embers, holes or rays. No closed outline, no filled disc.
- The rune ring is an exact circle, centred, the same thickness all around, and its outer edge fills 94% of the cell width. The marks on it are plain strokes, not letters.
- Seen exactly from above: circles, not ovals.
- Calm enough that zombies standing on them stay easy to see.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells and in the holes inside the art. No pink or violet in the art. No cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** are the marks round and not oval? Is the rune ring a true circle of even thickness? Can you see much of the ground through marks 1 to 4?

**Integration notes for Claude:** measure the real outer radius of `rune_ring` in the finished file and scale it to the skill radius, because the preview must show the exact hit area.

**Attempt 1 QA (2026-12-26):** `docs/art-samples/candidates/order-14-attempt-1.jpg` (`1248x832`, `3:2`, zero grid lines; QA previews in `docs/art-samples/work/order-14/`). Generated after 1 HTTP 503 retry (not counted in `Attempts`).
- **Critical background failure (un-keyable):** Image 1 (`tile_path_0.png` cobblestones) leaked into `5/6` cells as opaque stone floor instead of flat `#FF00FF` magenta.
- `art:import -- 14 --try`: **`FAIL (11)`** — all 6 cells hit edges; `mark_chains`, `mark_tempest`, `mark_judgment`, `rune_ring`, and `crater` are cut off at the edge of the game file (`mark_flare`: `srcEdge=true`, `dstEdge=false`).
- `qa_candidate.ps1`: `Edge-touching warnings: R1C1 (2044 edge px), R1C2 (1383 edge px), R1C3 (1139 edge px), R2C1 (1900 edge px), R2C2 (2044 edge px), R2C3 (2044 edge px)` (`2044` = entire `512x512` perimeter).
- Pixel metrics (`512x512`): `mark_chains` `cellTransp=0.0%` (`circleTransp=0.0%`, full cobblestone background); `mark_flare` `bbox=473x480` (`92.4%x93.8%`), `w/h=0.985`, `off=(-2.5,-4.0)`, `cellTransp=41.4%`, `circleTransp=13.9%` (only cell on magenta, but dense scorched boulder disc rather than loose open embers); `mark_tempest` `cellTransp=16.7%`, `circleTransp=4.8%` (copied cobblestone blob); `mark_judgment` `cellTransp=12.7%`, `circleTransp=4.4%` (stone chunks behind sun + stray bottom-left magenta scratch); `rune_ring` `cellTransp=0.0%`, `inner70%_transp=0.00%` (unmeasurable against opaque stone; visually a thin circular ring with simple plain strokes and empty center); `crater` `cellTransp=0.0%` (core pit ~middle third visually, cracked outer rim fused into cobblestone tile).
- Suggested Mode B decision: **Reject** — single targeted fix: remove `tile_path_0.png` from `ImagePaths` (attach only `station_chapel_altar.png` + `blueprint.png`, or wait for Order 13 approved), forbid any cobblestone/floor texture, and explicitly require pure isolated marks on flat `#FF00FF` magenta with wide open transparent gaps inside marks 1–4.

**Attempt 1 Rejected (2026-12-26):** Cobblestone reference (`tile_path_0.png`) leaked into 5/6 cells as opaque ground; `mark_flare` was a dense boulder disc.

**Attempt 2 QA (2026-12-26):** `docs/art-samples/candidates/order-14-attempt-2.jpg` (`1248x832`, `3:2`, zero grid lines; QA previews in `docs/art-samples/work/order-14-attempt2/` and `docs/art-samples/work/order-14/import/compare.png`). Generated using `ref_fx_falling_base.jpg` + `station_chapel_altar.png` + `blueprint.png` (no cobblestone ref), after 1 HTTP 503 retry (not counted in `Attempts`).
- `art:import -- 14 --try`: **`PASS: candidate only, no game file was changed`** (0 `FAIL`, 0 `NOTE`).
- `qa_candidate.ps1`: `Edge-touching warnings: none`.
- Pixel metrics (`512x512`, `residue=0` on all 6 cells, negligible speck drop `<= 0.05%`):
  - `mark_chains` (`R1C1`): `bbox=454x448` (`88.7%x87.5%`), `w/h=1.013`, `off=(1.0,0.0)`, `dst(L=30 R=28 T=32 B=32)`, `cellTransp=88.6%`, `circleTransp=81.2%`.
  - `mark_flare` (`R1C2`): `bbox=419x403` (`81.8%x78.7%`), `w/h=1.040`, `off=(-0.5,-2.5)`, `dst(L=46 R=47 T=52 B=57)`, `cellTransp=97.2%`, `circleTransp=94.7%`.
  - `mark_tempest` (`R1C3`): `bbox=405x387` (`79.1%x75.6%`), `w/h=1.047`, `off=(-3.5,2.5)`, `dst(L=50 R=57 T=65 B=60)`, `cellTransp=97.2%`, `circleTransp=94.4%`.
  - `mark_judgment` (`R2C1`): `bbox=472x472` (`92.2%x92.2%`), `w/h=1.000`, `off=(0.0,0.0)`, `dst(L=20 R=20 T=20 B=20)`, `cellTransp=86.1%`, `circleTransp=79.2%`.
  - `rune_ring` (`R2C2`): `outer=449x450` (`87.7%x87.9%`), `w/h=0.998`, `center=(256.0,255.5)` `off=(0.5,0.0)`, `inner70%_transp=100.00%`. 8-ray profile: `N 193..224 (32px)`, `NE 192..224 (33px)`, `E 193..223 (31px)`, `SE 192..224 (33px)`, `S 193..224 (32px)`, `SW 194..225 (32px)`, `W 194..224 (31px)`, `NW 192..224 (33px)` — uniform `31–33 px` thickness and `223–225 px` outer radius.
  - `crater` (`R2C3`): `bbox=227x214` (`44.3%x41.8%` incl. outer cracks; inner rim ~33%), `w/h=1.061`, `off=(-3.5,1.0)`, `cellTransp=89.4%`, `circleTransp=23.3%`.
- Visual QA (`compare.png`): zero cobblestone leakage; crisp clean cutout on all 6 cells (`art:import` strips the purple fringe seen in naive `qa_sheet.png`); zombies stay easy to read over every mark. Honest caveats: (1) `mark_flare` (`2.77%` opaque, empty center ring) and `mark_tempest` (`2.78%` opaque, `15` small bullet holes) are very sparse — may read subtly at night; (2) `mark_judgment` pale-gold rays shift slightly warmer peach/bronze after magenta despill; (3) `rune_ring` is `87.7%x87.9%` instead of `94%` (scale using measured outer radius ~`224 px` per integration note) and its plain carved strokes include repeating `III`-like clusters (not words); (4) `crater` fills `44.3%x41.8%` with outer cracks (core pit ~33%).
- Recommendation: **Approve** (check if `mark_flare` and `mark_tempest` feel bright/dense enough at night once rendered in-game).

**Approved & archived (2026-12-26):** `docs/art-references/ref_fx_ground.jpg` (Attempt 2, lossless copy). Measured `rune_ring` outer radius ~`224 px` (`449x450`, `87.7%x87.9%`, center `(256.0, 255.5)`) in the `512x512` output; scale aiming preview from this measured radius.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 14`)

```json
[
  {
    "source": "docs/art-references/ref_fx_ground.jpg",
    "key": "magenta", "grid": [3, 2], "size": [512, 512],
    "out": "public/assets/fx/fx_{name}.png",
    "cells": [
      "mark_chains", "mark_flare", "mark_tempest",
      "mark_judgment", "rune_ring", "crater"
    ],
    "ground": "public/assets/tiles/tile_path_0.png"
  }
]
```

---

## Order 15: Skill effects: the four older skills

**Used for:** Shovel Sweep, Sanctuary Ward, Evade Roll and Fan Volley. Wait with this one until the user likes Orders 13 and 14 in the game.
**Becomes:** 9 sprites, `256x256 px` each, in `public/assets/fx/`

**Attach, in this order**
1. `public/assets/sprites/keeper_spritesheet.png` (the Keeper: his size, spade and gun)
2. the approved picture of Order 13, `docs/art-references/ref_fx_falling.jpg` (style and colours of the effects)
3. *(prepared `3x3` `1:1` magenta blueprint grid from `prepare_order.ps1`)*

**Prompt (paste as is)**

```text
Draw one sheet of 9 spell effect pieces for a gothic graveyard game, in exactly the style and colours of the effects in image 2.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028) on solid objects, hard edges, light from the upper left. Light, fire, smoke and sparks are solid pixel shapes in 3 to 4 flat tones, bright core to darker rim, without a dark outline. No blur, no soft glow, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: square canvas 2304x2304, a 3x3 grid of equal 768x768 cells (each is 256x256 at 3x enlargement).
Row 1, three animation frames of one wide spade swing, a curved steel-white slash opening to the right, about 140 degrees wide, seen from above: (1) the first third of the arc, thin; (2) the full arc, broad and bright, with flying clods of dark earth; (3) the arc breaking up into streaks and falling earth.
Row 2, a holy shield around an invisible standing person, an upright oval made of pale gold and pale blue light lines with a small cross in the front, mostly open so the person stays visible: (1) whole; (2) the same shield with cracks; (3) the same shield bursting into shards.
Row 3: (1) a muzzle burst of a revolver firing to the right, orange and pale yellow; (2) one silver bullet flying to the right with a short steel-white streak; (3) a low, wide puff of brown-grey dust kicked up from the ground.

Rules:
- One piece per cell, centred, filling about 80% of the cell, nothing touching the cell edge.
- The three swings share the same centre point, at the left middle of the cell, and the same radius.
- The three shields have the same size, position and lines; only cracks and shards are added.
- No characters, no hands, no weapons, no ground.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells and in the holes inside the art. No pink or violet in the art. No cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** do the three swings turn around the same point? Is the shield open enough to see the Keeper inside?

**Integration notes for Claude:** cells must keep their position, so do not centre them again on import.

**Import recipe** (not part of the prompt; used by `npm run art:import -- 15`)

```json
[
  {
    "source": "docs/art-references/ref_fx_older_skills.jpg",
    "key": "magenta", "grid": [3, 3], "size": [256, 256],
    "out": "public/assets/fx/fx_{name}.png",
    "cells": [
      "sweep_1", "sweep_2", "sweep_3",
      "ward", "ward_cracked", "ward_burst",
      "muzzle", "bullet_fly", "dust"
    ],
    "ground": "public/assets/tiles/tile_path_0.png"
  }
]
```

---

## Order 16: Option A Wall Pilot — `stone_wall` + horizontal & vertical pillars

**Used for:** Chapel Courtyard perimeter walls (`public/assets/tiles/wall_stone_wall.png`, `128×160 px`/frame) and stone gateway pillars (`public/assets/tiles/gate_pillars.png`, frames `0`, `5`, `6`, `128×160 px`/frame). Live in-game Option A proof before generating Orders 17–21.
**Becomes:** Option A modular kit sheet → single-tile `128×160 px`/frame spritesheet (`16` cardinal states + `H_A/H_B` & `V_A/V_B` rhythm variants) + slim `stone_wall` pillar frames (`0`, `5`, `6`). Zero `2×2` wall blocks.

**Attach, in this order** *(exact 3 positive references max, zero cyan)*
1. `docs/art-references/ref_option_b_unified_walls.jpg` (Panel 1 stone wall + pillars: exact target proportions, slim vertical wall, chunky ashlar stone scale, coping ratio, and crisp dark outlines)
2. `public/assets/tiles/tile_path_0.png` *(upscaled `4x` in pre-flight — ground stone scale & value reference)*
3. *(prepared `2048×2048` `1:1` magenta modular kit blueprint from pre-flight)*

**Prompt (paste as is)**

```text
Draw a modular single-tile gothic parish stone wall kit for the Chapel Courtyard perimeter, matching Panel 1 (top-left) of image 1 in exact style, stone scale, proportions, palette, lighting from the upper left, and crisp dark outlines (#14151a to #1d2028). Dark-fantasy Victorian gothic hi-bit pixel art, hard crisp edges, painterly weathered grey-slate parish stone with faint olive moss in joints. No blur, no anti-aliased haze, no soft glows, no half-transparent pixels, no pink/magenta/violet in the art, no text, no numbers, no labels, no frames, no grid lines, no dashed boxes, no ground tiles, no characters.

Canvas: square 2048x2048 (1:1) on one completely flat bright magenta (#FF00FF) background everywhere outside the stone pieces. Zero 2x2 thick wall blocks or roof slabs — every wall is strictly 1 tile thick.

Proportions (critical — locked to image 1 Panel 1 at 128x160 native frame scale, 4x enlarged):
- Horizontal walls are TALL and sleek: ~138 native px total height (~552 px on this canvas), with slim coping top (~30-32 native px, only ~22-23% of total height) and tall 3/4 ashlar masonry facade + plinth (~106 native px) built from 4-5 CHUNKY ashlar stone courses matching the stone block size of image 1 Panel 1 (never tiny micro-bricks, never thick dentil bands). Tight 3-4 native px painted dark base contact shading along the bottom plinth edge (no wide cast shadow).
- Vertical walls are SLIM: 36 native px wide (~144 px on this canvas, matching horizontal coping thickness ~1:1 so corners and T-junctions NEVER swell wider).
- All gateway pillars match the wall's exact chunky stone course height and color palette 1:1.

Layout (aligned cleanly inside the prepared blueprint regions, generous flat #FF00FF magenta margin between pieces, no rendered guides):
- Top half (Horizontal kit, all sharing the exact same coping top line and plinth bottom line):
  1. Left-to-center: a continuous 2-tile-wide horizontal stone wall run (H_A + H_B) with organically varied coping slab lengths and subtle weathering/moss differences so it does not look like a cloned 1-tile stamp.
  2. Center-right: left open end-pilaster (W_end) and right open end-pilaster (E_end) — finished stone end-caps on open wall ends, never flat mid-brick cuts.
  3. Far right: one matching SLIM horizontal gateway pillar (46-48 native px cap width, ~1:3.0 tall slender aspect, matching exact stone block height & palette of the wall next to it, attached seam-ready).
- Bottom half (Vertical & junctions kit):
  4. Left: a continuous 2-tile-tall slim vertical wall run (V_A + V_B, 36 native px wide) + vertical south-end terminal showing its 3/4 front face (S_end).
  5. Center: 4 clean symmetrical L-corners (NE, NW, SE, SW) and a T-junction (T_S, T_N) where horizontal coping (~31 px) meets vertical coping (36 px) smoothly at ~1:1 with zero swelling and crisp mitered stone joints.
  6. Right: two matching SLIM vertical-gate pillars (46-50 native px cap width, NOT bulky): Upper pillar (frame 5: beveled cap + 3/4 stone front face running down from the 36 px vertical coping neck) and Lower pillar (frame 6: beveled cap-only running smoothly down into the 36 px vertical coping neck below).

Background: one flat bright magenta (#FF00FF) everywhere outside the stone pieces.
```

**Honest QA Checklist:**
- Horizontal wall height `~138 px` (`y = 18..155`), coping `30–32 px` (`~22–23%`), chunky 4–5 course ashlar stone matching Panel 1 of `ref_option_b_unified_walls.jpg`.
- Vertical wall coping width `36 px` (`~1:1` with horizontal coping — zero L/T/+ corner swelling).
- Pillar cap width slim (`46–48 px` horizontal, `46–50 px` vertical — down from `58/71 px`), **1:1 stone course height** with adjoining wall, zero shaft outline slit.
- Open horizontal ends (`W_end`, `E_end`) have integrated stone end-pilasters (no mid-brick cuts).
- Zero `2×2` wall pieces, zero magenta residue, zero leaked blueprint guides.
- Inspect side-by-side against `ref_option_b_unified_walls.jpg` Panel 1 and real neighbors (`tile_chapel_floor.png`, `tile_path_0.png`) before wiring live in-game for playtest.

**Attempt 1 (Sampled, 2026-12-26):** `docs/art-samples/candidates/order-16-attempt-1.jpg` (`1024x1024`, `1:1`, `1443476 bytes`, SHA-256 `43A3472E09EB534489B5A149A896E2638857E85B444737B63C2EEB811A8FA39F`). Pre-flight: `docs/art-samples/work/order-16/blueprint.png` (`2048x2048`, `1:1`, unlabeled 14-piece architectural blockout on flat `#FF00FF` magenta, zero text/borders/grid lines/slits), `docs/art-samples/work/order-16/refs/ref_1.jpg` (`ref_option_b_unified_walls.jpg`, `1344x756`), `docs/art-samples/work/order-16/refs/tile_path_0_4x.png` (`512x512` `4x` nearest-neighbor; zero cyan). Previews: `docs/art-samples/work/order-16/qa_sheet.png`, `docs/art-samples/work/order-16/keyed.png`, `docs/art-samples/work/order-16/qa_metrics.json`. *(Single-shot generation; 1024x1024 JPEG output is 0.5× the 2048 canvas target = 1.625 raw px / native px, still ~1.6× higher than 128x160 game frames.)*
- **Automated checks (`scripts/art/convert.mjs` read-only keying + connected-component audit):**
  - `14/14` clean pieces, `0` stray specks (`<1000 px²`), blueprint center drift `0.0..2.5 px` across all 14 pieces, aspect drift `2.18%`.
  - Magenta residue: `0` before cleanup, `0` after cleanup, `0` strong (`>25`) interior magenta pixels.
  - Zero `2x2` blocks, zero leaked grid lines / borders / dashed boxes / text / labels.
  - Measured dimensions (calibrated to `H_A_H_B` height = `138` native px → `1.5942` raw px/native px; blueprint scale = `1.625` raw px/native px):
    - `H_A_H_B`: raw `417x220` (`261.6x138` by H / `256.6x135.4` by BP); flat coping top `41` raw (`25.7 px` / `18.6%`), full coping cap + front beveled lip `54` raw (`33.9 px` by H / `33.2 px` by BP / `24.5%`, vs target `30–32 px` / `22–23%`); `H_A` vs `H_B` mean channel diff `13.82`.
    - `V_A_V_B`: raw `59x416` (`37.0 px` by H / `36.3 px` by BP width, target `36 px`); vertical-to-horizontal full coping ratio `1.09:1` (zero corner swelling).
    - Corner/junction spines: `SE=37 px`, `SW=37 px`, `T_S=37 px`, `T_N=37 px` (target `36 px`). `T_N` height `295` raw vs `NE/NW` `300` raw (`-3 native px` bottom drift).
    - `H_pillar` (frame `0`): raw `78x228`, cap `48.0 px` by BP / `48.9` by H (target `46–48 px`, vs legacy `58 px`), shaft `33.9 px`, `H:W = 2.92:1` (target `~3.0:1`).
    - `V_pillar_upper` (frame `5`): raw `78x290`, cap `48.0 px` by BP / `48.9` by H (target `46–50 px`, vs legacy `71 px`), neck `37.0 px`, shaft `33.9 px`.
    - `V_pillar_lower` (frame `6`): raw `78x300`, cap `48.0 px` by BP / `48.9` by H (target `46–50 px`, vs legacy `71 px`), neck **`31.4 px`** (`50` raw px — **slimmer than `V_A_V_B`'s `59` raw px**).
    - `S_end`: raw `61x254` (`37.5 px` BP / `38.3 px` H wide). `W_end`: raw `173x228`. `E_end`: raw `171x228`.
- **Honest piece-by-piece audit:**
  - `H_A_H_B` (`Pass, minor +2 px coping & corbel note`): Nearly 1:1 visual match to `ref_option_b_unified_walls.jpg` Panel 1 — chunky ashlar courses, recessed corbel frieze, olive moss, tight `2–4 px` base contact shading, crisp `H_A/H_B` variety (crack + varied mortar/moss). Full coping cap+lip is `33.9 px` (`24.5%`, `+2 px` above `30–32 px`). Minor mortar offset when abutted raw to `W_end`/`E_end` (align during Phase 2B slicing).
  - `W_end`, `E_end` (`Pass`): Integrated proud stone end-pilasters with beveled caps, narrow ashlar shafts, and stepped plinths — zero flat mid-brick cuts. `4 raw px` proud top+bottom (`228` vs `220`) matching blueprint; align bottom plinth line when slicing.
  - `H_pillar` (`Pass`): Exact slim `48 px` cap (`2.92:1` slender profile vs legacy `58 px`), chunky 4-course ashlar matching wall pitch & palette `1:1`.
  - `V_A_V_B` (`Pass`): Slim `36.3–37.0 px` coping run, `~1.09:1` corner match with zero swelling. Clean stacked slabs with subtle cracks/moss (slightly regular 5-slab spacing).
  - `SE`, `T_S`, `SW` (`Pass`): Crisp `45°` mitered corners and T-junction, exact `37 px` vertical spine, clean exposed south facades with zero swelling.
  - `NE`, `NW`, `T_N` (`Pass with style/drift notes`): `NE` and `NW` gained handsome **corner buttress pilasters** on their outer bottom corners while `T_N` runs a clean continuous facade with no pilaster (inconsistent but cohesive); `T_N` ends `5 raw px` (`~3 native px`) higher than `NE`/`NW` (level plinths in Phase 2B).
  - `V_pillar_upper` (`frame 5`, `Pass`): Slim `48 px` cap (vs legacy `71 px`), clean `37 px` coping neck above beveled cap and matching 3/4 ashlar shaft.
  - `V_pillar_lower` (`frame 6`, `Minor flaw — neck width step`): Slim `48 px` cap (vs legacy `71 px`), **but** its vertical stem below the cap narrows to **`50 raw px` (`31.4 native px`)** with darker side shading and brick-like horizontal courses instead of matching `V_A_V_B`'s `59 raw px` (`36.3–37 px`) coping slab width — visible outward step in `qa_sheet.png` Panel 4 bottom-right continuity test (can widen/match to `V_A_V_B` coping in Phase 2B slicing, or address on Patch Sheet if user prefers).
  - `S_end` (`Minor deviation`): Painted as a **mini capped pilaster column** (`37.5 px` wide with beveled cap + corbel molding + shaft) rather than a flat coping strip turning into a 3/4 front face; cohesive architecturally, but deviates from `blueprint.png`.
- **Recommendation:** **Approve for Phase 2B uncommitted live playtest** (optionally noting the 3 minor Phase 2B slicer touch-ups: level `T_N` `+3 px` / align `W_end`+`E_end` plinths, match `V_pillar_lower` neck seamlessly onto `V_A_V_B` coping width, and confirm whether `S_end` mini-pilaster + `NE/NW` corner pilasters are liked — zero extra quota needed!).

**Approved & archived (2026-12-26):** `docs/art-references/ref_option_a_stone_wall.jpg` (`1024x1024`, `1443476 bytes`, SHA-256 `43A3472E09EB534489B5A149A896E2638857E85B444737B63C2EEB811A8FA39F`, byte-identical lossless copy of `docs/art-samples/candidates/order-16-attempt-1.jpg`). Zero-quota fixes verified visually in `docs/art-samples/work/order-16/qa_fixes_preview.png`.
**Integration notes for Claude (Phase 2B — uncommitted live playtest build):**
- **Source & scale:** `docs/art-references/ref_option_a_stone_wall.jpg` (`1.625` raw px/native px; `128×160 px`/frame Option A target with plinth anchored at `y = 155` and `36 px` vertical spine centered at `x = 46..81`). Keep `docs/art-references/ref_option_a_stone_wall.jpg` byte-identical. Reference `docs/art-samples/work/order-16/qa_metrics.json` for exact piece bounding boxes and `docs/art-samples/work/order-16/qa_fixes_preview.png` for before/after verification of all 3 fixes.
- **Zero-quota slicer fixes (apply strictly during Phase 2B slicing, never modify the archived reference):**
  1. **`V_pillar_lower` (`gate_pillars.png` frame `6`):** Keep the beveled cap + stepped double-collar (`top dy = 0..77 raw px` of `V_pillar_lower`, `69 → 62 px` collar width) and graft the `59 raw px` (`36 px` native) coping body from `V_A_V_B` (skipping top end-bevel, starting mid-slab e.g. `top = 44`) centered below with a subtle `~8–10 px` under-collar dark AO shadow — completely removes the outward `50 → 59 px` neck step.
  2. **Plinth baseline leveling (`y = 155`):** Anchor `W_end`, `H_A_H_B`, `E_end`, `H_pillar`, `NE`, `T_N` (`+5 raw px` down vs raw top-aligned `NE`/`NW`), `NW`, `S_end`, and `V_pillar_upper` to the exact shared bottom plinth line `y = 155` inside `128×160` frames while preserving proud beveled cap tops on `W_end`/`E_end`/`H_pillar`. Align ashlar mortar rows cleanly where `W_end`/`E_end` meet `H_A`/`H_B`.
  3. **Retained approved deviations:** Keep the `S_end` mini-pilaster terminal (centered at `x = 46..81`, plinth `y = 155`) and outer corner buttress pilasters on `NE`/`NW` intact (zero extra Nano Banana quota).
- **Import recipe** (`npm run art:import -- 16`; fields in `scripts/art/README.md`):

```json
[
  {
    "source": "docs/art-references/ref_option_a_stone_wall.jpg",
    "key": "magenta",
    "sheet": "public/assets/tiles/wall_stone_wall.png",
    "ground": "public/assets/tiles/tile_path_0.png",
    "wallKit": {
      "pieces": {
        "southEnd": [118, 713, 179, 967],
        "northEast": [220, 667, 390, 967],
        "northWest": [679, 667, 848, 967],
        "upperPillar": [896, 328, 974, 618],
        "lowerCap": [896, 667, 974, 745]
      },
      "joints": { "northEnd": 552, "first": [412, 621], "second": [480, 699] }
    },
    "pillars": {
      "sheet": "public/assets/tiles/gate_pillars.png",
      "frames": { "horizontal": 0, "upper": 5, "lower": 6 }
    }
  }
]
```
- **Phase 2B scope (leave UNCOMMITTED for live desktop + mobile playtest):** Wire `public/assets/tiles/wall_stone_wall.png` (`128×160` Option A 16 cardinal states + `H_A/H_B` & `V_A/V_B` variants), `public/assets/tiles/gate_pillars.png` frames `0, 5, 6` (`128×160`), per-row depth-sorted walls, `PreloadScene` / `ZoneMistRenderer` crests, `gateLayout` slim-pillar tuck, and visual-matched sub-tile wall collision in `collision.ts` (`tests/collision.test.ts`). **DO NOT commit** until the user playtests Option A live; **Orders 17–21** stay gated until Option A passes live playtest.

- **Integrated as an uncommitted playtest build (2026-12-26).** The user approved the look on 2026-12-26; still uncommitted at their request. For Orders 19–21:
  - Their recipes measure the pieces themselves. After the import, add the family to `TALL_WALL_VARIANTS` (`wallAutoTile.ts`), move its key to `TALL_TILE_SPRITESHEET_KEYS` (`PreloadScene.ts`), and give its pillar frame `SLIM_PILLAR` (`gateLayout.ts`).
  - Ends and corners are lined up by the wall courses beside them, not by the base of their pillar, which stands out 2–3 px. Lining up the bases would shift the brick rows.
  - The kit has no piece where a vertical wall runs on past a horizontal one (`N+E+S`, `N+S+W`, all four). The importer joins them from `T_N` (above the coping) and `T_S` (below it) inside the flat coping stone; imported again with this fix on 2026-12-26. The next kits keep the proven layout, and must keep decoration off the flat stone where the walls meet.

---

## Order 17: Option A Wall: `hedge` — Zone 1 vine-draped parish stone

**Used for:** all Zone 1 walls. No gate touches this wall, so the kit has no pillar.
**Becomes:** `public/assets/tiles/wall_hedge.png`, 18 frames of `128x160` (same kit as Order 16).
**Pre-flight (no quota):** `npm run art:blueprint -- 17` writes both prepared files below.

**Attach, in this order** *(exactly 3)*
1. `docs/art-samples/work/order-17/refs/style.png` (material and style)
2. `docs/art-references/ref_option_a_stone_wall.jpg` (the approved kit: proportions, layout and pixel craft)
3. `docs/art-samples/work/order-17/blueprint.png` (paint exactly over these shapes)

**Prompt (paste as is)**

```text
Draw a modular kit of an ivy-grown gothic parish stone wall for an old graveyard: paint over the 11 flat shapes of image 3, keeping every shape at exactly its place, size and outline. Image 1 shows the material and style. Image 2 shows the same kit already finished without ivy: copy its proportions, its construction, its stone and its crisp pixel craft, and add the ivy.

Style: dark-fantasy Victorian gothic hi-bit pixel art, 3/4 top-down view, light from the upper left, crisp dark outlines (#14151a to #1d2028), hard edges, painterly weathered surfaces. No blur, no glow, no half-transparent pixels, no new bright colours.

Material: weathered grey-slate parish stone, exactly the stone, coping and masonry of image 2, overgrown with ivy as in image 1: dark green leaves with a few lighter ones, thin brown stems, a little olive moss.

Construction of every wall piece, from top to bottom:
- Coping: large flat stones with a thin front lip, about 22-23% of the total height, dark joints between the stones.
- Front: 4-5 courses of chunky grey ashlar under a small corbel frieze, as in image 2.
- A tight dark contact line of 3-4 game px at the very bottom. No wide shadow on the ground.

Pieces:
- Top left: one continuous wall run, 2 squares long. Its left and right sides are straight cuts through the wall: no outline, no post and no darkening there. The two halves differ a little in cracks and weathering.
- Top middle: the left and the right open end of the wall, each with a stone end-post, slightly higher than the wall.
- Far left: a vertical wall seen from above, only its flat coping: stones of about equal length one below the other, with straight horizontal dark joints about 44 game px apart. Same width everywhere.
- Lower left: the south end of a vertical wall: coping on top, then its narrow front face.
- Middle row: corner, T-piece and corner with the vertical wall running down. Its coping meets the horizontal coping at the same width, with clean mitred joints and no swelling.
- Bottom row: corner, T-piece and corner with the vertical wall coming from above.
- Coping height, front rows and base line up exactly between all pieces, so any two can stand side by side.

Ivy rules (critical):
- About half of the stone stays visible. Every piece has ivy, ALSO the vertical runs, the corners and the T-pieces.
- Ivy hangs from the coping down over the front in strands of different length. Each strand is complete inside its piece.
- Leave a clean bare-stone margin of at least 12-16 px with ZERO ivy or moss along EVERY cut left and right edge of EVERY horizontal piece — including both ends of the 2-square run, the cut ends of the two open-end pieces, and the cut horizontal arms of ALL corners and T-pieces — so any two pieces join seamlessly without cut leaves.
- On the far-left vertical run, place 2-3 small separate ivy clusters strictly in the CENTER of individual stone slabs, leaving wide clean bare-stone bands around EVERY dark horizontal joint between stones (zero leaves or stems touching or crossing any horizontal stone joint).
- Leaves stay strictly INSIDE the dark stone outlines: ZERO pixels of leaf or stem may stick out above the top edge of the horizontal coping, below the bottom base line, or past the outer left/right outlines of any piece.
- Clusters differ in shape and place; no cluster is a copy of another.

Do not add: text, numbers, labels, frames, grid lines, ground, grass, gates, characters, extra pieces, wall blocks thicker than one square. Ignore the ground and the iron gate in image 1. The flat colours of image 3 must not remain visible.

Background: one flat bright magenta (#FF00FF) everywhere outside the stone, also between the pieces. No pink or violet in the art. Square 1:1 picture.
```

**Import recipe** (measures the pieces and joints itself; `--try` shows the candidate as the game will use it):

```json
[
  {
    "source": "docs/art-references/ref_option_a_hedge_wall.jpg",
    "key": "magenta",
    "sheet": "public/assets/tiles/wall_hedge.png",
    "ground": "public/assets/tiles/tile_path_0.png",
    "wallKit": {},
    "blueprint": {"style": {"from": "docs/art-references/ref_z1_vine_stone_wall.jpg", "crop": [80, 366, 920, 460]}, "colours": ["#8f8f84", "#4a4e5c", "#5d6170"]}
  }
]
```

**QA checklist**
- `npm run art:import -- 17 --try <raw>` passes. Look at `yard.png` first: no seams, no shifted courses, no swelling corners.
- Vertical run as wide as the coping is high; same heights in all pieces; no leftover blueprint colours or magenta.
- Ivy on every piece, also on vertical runs, corners and T-pieces (the old set lost it there).
- No leaf is cut at the side edges of the run, or lies across a joint of the vertical run that is used for repeating.
- `yard.png` beside `docs/art-samples/work/order-16/import/yard.png`: same pixel size, outline and height.

**Attempt 1 rejected (2026-12-26):** `docs/art-samples/candidates/order-17-attempt-1.jpg` (user `NES` vs `ESW` comparison):
1. A leaf poking `1 px` above `run`'s top edge (`y = 31` vs `32`) shifted `run` down `1 px` relative to `teeSouth` (`dy = 19` vs `18`), stepping the top coping outline down at the T-junction arm seam.
2. Ivy clusters reaching cut vertical edges (right arm of `teeSouth`, right edge of `run`, left edge of `southWest`) got sliced straight in half vertically at tile seams.
3. Ivy crossing the vertical run's dark horizontal stone joints (`412`, `552`, `685`) caused `findJoints` to pick `first: [480, 685]` instead of `[480, 699]`, producing a chopped `14 px` stone sliver + severed brown vine hook above `southEnd` in `NES`.
4. Structural note (not Order 17 art): in `scripts/art/wallKit.mjs`, `NES`/`NSW` side T-junctions have no dedicated T-stone in the blueprint and are composed from an unbroken `column` spine plus `teeSouth`'s clipped arm (leaving the vertical column's black border between vertical and horizontal coping, unlike `ESW` which has its own T-stone).

**Attempt 2 rejected (2026-12-26):** `docs/art-samples/candidates/order-17-attempt-2.jpg` (`npm run art:import -- 17 --try` passed, exit `0`).
- Attempt 2 joints looked worse than Attempt 1: real stone joints `331, 412, 480, 552, 622, 699` are bare stone, **but** centered dark-green ivy rosettes tripped `findJoints` into picking `first: [448, 653]` (slicing straight through rosettes in `yard.png`); `southEnd` lost its ivy; `run` is still `[44, 31, 457, 252]` (`y0 = 31` vs `32`) causing the `1 px` top-edge step at `NES->EW` (`1148:18` → `1170:19`); `eastEnd` (`y0 = 26`) and `southWest` (`y0 = 324`) also have leaves slightly above coping; and `westEnd`, `eastEnd`, `teeSouth` (right), and `teeNorth` (right) still have ivy reaching cut edges.
- **Cross-cutting junction bug identified by user (affects Orders 16, 17, and 18):** `ESW`/`NEW` (`teeSouth`/`teeNorth`, drawn as real T-stones) look smooth and right, whereas `NES`/`NSW` (side T-junctions where a horizontal wall meets a vertical wall) have a sharp vertical cut connection because the blueprint only has `teeSouth`/`teeNorth` and `scripts/art/wallKit.mjs` composes `NES`/`NSW` (and `NESW`) from an unbroken `column` spine plus a clipped `teeSouth` arm.
- **Wait gate:** Hold Order 17 Attempt 3 (and Orders 19–21) until Claude Code fixes `NES`/`NSW` (and `NESW`) junction transitions, makes `findJoints` ignore ivy/foliage clusters (so it only snaps to true stone joints), and fixes `hugStone` / `cutSides` alignment (`1 px` leaf overshoot on `run` top edge, arm cut edges), then re-verifies Orders 16 & 18.
- **Importer fixed (2026-12-26):** the three importer faults above are fixed; both attempts give the right joints. No side-T pieces needed in the blueprint.

**Attempt 1 approved & integrated (2026-12-26):** after the importer fix the user approved Attempt 1, so no Attempt 3 is needed and the wait gate is lifted. Archived as `docs/art-references/ref_option_a_hedge_wall.jpg` (byte-identical, SHA-256 `8E7DA92F9A335BD7A50461D94D185C29CE0180B31DFAB9315B5360815EB4DDDF`). In the game as `wall_hedge.png`. Accepted with it: a few leaves are cut at square edges and above side junctions.

## Order 18: Option A Wall: `garden_wall` — Zone 2 red brick, with pillar

**Used for:** all Zone 2 walls, and gate pillar frame `1`.
**Becomes:** `public/assets/tiles/wall_garden_wall.png`, 18 frames of `128x160` (same kit as Order 16).
**Pre-flight (no quota):** `npm run art:blueprint -- 18` writes both prepared files below.

**Attach, in this order** *(exactly 3)*
1. `docs/art-samples/work/order-18/refs/style.png` (material and style)
2. `docs/art-references/ref_option_a_stone_wall.jpg` (the approved kit: proportions, layout and pixel craft)
3. `docs/art-samples/work/order-18/blueprint.png` (paint exactly over these shapes)

**Prompt (paste as is)**

```text
Draw a modular kit of a red brick garden wall with warm grey stone coping for an old graveyard: paint over the 12 flat shapes of image 3, keeping every shape at exactly its place, size and outline. Image 1 shows the material and style. Image 2 shows the same kit already finished in another material: copy its proportions, its construction and its crisp pixel craft, but not its material.

Style: dark-fantasy Victorian gothic hi-bit pixel art, 3/4 top-down view, light from the upper left, crisp dark outlines (#14151a to #1d2028), hard edges, painterly weathered surfaces. No blur, no glow, no half-transparent pixels, no new bright colours.

Material: front of deep red-brown brick in running bond, coping, base, end-posts and pillar caps of warm beige-grey stone, exactly as in image 1. Not the grey masonry of image 2.

Construction of every wall piece, from top to bottom:
- Coping: large flat stones with a thin front lip, about 22-23% of the total height, dark joints between the stones.
- Front: 9-10 courses of red brick between the coping and a low beige stone base. Bricks have the size of image 1, never tiny. No corbel frieze.
- A tight dark contact line of 3-4 game px at the very bottom. No wide shadow on the ground.

Pieces:
- Top left: one continuous wall run, 2 squares long. Its left and right sides are straight cuts through the wall: no outline, no post and no darkening there. The two halves differ a little in cracks and weathering.
- Top middle: the left and the right open end of the wall, each with a stone end-post, slightly higher than the wall.
- Top right: one free-standing gateway pillar, 48 game px wide at the cap, slender (about 1:3), of the same material as the wall.
- Far left: a vertical wall seen from above, only its flat coping: stones of about equal length one below the other, with straight horizontal dark joints about 44 game px apart. Same width everywhere.
- Lower left: the south end of a vertical wall: coping on top, then its narrow front face.
- Middle row: corner, T-piece and corner with the vertical wall running down. Its coping meets the horizontal coping at the same width, with clean mitred joints and no swelling.
- Bottom row: corner, T-piece and corner with the vertical wall coming from above.
- Coping height, front rows and base line up exactly between all pieces, so any two can stand side by side.

Brick rules:
- End-posts and the pillar have a brick shaft with bricks of exactly the same height as the wall, a beige stone cap and a beige stone base.
- One or two thin ivy sprigs in the whole run at most, away from the cut left and right edges. No ivy on the vertical run.

Do not add: text, numbers, labels, frames, grid lines, ground, grass, gates, characters, extra pieces, wall blocks thicker than one square. Ignore the ground and the iron gate in image 1. The flat colours of image 3 must not remain visible.

Background: one flat bright magenta (#FF00FF) everywhere outside the stone, also between the pieces. No pink or violet in the art. Square 1:1 picture.
```

**Import recipe** (measures the pieces and joints itself; `--try` shows the candidate as the game will use it):

```json
[
  {
    "source": "docs/art-references/ref_option_a_garden_wall.jpg",
    "key": "magenta",
    "sheet": "public/assets/tiles/wall_garden_wall.png",
    "ground": "public/assets/tiles/tile_path_0.png",
    "wallKit": {},
    "pillars": {"sheet": "public/assets/tiles/gate_pillars.png", "frames": {"horizontal": 1}},
    "blueprint": {"style": {"from": "docs/art-references/ref_option_b_unified_walls.jpg", "crop": [902, 17, 425, 352]}, "colours": ["#a59c8c", "#6f3431", "#84403b"], "pillar": true}
  }
]
```

**QA checklist**
- `npm run art:import -- 18 --try <raw>` passes. Look at `yard.png` first: no seams, no shifted courses, no swelling corners.
- Vertical run as wide as the coping is high; same heights in all pieces; no leftover blueprint colours or magenta.
- Brick height is the same in wall, end-posts and pillar.
- Coping and vertical run have the same beige stone.
- `yard.png` beside `docs/art-samples/work/order-16/import/yard.png`: same pixel size, outline and height.

**Approved & archived (2026-12-26):** `docs/art-references/ref_option_a_garden_wall.jpg` (byte-identical copy of `docs/art-samples/candidates/order-18-attempt-1.jpg`, SHA-256 `AC3DA3C8011F2D4BAE5DC7621F0E10DABA8C5488D5B287F0462368D09AC47F4B`; `npm run art:import -- 18 --try` passed, `source` in recipe matches). Ready for Claude integration (`npm run art:import -- 18`, plus `TALL_WALL_VARIANTS` / `TALL_TILE_SPRITESHEET_KEYS` / `SLIM_PILLAR` per Order 16 notes).
**Integrated (2026-12-26):** `wall_garden_wall.png` and pillar frame `1`, with the fixed junctions.
- **Note (2026-12-26):** `NES`/`NSW` side T-junctions in `yard.png` share the same `scripts/art/wallKit.mjs` sharp-cut seam flagged on Orders 16 and 17; re-run `npm run art:import -- 18` after Claude Code fixes side T-junctions (keep `ref_option_a_garden_wall.jpg` untouched unless the blueprint itself changes).

## Order 19: Option A Wall: `crypt_wall` — Zone 3 gothic blind arcade, with pillar

**Used for:** all Zone 3 walls, and gate pillar frame `2`.
**Becomes:** `public/assets/tiles/wall_crypt_wall.png`, 18 frames of `128x160` (same kit as Order 16).
**Pre-flight (no quota):** `npm run art:blueprint -- 19` writes both prepared files below.

**Attach, in this order** *(exactly 3)*
1. `docs/art-samples/work/order-19/refs/style.png` (material and style)
2. `docs/art-references/ref_option_a_stone_wall.jpg` (the approved kit: proportions, layout and pixel craft)
3. `docs/art-samples/work/order-19/blueprint.png` (paint exactly over these shapes)

**Prompt (paste as is)**

```text
Draw a modular kit of a gothic crypt wall with a row of blind pointed arches: paint over the 12 flat shapes of image 3, keeping every shape at exactly its place, size and outline. Image 1 shows the material and style. Image 2 shows the same kit already finished in another material: copy its proportions, its construction and its crisp pixel craft, but not its material.

Style: dark-fantasy Victorian gothic hi-bit pixel art, 3/4 top-down view, light from the upper left, crisp dark outlines (#14151a to #1d2028), hard edges, painterly weathered surfaces. No blur, no glow, no half-transparent pixels, no new bright colours.

Material: cool blue-grey carved stone, light coping, darker front, exactly as in image 1. Not the plain masonry of image 2.

Construction of every wall piece, from top to bottom:
- Coping: large flat stones with a thin front lip, about 22-23% of the total height, dark joints between the stones.
- Front: a row of slender pointed blind arches (about 1:1.7) with thin round columns. Inside each arch 4-5 courses of dark recessed ashlar. Low stone base.
- A tight dark contact line of 3-4 game px at the very bottom. No wide shadow on the ground.

Pieces:
- Top left: one continuous wall run, 2 squares long. Its left and right sides are straight cuts through the wall: no outline, no post and no darkening there. The two halves differ a little in cracks and weathering.
- Top middle: the left and the right open end of the wall, each with a stone end-post, slightly higher than the wall.
- Top right: one free-standing gateway pillar, 48 game px wide at the cap, slender (about 1:3), of the same material as the wall.
- Far left: a vertical wall seen from above, only its flat coping: stones of about equal length one below the other, with straight horizontal dark joints about 44 game px apart. Same width everywhere.
- Lower left: the south end of a vertical wall: coping on top, then its narrow front face.
- Middle row: corner, T-piece and corner with the vertical wall running down. Its coping meets the horizontal coping at the same width, with clean mitred joints and no swelling.
- Bottom row: corner, T-piece and corner with the vertical wall coming from above.
- Coping height, front rows and base line up exactly between all pieces, so any two can stand side by side.

Arch rules (critical, they make the wall repeat without a seam):
- The continuous run has exactly 6 equal arches, 3 for each half. A column stands exactly at the middle of the run, and half a column at its left and right cut edge.
- All other pieces have the arches shown in the blueprint, also the corners and T-pieces: never plain masonry there.
- The end-posts and the pillar have one narrow pointed blind arch carved into their shaft. No skulls, no bones.

Do not add: text, numbers, labels, frames, grid lines, ground, grass, gates, characters, extra pieces, wall blocks thicker than one square. Ignore the ground and the iron gate in image 1. The flat colours of image 3 must not remain visible.

Background: one flat bright magenta (#FF00FF) everywhere outside the stone, also between the pieces. No pink or violet in the art. Square 1:1 picture.
```

**Import recipe** (measures the pieces and joints itself; `--try` shows the candidate as the game will use it):

```json
[
  {
    "source": "docs/art-references/ref_option_a_crypt_wall.jpg",
    "key": "magenta",
    "sheet": "public/assets/tiles/wall_crypt_wall.png",
    "ground": "public/assets/tiles/tile_path_0.png",
    "wallKit": {},
    "pillars": {"sheet": "public/assets/tiles/gate_pillars.png", "frames": {"horizontal": 2}},
    "blueprint": {"style": {"from": "docs/art-references/ref_option_b_unified_walls.jpg", "crop": [17, 387, 425, 352]}, "colours": ["#868a92", "#3e424c", "#565b66"], "arches": "pointed", "pillar": true}
  }
]
```

**QA checklist**
- `npm run art:import -- 19 --try <raw>` passes. Look at `yard.png` first: no seams, no shifted courses, no swelling corners.
- Vertical run as wide as the coping is high; same heights in all pieces; no leftover blueprint colours or magenta.
- 6 equal arches in the run, a column exactly in the middle and at both cut edges.
- Arches also in corners and T-pieces.
- `yard.png` beside `docs/art-samples/work/order-16/import/yard.png`: same pixel size, outline and height.

**Attempt 1 QA (2026-12-26):** `art:import -- 19 --try docs/art-samples/candidates/order-19-attempt-1.jpg` **PASS** (0 `FAIL`; `NOTE vertical run: joints at 331,412,480,552,622,699, used {"northEnd":552,"first":[412,622],"second":[480,699]}`).
- **Junctions & crossing (`yard.png`):** `NES`, `NSW`, and the 4-way crossing (`NESW`) are clean and undecorated on the flat coping stone where the walls meet and along the side edges of the vertical `T_N`/`T_S` arms. Only a subtle mortar-like horizontal shading seam shows where `T_N` meets `T_S`.
- **Arches, seams, & palette:** `run` has 6 equal pointed blind arches (3 per half), a full column at the middle seam, half-columns at both cut edges, and clean un-darkened cuts. All corners, T-pieces, end-posts, and the top-right gateway pillar carry pointed blind arches with zero skulls/bones. Zero magenta residue, zero leftover blueprint flat colours. Height, coping ratio, outline weight, and pixel craft match `order-16/import/yard.png`.
- **Minor flaws to review:** (1) The raw sheet includes 2 extra vertical pillar pieces in the right column (middle & bottom rows, copied from `ref_option_a_stone_wall.jpg`); `art:import` ignores them and uses only the top-right pillar for frame `2`. (2) Vertical stone courses repeat one faint diagonal crack/chip, and `northEnd`'s top slab is slightly shorter than lower slabs. (3) Arches are cool blue-grey matching `style.png`, while the flat coping is slightly warmer/more neutral grey (closer to `order-16`). (4) `NE`/`NW` corners show a narrow pointed-arch pilaster beneath the vertical coping, matching the end-posts/pillar style.
- **Recommendation:** Approve (minor flaws only; extra raw pillars are ignored by the importer).
- **Approved & archived:** `docs/art-references/ref_option_a_crypt_wall.jpg`
- **Integrated (2026-12-26):** no recipe changes. Joints and coping tone looked at in the game beside the Zone 3 floor, gates and neighbouring walls: no adjustment needed.
- **Integration notes for Claude (`gk-art-brief` Part 2):**
  1. Extra 2 right-column vertical pillars in the raw sheet are already ignored by `npm run art:import -- 19` (uses only the top-right pillar for `gate_pillars.png` frame `2`).
  2. Check vertical-run `joints` (`331,412,480,552,622,699`) to see if an alternate slice pair/`northEnd` gives a more uniform top slab on `northEnd` and softens the faint repeated diagonal crack on long vertical runs (keep recipe overrides in `ORDERS.md` if tuned).
  3. Verify coping tone in-game beside Zone 3 floor/gates and adjacent walls: arches match `style.png` cool blue-grey while coping is slightly warmer/neutral grey (closer to `order-16` for cohesion); apply a subtle cool coping adjustment only if needed in-game, never editing `docs/art-references/ref_option_a_crypt_wall.jpg`.
  4. Verify `NES`/`NSW`/`NESW` joins, `NE`/`NW` narrow arched corner pilasters, and row depth-sorting + open-end collisions in Zone 3.

## Order 20: Option A Wall: `ossuary_wall` — Zone 4 bone-pale arcade with skulls, with pillar

**Used for:** all Zone 4 walls: the left half of the run gives the skull squares (`wall_ossuary_wall`), the right half the plain squares (`wall_ossuary_wall_plain`), and gate pillar frame `3`. The game keeps its irregular order of 1 or 2 plain squares between skull squares.
**Becomes:** `public/assets/tiles/wall_ossuary_wall.png` and `public/assets/tiles/wall_ossuary_wall_plain.png`, 18 frames of `128x160` each (same kit as Order 16), plus `public/assets/tiles/gate_pillars.png` frame `3`.
**Pre-flight (no quota):** `npm run art:blueprint -- 20` writes both prepared files below.

**Attach, in this order** *(exactly 3 — Attempt 3 pre-flight files prepared without modifying `scripts/art/blueprint.mjs`)*
1. `docs/art-samples/work/order-20/refs/style_attempt3.png` (material, stone colour, and clean skull-with-crossed-X-bones style; cropped to exclude the centered pair, broken horizontal bone, and gate)
2. `docs/art-references/ref_option_a_stone_wall.jpg` (the approved kit: proportions, layout and pixel craft)
3. `docs/art-samples/work/order-20/blueprint_attempt3.png` (paint exactly over these 12 shapes, bold skull-and-X silhouettes in arches 2 & 3, and aligned coping front-lip bands)

**Prompt (paste as is)**

```text
Draw a modular kit of a bone-pale ossuary wall with a row of blind arches, two of them with skulls: paint over the 12 flat shapes of image 3, keeping every shape and every symbol at its exact place, size and outline. Image 1 shows the material, stone colour, and carved skull-with-crossed-X-bones style. Image 2 shows the same kit already finished in another material: copy its proportions, construction and crisp pixel craft, but not its material.

Style: dark-fantasy Victorian gothic hi-bit pixel art, 3/4 top-down view, light from the upper left, crisp dark outlines (#14151a to #1d2028), hard edges, painterly weathered surfaces. No blur, no glow, no half-transparent pixels, no new bright colours.

Material: pale bone-grey carved limestone with an olive tint, matching image 1. Not the grey masonry of image 2.

Construction of every wall piece, from top to bottom:
- Coping: large flat stones with a thin front lip matching the horizontal lip band in image 3, about 22-23% of the total height, dark joints between the stones.
- Front: a row of blind round arches (about 1:1.7) with thin columns. Inside each plain arch 4-5 courses of recessed ashlar. Low stone base.
- A tight dark contact line of 3-4 game px at the very bottom. No wide shadow on the ground.

Pieces:
- Top left: one continuous wall run, 2 squares long. Its left and right sides are straight cuts through the wall: no outline, no post and no darkening there. The two halves differ slightly in cracks and weathering.
- Top middle: the left and the right open end of the wall, each with a stone end-post, slightly higher than the wall.
- Top right: one free-standing gateway pillar, 48 game px wide at the cap, slender (about 1:3), of the same material as the wall.
- Far left: a vertical wall seen from above, only its flat coping: stones of about equal length one below the other, with straight horizontal dark joints about 44 game px apart. Same width everywhere.
- Lower left: the south end of a vertical wall: coping on top, then its narrow front face.
- Middle row: corner, T-piece and corner with the vertical wall running down. Its coping meets the horizontal coping at the same width, with clean mitred joints and no swelling.
- Bottom row: corner, T-piece and corner with the vertical wall coming from above.
- Coping height, the thin front lip and underside shadow of the coping, arch spring line, and base plinth line up at the exact same pixel heights across all 12 pieces (following image 3's horizontal bands exactly), so any two pieces stand side by side with zero vertical step.
- Keep the flat coping stone where T-pieces meet and the side edges of the vertical parts of the T-pieces clean and flat, with no extra carvings or protruding details.

Arch rules (critical, they make the wall repeat without a seam):
- The continuous run has exactly 6 equal blind round arches, 3 in the left half and 3 in the right half. A thin column stands exactly at the middle between arch 3 and arch 4, and half a column at the left and right cut edges.
- Exact contents of the 6 arches in the top-left continuous run, counted strictly from left to right (following image 3's silhouettes exactly):
  1. Arch 1 (far left): plain recessed ashlar masonry.
  2. Arch 2 (left half): carved skull with clean crossed X-bones below it, painted directly over the skull-and-X silhouette in arch 2 of image 3, matching image 1's skull and clean crossed X-bones.
  3. Arch 3 (left half): carved skull with clean crossed X-bones below it, painted directly over the skull-and-X silhouette in arch 3 of image 3, matching image 1's skull and clean crossed X-bones.
  4. Arch 4 (right half): plain recessed ashlar masonry.
  5. Arch 5 (right half): plain recessed ashlar masonry.
  6. Arch 6 (far right): plain recessed ashlar masonry.
- Every other piece (corners, T-pieces, open ends, south end, gateway pillar) has plain recessed blind arches matching image 3, filled only with plain ashlar masonry.

Do not add: text, numbers, labels, frames, grid lines, ground, grass, gates, characters, extra pieces, wall blocks thicker than one square. Draw ONLY the 12 shapes shown in image 3, leaving the space below the top-right pillar solid flat magenta (#FF00FF). The flat colours of image 3 must not remain visible.

Background: one flat bright magenta (#FF00FF) everywhere outside the stone, also between the pieces. No pink or violet in the art. Square 1:1 picture.
```

**Import recipe** (measures the pieces and joints itself; `--try` shows the candidate as the game will use it):

```json
[
  {
    "source": "docs/art-references/ref_option_a_ossuary_wall.jpg",
    "key": "magenta",
    "sheet": "public/assets/tiles/wall_ossuary_wall.png",
    "secondSheet": "public/assets/tiles/wall_ossuary_wall_plain.png",
    "ground": "public/assets/tiles/tile_path_0.png",
    "wallKit": {"cornerFronts": "tee"},
    "pillars": {"sheet": "public/assets/tiles/gate_pillars.png", "frames": {"horizontal": 3}},
    "blueprint": {"style": {"from": "docs/art-references/ref_option_b_unified_walls.jpg", "crop": [460, 387, 425, 352]}, "colours": ["#b0ab9a", "#77735f", "#55523f"], "arches": "round", "skulls": [1, 2], "pillar": true}
  }
]
```

**QA checklist**
- `npm run art:import -- 20 --try <raw>` passes. Look at `yard.png` first: no seams, no shifted courses, no swelling corners.
- Vertical run as wide as the coping is high; same heights in all pieces; no leftover blueprint colours or magenta.
- Skulls only in arches 2 and 3 of the run; the whole right half and all other pieces are plain.
- 6 equal arches, a column exactly in the middle and at both cut edges.
- Arches also in corners and T-pieces.
- `yard.png` beside `docs/art-samples/work/order-16/import/yard.png`: same pixel size, outline and height.

**Attempt 1 QA (2026-12-26):** `art:import -- 20 --try docs/art-samples/candidates/order-20-attempt-1.jpg` **PASS** (0 `FAIL`; `NOTE vertical run: joints at 331,412,480,552,622,699, used {"northEnd":552,"first":[412,622],"second":[480,699]}`).
- **Junctions & crossing (`yard.png`):** `NES`, `NSW`, and the 4-way crossing (`NESW`) are clean and undecorated on the flat coping stone where the walls meet and along the side edges of the vertical `T_N`/`T_S` arms, with no swelling or shifted outlines.
- **BLOCKER — Misplaced skulls in `run` (split defect):** Raw `run` has 6 equal round arches, **but the skulls sit in arches 3 and 4 (straddling the center seam) instead of arches 2 and 3**:
  - Left half (`wall_ossuary_wall.png`): `plain, plain, skull + crossed X-bones` (1 skull).
  - Right half (`wall_ossuary_wall_plain.png`): `skull + broken single horizontal bone (copied from style.png), plain, plain` — **NOT plain!**
  - In `yard.png`, where `frame 10` meets `frame 16`, two skulls appear immediately adjacent across the tile seam.
- **Other checks:** All other pieces (corners, T-pieces, end-posts, vertical run, `southEnd`, top-right pillar) have zero skulls and round/narrow blind arches. Material matches `style.png` (bone-pale olive-tinted limestone) and height/outline/pixel craft match `order-16/import/yard.png`. Zero magenta residue, zero leftover blueprint flat colours.
- **Minor flaws:** (1) Raw sheet also generated 2 extra vertical pillar pieces in the right column (middle & bottom rows), ignored by `art:import`. (2) Slight ~1–2 px coping bottom-lip height difference between `run` (`EW`) and `NEW`/`SE`/`SW` coping (most visible side-by-side in `compare.png` row 2 cols 3–4).
- **Recommendation:** Do **not** approve as-is for `wall_ossuary_wall_plain`. Either **(a) Reject & Retry Attempt 2** specifying explicitly that the **left half** (arches 1–3) holds skulls (only arches 2 and 3, both crossed bones) and the **right half** (arches 4–6) is **100% plain ashlar with zero skulls in arch 4**, plus leaving the right margin below the top-right pillar empty magenta; OR **(b)** only if user explicitly prefers avoiding a retry, have Claude Code build `wall_ossuary_wall_plain` from clean plain arches (non-pure stitched edit, currently not approved).
- **Rejected (Attempt 1) -> Attempt 2 fix (2026-12-26):** Root cause: `style.png` centered its 2 skulls, so the model placed skulls in arches 3 & 4 straddling the center seam instead of left-half arches 2 & 3 (putting a skull with a partial horizontal bone into `wall_ossuary_wall_plain`); it also copied 2 extra right-column vertical pillars from `ref_option_a_stone_wall.jpg` and showed a ~1–2 px coping lip step between `run` and `NEW`/`SE`/`SW`. Prompt updated for Attempt 2 with: (1) explicit pixel-aligned coping lip/arch spring/plinth bands and clean flat T-piece coping/vertical sides; (2) explicit left-half-only rule putting skulls with clean crossed X-bones strictly in arches 2 & 3 and keeping arches 4–6 100% plain ashlar (never mirroring `style.png`'s centering); (3) explicit instruction to omit image 2's 2 extra right-column vertical pillars and leave the right margin below the top-right pillar flat magenta.

**Attempt 2 QA (2026-12-26):** `docs/art-samples/candidates/order-20-attempt-2.jpg` (`1024x1024` JPEG, `1494450 bytes`). `art:import -- 20 --try docs/art-samples/candidates/order-20-attempt-2.jpg` **PASS** (0 `FAIL`; `NOTE vertical run: joints at 331,412,480,552,622,699, used {"northEnd":552,"first":[412,622],"second":[480,699]}`).
- **Right margin fix verified:** `0 / 83148` non-magenta pixels below the top-right pillar — the 2 extra right-column vertical pillars from Attempt 1 are completely gone.
- **Junctions & crossing (`yard.png`):** `NES`, `NSW`, and the 4-way crossing (`NESW`) are clean and undecorated on the flat coping stone where the walls meet and along the vertical `T_N`/`T_S` side edges, with no swelling or protrusions.
- **BLOCKER — Skulls STILL centered in arches 3 and 4 (same split defect as Attempt 1):** Verified with a 6-column grid overlay across raw `run` (`bbox 42,32–459,253`, `418x222`, midline `x=251` lands cleanly on the center column between arches 3 and 4):
  - **Arch 1 (left half):** plain ashlar.
  - **Arch 2 (left half):** plain ashlar.
  - **Arch 3 (left half → `wall_ossuary_wall`):** skull + clean crossed X-bones.
  - **Arch 4 (right half → `wall_ossuary_wall_plain`):** skull + broken/partial single horizontal bone (copied from `style.png`'s right-hand skull) — **NOT plain!**
  - **Arch 5 (right half):** plain ashlar.
  - **Arch 6 (right half):** plain ashlar.
  - In `yard.png`, everywhere `wall_ossuary_wall` meets `wall_ossuary_wall_plain`, **two skulls sit immediately adjacent across the tile seam** (`skull(X) | skull(broken)`).
- **Other honest flaws:** (1) Subtle ~2–3 px coping front-lip / recessed-shadow vertical step and brightness shift remains between `EW` (`run`) and `T_S` / `NESW` (`compare.png` row 2 col 3 and `yard.png` beside `NESW`). (2) Arches are gently pointed/ogival (matching `style.png`) rather than strictly semicircular round arches as specified in the prompt and blueprint.
- **Other checks:** 6 equal arches with a full center column and half-columns at both cut edges; zero skulls/bones on all other pieces (corners, T-pieces, end-posts, vertical run, `southEnd`, top-right pillar); narrow blind arch present on `southEnd`, end-posts, and pillar; material matches `style.png` (bone-pale olive-tinted limestone); height/pixel craft/outline weight match `order-16/import/yard.png`; zero magenta residue; zero leftover blueprint flat colours.
- **Recommendation:** **Reject** — do **not** approve for `wall_ossuary_wall_plain`. Text instructions alone did not override `style.png`'s centered skulls & broken right-hand bone. Before Attempt 3, change the visual reference (e.g., edit/crop `refs/style.png` for pre-flight only without the centered skulls, or produce a clean single-row `run` Patch Sheet / adjust `wallKit` layout).
- **Rejected (Attempt 2) -> Root Cause & Attempt 3 Fix (2026-12-26):**
  1. **Visual prior in `refs/style.png` (`crop [460, 387, 425, 352]`):** shows a symmetrically centered 2-skull pair whose right-hand skull has a broken horizontal bone — visually overriding text placement rules in both Attempts 1 and 2.
  2. **Weak cue in `blueprint.png` (`scripts/art/blueprint.mjs`):** drew only two small, low-contrast grey circles (`r=29 px`) in arches 2 and 3, with no skull features or crossed X-bones.
  3. **Negative prompt reinforcement:** phrasing such as "DO NOT center..." and "never put a skull in arch 4, even though image 1 centers its skulls" kept attention on the unwanted centered-pair pattern.
  4. **Missing coping-lip guide band in `blueprint.png`:** no thin front-lip/underside-shadow guide line across horizontal wall pieces, allowing ~2–3 px shadow-step drift between `run` and `teeNorth`/`T_S`.
  - **Attempt 3 pre-flight fix (prepared & visually verified; `scripts/art/*` untouched):**
    - `docs/art-samples/work/order-20/refs/style_attempt3.png`: cropped `{left: 0, top: 60, width: 564, height: 900}` from `style.png` — keeps corner coping, vertical wall, south-end pillar, plain Arch 1, Column 1, Arch 2 (skull + clean crossed X-bones), and Column 2; removes 100% of Arch 3's broken bone, Arch 4, and the gate.
    - `docs/art-samples/work/order-20/blueprint_attempt3.png`: bold high-contrast bone-pale + dark-ink skull-and-crossed-X-bones silhouettes placed strictly in Arches 2 and 3 (`i=1, 2`) of `LAYOUT.run` (all other arches empty) plus aligned `4 game px` coping front-lip bands with `1 game px` underside shadow lines across all horizontal pieces.
    - Prompt rewritten to positive slot-by-slot instructions (Arches 1–6 enumerated explicitly, referencing Image 3's silhouettes and Image 1's clean crossed X-bones).
  - **Attempt 3 QA (2026-12-26):** Generated after 1 HTTP 503 1-minute wait (new rule persisted in `SKILL.md` & `AGENTS.md`). `docs/art-samples/candidates/order-20-attempt-3.jpg` (`1024x1024` JPEG, `1517505 bytes`). `art:import -- 20 --try docs/art-samples/candidates/order-20-attempt-3.jpg` **PASS** (0 `FAIL`; `NOTE vertical run: joints at 331,412,480,552,621,699, used {"northEnd":552,"first":[412,621],"second":[480,699]}`).
  - **BLOCKER FIXED — Exact 6-arch skull placement verified (`run` bbox `42,32–459,252`, `418x221`, midline `x=251` lands cleanly on the center column between arches 3 and 4):**
    - **Arch 1 (left half):** 100% plain ashlar.
    - **Arch 2 (left half → `wall_ossuary_wall`):** skull + **clean crossed X-bones**.
    - **Arch 3 (left half → `wall_ossuary_wall`):** skull + **clean crossed X-bones** (broken horizontal bone from Attempts 1 & 2 is completely gone).
    - **Arch 4 (right half → `wall_ossuary_wall_plain`):** 100% plain ashlar.
    - **Arch 5 (right half → `wall_ossuary_wall_plain`):** 100% plain ashlar.
    - **Arch 6 (right half → `wall_ossuary_wall_plain`):** 100% plain ashlar.
    - **`yard.png` tile seams:** **zero** adjacent skulls across any tile seam; every skull pair stays strictly inside its `wall_ossuary_wall` tile separated by plain arches.
  - **Junctions & crossing (`yard.png`):** `NES`, `NSW`, and `NESW` are clean and undecorated on the flat coping stone where the walls meet and along the vertical `T_N`/`T_S` side edges, with zero swelling or protrusions. Coping front-lip alignment across `NESW` → `plain` → `skull` is smooth.
  - **Other checks:** Zero skulls/bones on all non-run pieces (corners, T-pieces, end-posts, vertical run, `southEnd`, top-right pillar); narrow blind arch present on `southEnd`, end-posts, and pillar; olive-tinted bone limestone matches `style_attempt3.png` and Order 16 height/outline; zero magenta residue; zero leftover blueprint flat colours.
  - **Minor cosmetic notes:** (1) Right margin below top-right pillar contains 1 extra south-end pillar (`18719 / 83148` non-magenta px, copied from `ref_option_a_stone_wall.jpg`), ignored by `art:import`. (2) `SE`/`SW` (`southEast`/`southWest`) corner single arches are slightly wider/flatter-crowned than `run`/`T_N`/`T_S` (visible in `compare.png` row 1 col 6 and row 2 col 4, barely noticeable in `yard.png`). (3) `run` arches are gently pointed/ogival matching `style_attempt3.png` rather than strictly semicircular.
  - **Recommendation:** **STRONG APPROVE** — every Attempt 1 & 2 blocker is solved cleanly.
- **Approved & archived (2026-12-26):** `docs/art-references/ref_option_a_ossuary_wall.jpg` (Attempt 3, lossless copy). 
- **Integrated (2026-12-26):** recipe with `"cornerFronts": "tee"`. The arch of the `SE`/`SW` corners is wider in the picture than the game square and was cut in half there, so these two frames take the wall front of the T-piece of the same picture. The picture itself is unchanged.
- **Integration notes for Claude (`gk-art-brief` Part 2):**
  1. `npm run art:import -- 20` runs cleanly with 0 `FAIL` and no recipe overrides: `wallKit` + `secondSheet` outputs `public/assets/tiles/wall_ossuary_wall.png` (left half: Arch 1 plain, Arches 2 & 3 skull + clean crossed X-bones), `public/assets/tiles/wall_ossuary_wall_plain.png` (right half: Arches 4–6 100% plain ashlar), and updates `public/assets/tiles/gate_pillars.png` frame `3`. The 1 extra south-end pillar in the raw right margin is ignored automatically.
  2. In Zone 4, keep the irregular 1–2 plain-square alternation between `wall_ossuary_wall` and `wall_ossuary_wall_plain` and verify zero adjacent skulls across tile seams, clean `NES`/`NSW`/`NESW` joins, `SE`/`SW` corner arches, and open-end collisions / row depth-sorting.
  3. Optional future tooling note (not required for Order 20 integration): Attempt 3's pre-flight fix (`docs/art-samples/work/order-20/refs/style_attempt3.png` cropped to exclude the centered 2-skull/broken-bone trap, plus `docs/art-samples/work/order-20/blueprint_attempt3.png` with explicit skull+X-bones silhouettes and a `4 game px` coping lip band) can optionally be folded into `scripts/art/blueprint.mjs` if another decorated wall kit is ever ordered.

## Order 21: Option A Wall: `catacomb_wall` — Zone 5 dark basalt arcade, with pillar

**Used for:** all Zone 5 walls, and gate pillar frame `4`.
**Becomes:** `public/assets/tiles/wall_catacomb_wall.png`, 18 frames of `128x160` (same kit as Order 16).
**Pre-flight (no quota):** `npm run art:blueprint -- 21` writes both prepared files below.

**Attach, in this order** *(exactly 3)*
1. `docs/art-samples/work/order-21/refs/style.png` (material and style)
2. `docs/art-references/ref_option_a_stone_wall.jpg` (the approved kit: proportions, layout and pixel craft)
3. `docs/art-samples/work/order-21/blueprint.png` (paint exactly over these shapes)

**Prompt (paste as is)**

```text
Draw a modular kit of a dark basalt catacomb wall with a row of blind pointed arches: paint over the 12 flat shapes of image 3, keeping every shape at exactly its place, size and outline. Image 1 shows the material and style. Image 2 shows the same kit already finished in another material: copy its proportions, its construction and its crisp pixel craft, but not its material.

Style: dark-fantasy Victorian gothic hi-bit pixel art, 3/4 top-down view, light from the upper left, crisp dark outlines (#14151a to #1d2028), hard edges, painterly weathered surfaces. No blur, no glow, no half-transparent pixels, no new bright colours.

Material: dark blue-black basalt with slate-blue coping, exactly as in image 1. Clearly darker than image 2, but the stones stay readable. Not the grey masonry of image 2.

Construction of every wall piece, from top to bottom:
- Coping: large flat stones with a thin front lip, about 22-23% of the total height, dark joints between the stones.
- Front: a row of slender pointed blind arches (about 1:1.7) with heavy round columns. Inside each arch 4-5 courses of dark recessed ashlar. Low basalt base.
- A tight dark contact line of 3-4 game px at the very bottom. No wide shadow on the ground.

Pieces:
- Top left: one continuous wall run, 2 squares long. Its left and right sides are straight cuts through the wall: no outline, no post and no darkening there. The two halves differ a little in cracks and weathering.
- Top middle: the left and the right open end of the wall, each with a stone end-post, slightly higher than the wall.
- Top right: one free-standing gateway pillar, 48 game px wide at the cap, slender (about 1:3), of the same material as the wall.
- Far left: a vertical wall seen from above, only its flat coping: stones of about equal length one below the other, with straight horizontal dark joints about 44 game px apart. Same width everywhere.
- Lower left: the south end of a vertical wall: coping on top, then its narrow front face.
- Middle row: corner, T-piece and corner with the vertical wall running down. Its coping meets the horizontal coping at the same width, with clean mitred joints and no swelling.
- Bottom row: corner, T-piece and corner with the vertical wall coming from above.
- Coping height, front rows and base line up exactly between all pieces, so any two can stand side by side.

Arch rules (critical, they make the wall repeat without a seam):
- The continuous run has exactly 6 equal arches, 3 for each half. A column stands exactly at the middle of the run, and half a column at its left and right cut edge.
- All other pieces have the arches shown in the blueprint, also the corners and T-pieces: never plain masonry there.
- The end-posts and the pillar have one narrow pointed blind arch carved into their shaft. Strictly NO skulls and no bones anywhere.

Do not add: text, numbers, labels, frames, grid lines, ground, grass, gates, characters, extra pieces, wall blocks thicker than one square. Ignore the ground and the iron gate in image 1. The flat colours of image 3 must not remain visible.

Background: one flat bright magenta (#FF00FF) everywhere outside the stone, also between the pieces. No pink or violet in the art. Square 1:1 picture.
```

**Import recipe** (measures the pieces and joints itself; `--try` shows the candidate as the game will use it):

```json
[
  {
    "source": "docs/art-references/ref_option_a_catacomb_wall.jpg",
    "key": "magenta",
    "sheet": "public/assets/tiles/wall_catacomb_wall.png",
    "ground": "public/assets/tiles/tile_path_0.png",
    "wallKit": {},
    "pillars": {"sheet": "public/assets/tiles/gate_pillars.png", "frames": {"horizontal": 4}},
    "blueprint": {"style": {"from": "docs/art-references/ref_option_b_unified_walls.jpg", "crop": [902, 387, 425, 352]}, "colours": ["#4f5a6b", "#262c38", "#394252"], "arches": "pointed", "pillar": true}
  }
]
```

**QA checklist**
- `npm run art:import -- 21 --try <raw>` passes. Look at `yard.png` first: no seams, no shifted courses, no swelling corners.
- Vertical run as wide as the coping is high; same heights in all pieces; no leftover blueprint colours or magenta.
- No skull anywhere.
- 6 equal arches in the run, a column exactly in the middle and at both cut edges.
- Arches also in corners and T-pieces.
- Still readable at night: coping clearly lighter than the front.
- `yard.png` beside `docs/art-samples/work/order-16/import/yard.png`: same pixel size, outline and height.

**Attempt 1 QA (2026-12-26):** `docs/art-samples/candidates/order-21-attempt-1.jpg` (`1024x1024` JPEG, `1489089 bytes`). `art:import -- 21 --try docs/art-samples/candidates/order-21-attempt-1.jpg` **PASS** (0 `FAIL`; `NOTE vertical run: joints at 331,412,480,552,622,699, used {"northEnd":552,"first":[412,622],"second":[412,622]}`; `NOTE vertical run: only one drawing fits`).
- **Junctions & crossing (`yard.png`):** `NES`, `NSW`, and the 4-way crossing (`NESW`) are clean and undecorated on the flat slate-blue coping stone where the walls meet and along the vertical `T_N`/`T_S` side edges, with no swelling corners or protrusions.
- **Skulls/bones:** Strictly **zero** skulls or bones anywhere on the sheet.
- **Arches, material & night readability:** Excellent dark blue-black basalt front with clearly lighter slate-blue coping matching `style.png`, staying crisp and readable against cobblestones; height/outline/pixel scale match `order-16/import/yard.png`. Corners, T-pieces, end-posts, and top-right pillar all carry pointed blind arches; `southEnd` shows horizontal basalt stone courses matching `style.png`. Zero magenta residue, zero leftover blueprint flat colours.
- **Honest flaws / quirks to review:**
  1. **Oversized center column in continuous `run`:** Verified with a 6-column grid overlay across raw `run` (`bbox 41,31–459,256`, `419x226`, midline `x=250.5`): 6 equal pointed arches, half-columns at cut edges, **but the middle column is ~2× thicker than the inner columns with a jutting square plinth foot**. In `yard.png` long runs it repeats cleanly as a thick bay pier every 3 arches, **but** where `EW` meets `T_S` / `NESW` / corners (`compare.png` row 2 col 3), only half of that thick pier meets the slender arch border, creating a visible seam.
  2. **Minor coping-lip / arch-shape drift:** `compare.png` row 2 col 3 and `yard.png` beside `NESW` show a ~2–3 px step in the dark recessed shadow below the coping lip between `run` and `T_S`, and `T_S` / corner arches are slightly broader/cusped trefoil-pointed (echoing `style.png`) while `run` arches are tighter lancets.
  3. **Vertical run repeat:** `NOTE vertical run: only one drawing fits` — all vertical wall tiles repeat one stone-block drawing (`[412, 622]`). Reads cleanly in `yard.png` with subtle crack detail, though slightly more repetitive than Orders 16–20.
  4. **Extra right-margin pieces:** Raw sheet includes 2 extra vertical pillar/wall pieces below the top-right pillar (`35984 / 83148` non-magenta px, copied from `ref_option_a_stone_wall.jpg`); ignored by `art:import` and harmless for slicing.
- **Recommendation:** **Borderline Approve (or Retry Attempt 2 if you want uniform columns & matching arch silhouettes).** Visually strong, readable at night, zero skulls, clean `NES`/`NSW`/`NESW` joins, and passes `art:import` — decide whether the thick bay pier seam beside `T_S`/`NESW` and single vertical tile are acceptable as-is.
- **Approved & archived (2026-12-26):** `docs/art-references/ref_option_a_catacomb_wall.jpg` (Attempt 1, lossless copy). 
- **Integrated (2026-12-26):** no recipe changes. The run is 2 picture px lower than the arms of the pieces with a wall above; the importer now evens that out (was a 1 px step in the coping). The thick piers and the single vertical drawing stay as approved.
- **Integration notes for Claude (`gk-art-brief` Part 2):**
  1. `npm run art:import -- 21` runs cleanly with 0 `FAIL` and no recipe overrides: outputs `public/assets/tiles/wall_catacomb_wall.png` (18 frames of `128x160`) and updates `public/assets/tiles/gate_pillars.png` frame `4`. The 2 extra right-column vertical pillars in the raw sheet are ignored automatically.
  2. `art:import` logs `NOTE vertical run: only one drawing fits` (`first`/`second` both `[412, 622]`); check long vertical basalt walls in Zone 5 and leave as-is unless a custom `joints` override in `ORDERS.md` gives a cleaner second slice.
  3. Verify night-lighting readability in Zone 5 (dark blue-black basalt front vs lighter slate-blue coping), `NES`/`NSW`/`NESW` joins, half-pier transitions where `EW` meets `T_S`/`NESW`/corners, and open-end collisions / row depth-sorting.

---

## Patch Sheet

Single-cell misses from `Partial` multi-cell sheets are queued here and generated together in one cleanup Nano Banana call instead of regenerating entire sheets.

| Patch # | Source Order | Cell | What to fix | Status |
| :---: | :---: | :---: | :--- | :--- |
| 1 | Order 2 (`128x128`, magenta `#FF00FF`) | `R2C3` (`consecrated_bolt`) | Straight beam of pale gold light with complete, tapered ends well inside the cell safe-zone (no flat box-cropped corners). Must clearly read as a beam (distinct from `divine_judgment`'s vertical pillar) at `44x44`. | Approved |
| 2 | Order 3 (`64x64`, **magenta `#FF00FF`**) | `R1C2` (`healing_soul`) | Small pale-green spirit flame with crisp `#14151a` dark outline and strong `24x24` silhouette on dark cobblestones. Generate on **magenta `#FF00FF`** (not cyan) so `art:import`'s keying/despill preserves the full pale-green flame cleanly. | Approved |
| 3 | Order 13 (`128x128`, magenta `#FF00FF`) | `R3C2..R3C4` (`flame_1`, `flame_2`, `flame_3`) | Three animation frames of one bare low ground flame (orange with pale yellow core, same base and width, clearly different animated tongues). Strictly NO wooden campfire logs, NO sticks, NO fuel pile underneath — pure flame licking straight off the ground on flat `#FF00FF` magenta. | Open |

**Attempt 1 (Sampled, 2026-12-26):** `docs/art-samples/candidates/patch-wave2b-attempt-1.jpg` (`1344x756`, `16:9` aspect `1.7778`, `358473 bytes`, SHA-256 `4FBB7B484FE8D238F30FC90E3C5201EABD9F931BC0298014F5E467C72ADC6037`). Pre-flight: `docs/art-samples/work/patch-wave2b/blueprint.png` (`2048x1152`, `2x1`, magenta `#FF00FF`, `-CellPaddingPct 0.14`) with `docs/art-samples/work/patch-wave2b/refs/ref_1.jpg` (`ref_skill_icons_base.jpg`, `1344x756`) and `docs/art-samples/work/patch-wave2b/refs/ref_2_4x.png` (`station_chapel_altar.png`, `1024x772` `4x`; zero cyan references). Previews: `docs/art-samples/work/patch-wave2b/qa_sheet_order2.png`, `docs/art-samples/work/patch-wave2b/qa_sheet_order3.png`, `docs/art-samples/work/patch-wave2b/import/compare.png`.
- **Automated checks:**
  - `qa_candidate.ps1` (Order 2 `128x128` + `44x44` dark slot): `Input: 1344x756 (aspect 1.778), grid 2x1, key=magenta, mode=grid` | `Edge-touching warnings: none`.
  - `qa_candidate.ps1` (Order 3 `64x64` + `24x24` cobblestones): `Input: 1344x756 (aspect 1.778), grid 2x1, key=magenta, mode=grid` | `Edge-touching warnings: none`.
  - Note: `qa_sheet_*.png` stretches each `672x756` cell into a square; judge final proportions from `import/compare.png` (`convert.mjs` exact aspect-preserving `place()`).
  - Read-only `convert.mjs` dry-run (`key='magenta'`, `grid=[2,1]`, `kind='images'`, `keepColours=false`):
    - `C1 consecrated_bolt` (`128x128`, `area=672x756`, `srcM={"left":100,"top":142,"right":101,"bottom":134}`):
      - `scale=1`: `effScale=0.16931`, `band=8`, `outM=25/25/25/24`, `bbox=78x79 (60.9%x61.7%)`, `residue=0` => `PASS`
      - `scale=1.125`: `effScale=0.19048`, `band=7`, `outM=20/20/20/18`, `bbox=88x90 (68.8%x70.3%)`, `residue=0` => `PASS`
      - `scale=1.25`: `effScale=0.21164`, `band=7`, `outM=14/14/15/13`, `bbox=99x101 (77.3%x78.9%)`, `residue=0` => `PASS` *(neighbors: `lantern_flare` `105x99 / 82.0%x77.3%`, `divine_judgment` `82x106 / 64.1%x82.8%`)*
    - `C2 healing_soul` (`64x64`, `area=672x756`, `srcM={"left":257,"top":230,"right":257,"bottom":230}`):
      - `scale=1`: `effScale=0.08466`, `band=14`, `outM=25/20/25/19`, `bbox=14x25 (21.9%x39.1%)`, `residue=0` => `PASS`
      - `scale=1.125`: `effScale=0.09524`, `band=13`, `outM=24/18/24/18`, `bbox=16x28 (25.0%x43.8%)`, `residue=0` => `PASS`
      - `scale=1.45`: `effScale=0.12275`, `band=10`, `outM=22/14/22/14`, `bbox=20x36 (31.3%x56.3%)`, `residue=0` => `PASS` *(neighbors: `faith` `20x37 / 31.3%x57.8%`, `bile` `38x35 / 59.4%x54.7%`)*
- **Honest cell-by-cell audit:**
  - `C1 consecrated_bolt`: **Pass (minor style & despill notes).** Completely fixes Order 2's flat box-cropped corners — both the upper-left tail and every starburst ray tip terminate cleanly well inside the cell with generous margins and zero leaked blueprint lines. Unmistakably reads as a ~45° diagonal beam (distinct from `divine_judgment`'s vertical pillar) at `44x44` on `#14151a`. Minor notes: (1) two small swept-back barbs near the upper-left tapered point give the tail a slightly spear/arrow-like hint rather than a plain beam tail; (2) magenta despill shifts the raw pale-gold rim and starburst ray tips warmer peach-amber (harmonizes with `lantern_flare`'s warm despill in Order 2); (3) at `scale=1` it fills `61%` vs `77–83%` neighbors — recommend `"scale": 1.25` (or `1.125`) in the Mode B recipe.
  - `C2 healing_soul`: **Pass (minor size & wispy-tip notes).** Completely fixes Order 3's cyan keying erosion — full pale mint-green spirit flame body and tail survive `convert.mjs` with `residue=0`, crisp dark bottom/side outline, and clear bright contrast against dark cobblestones. Minor notes: (1) drawn small in its cell (`14x25 px` at `scale=1`, smaller than `faith` `20x37 px` and `bile` `38x35 px`) — recommend `"scale": 1.45` in the Mode B recipe to match `faith`'s height (`20x36 px`); (2) two tiny detached side wisps present in the raw JPG are dropped during `0.085x` downscale / `MIN_SPECK_PX=6` cleanup (cleaner `24x24` silhouette); (3) the very top thin dark outline softens to jade-green after area downscale.
- **Recommendation:** **Approve both** (0-quota scaling option: `"scale": 1.25` for Order 2 Part 2 `consecrated_bolt`, `"scale": 1.45` for Order 3 Part 2 `healing_soul`), ready for Mode B archival.

**Wave 2B Patch batch (Approved & archived, 2026-12-26):** Losslessly archived to `docs/art-references/ref_wave2b_patch.jpg` (SHA-256 `4FBB7B484FE8D238F30FC90E3C5201EABD9F931BC0298014F5E467C72ADC6037`). Order 2 (`"scale": 1.25` for `consecrated_bolt`) and Order 3 (`"scale": 1.45` for `healing_soul`) are now `Approved` with 2-part JSON import recipes (`ref_*_base.jpg` + `ref_wave2b_patch.jpg`). Hand off to Claude Code with `Integrate approved order 2.` and `Integrate approved order 3.`. Next art wave: **Wave 3 — Order 7 (Standard graves `1x2`, gate for Order 8)**.

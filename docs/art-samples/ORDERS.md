# Nano Banana orders (2026-12-25)

All graphics the game still needs. Each order is one image: fulfill via Antigravity's `gk-art-fulfill` skill (paste `docs/art-samples/ART_RESUME.txt` into a fresh session), or attach the prepared files, paste the prompt into Gemini, and bring the result back. Every result goes through Sample-and-Approve (compare, place beside its real neighbours, your approval) before it enters the game. Paths are relative to `C:\Users\11mic\Desktop\Projekty\GraveKeeper\`.

**Single-session mode & status lifecycle:** Work `1–2` independent orders per fresh session using [ART_RESUME.txt](ART_RESUME.txt). Statuses move `Open` → `Sampled` → `Partial` (good cells kept, misses queued in `## Patch Sheet`) or `Approved` (archived to `docs/art-references/`) → `Integrated` (sliced into `public/assets/` with `npm run art:import -- <N>` and wired by Claude via `gk-art-brief` Part 2). The **Import recipe** in an order controls the slicing ([fields](../../scripts/art/README.md)).

**Suggested quota-safe rollout:** Pilot: **1 + 4** → Wave 2: **5 + 6** + **2 + 3** (all Integrated) → Wave 3: **7** (gate) → Wave 4: **8 + 9 + 10** → Wave 5: **11 + 12**, plus 1 final **Patch Sheet** if any single cells missed.

| # | Image | Aspect | Key | Depends on | Status | Attempts | Candidate |
| :---: | :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| 1 | Item icons | `1:1` | `#00FFFF` | none | Integrated | 2 | docs/art-references/ref_item_icons_base.jpg + docs/art-references/ref_item_icons_row3_patch.jpg |
| 2 | Skill icons | `16:9` *(pad)* | `#FF00FF` | none | Integrated | 1 | docs/art-references/ref_skill_icons_base.jpg + docs/art-references/ref_wave2b_patch.jpg |
| 3 | Pickups and money | `3:2` | `#00FFFF` | none | Integrated | 1 | docs/art-references/ref_pickups_base.jpg + docs/art-references/ref_wave2b_patch.jpg |
| 4 | Ghoul | `4:5` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_zombie_ghoul_spritesheet.jpg |
| 5 | Blight Spitter | `4:5` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_zombie_blight_spitter_spritesheet.jpg |
| 6 | Dread Brute | `4:5` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_zombie_dread_brute_spritesheet.jpg |
| 7 | Standard graves `1x2` | `1:1` | `#FF00FF` | none | Open | 0 | — |
| 8 | Large graves `2x2` | `16:9` *(pad)* | `#FF00FF` | Order 7 Approved | Open | 0 | — |
| 9 | Keeper shooting | `4:5` | `#00FFFF` | none | Open | 0 | — |
| 10 | Keeper portrait | `2:3` | `#00FFFF` | none | Open | 0 | — |
| 11 | App icon | `1:1` | `opaque` | none | Open | 0 | — |
| 12 | Vertical ivy, Zone 1 ([separate order](zone1-vertical-ivy/nano_banana_brief.md)) | `9:16` *(pad)* | `#FF00FF` | none | Open | 0 | — |
| 13 | Skill effects: falling objects and impacts | `1:1` | `#FF00FF` | none | Open | 0 | — |
| 14 | Skill effects: ground marks and rune ring | `3:2` | `#FF00FF` | none | Open | 0 | — |
| 15 | Skill effects: the four older skills | `1:1` | `#FF00FF` | Order 13 Approved | Open | 0 | — |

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

---
## Order 8: Large graves 2x2

**Used for:** the big landmark graves, 2 by 2 squares. Now enlarged `1x1` art.
**Becomes:** 7 images, `256x256 px` each, in `public/assets/tiles/`
**Pre-flight:** pad to a `16:9` blueprint (`4x2` grid) via `prepare_order.ps1` (`2048x1152`). Its cells are `512x576`; the art stays in the middle square of each cell, and the recipe's `scale` brings it back to full size. **Depends on:** Order 7 `Approved`.

**Attach, in this order**
1. `docs/art-references/ref_graves_spikes_decals.jpg` (the approved graves: style and steps between tiers)
2. `public/assets/tiles/tile_path_0.png` (the ground beside the graves)
3. `docs/art-references/ref_option_b_unified_walls.jpg` (the walls near the graves; the stone must fit, the shape must differ)
4. `(the approved result of Order 7)` (the same graves in the standard size)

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

## Patch Sheet

Single-cell misses from `Partial` multi-cell sheets are queued here and generated together in one cleanup Nano Banana call instead of regenerating entire sheets.

| Patch # | Source Order | Cell | What to fix | Status |
| :---: | :---: | :---: | :--- | :--- |
| 1 | Order 2 (`128x128`, magenta `#FF00FF`) | `R2C3` (`consecrated_bolt`) | Straight beam of pale gold light with complete, tapered ends well inside the cell safe-zone (no flat box-cropped corners). Must clearly read as a beam (distinct from `divine_judgment`'s vertical pillar) at `44x44`. | Approved |
| 2 | Order 3 (`64x64`, **magenta `#FF00FF`**) | `R1C2` (`healing_soul`) | Small pale-green spirit flame with crisp `#14151a` dark outline and strong `24x24` silhouette on dark cobblestones. Generate on **magenta `#FF00FF`** (not cyan) so `art:import`'s keying/despill preserves the full pale-green flame cleanly. | Approved |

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

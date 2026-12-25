# Nano Banana orders (2026-12-25)

All graphics the game still needs. Each order is one image: fulfill via Antigravity's `gk-art-fulfill` skill (paste `docs/art-samples/ART_RESUME.txt` into a fresh session), or attach the prepared files, paste the prompt into Gemini, and bring the result back. Every result goes through Sample-and-Approve (compare, place beside its real neighbours, your approval) before it enters the game. Paths are relative to `C:\Users\11mic\Desktop\Projekty\GraveKeeper\`.

**Single-session mode & status lifecycle:** Work `1–2` independent orders per fresh session using [ART_RESUME.txt](ART_RESUME.txt). Statuses move `Open` → `Sampled` → `Partial` (good cells kept, misses queued in `## Patch Sheet`) or `Approved` (archived to `docs/art-references/`) → `Integrated` (sliced into `public/assets/` with `npm run art:import -- <N>` and wired by Claude via `gk-art-brief` Part 2). The **Import recipe** in an order controls the slicing ([fields](../../scripts/art/README.md)).

**Suggested quota-safe rollout:** Pilot: **1 + 4** → Wave 2: **5 + 6 + 2** *(optional: merge 10 skills + 6 pickups into one `4x4` `1:1` sheet to save 1 call)* → Wave 3: **7** (gate) → Wave 4: **8 + 9 + 10** → Wave 5: **3 (if separate) + 11 + 12**, plus 1 final **Patch Sheet** if any single cells missed.

| # | Image | Aspect | Key | Depends on | Status | Attempts | Candidate |
| :---: | :--- | :---: | :---: | :--- | :--- | :---: | :--- |
| 1 | Item icons | `1:1` | `#00FFFF` | none | Integrated | 2 | docs/art-references/ref_item_icons_base.jpg + docs/art-references/ref_item_icons_row3_patch.jpg |
| 2 | Skill icons | `16:9` *(pad)* | `#FF00FF` | none | Open | 0 | — |
| 3 | Pickups and money | `3:2` | `#00FFFF` | none | Open | 0 | — |
| 4 | Ghoul | `4:5` | `#FF00FF` | none | Integrated | 2 | docs/art-references/ref_zombie_ghoul_spritesheet.jpg |
| 5 | Blight Spitter | `4:5` | `#FF00FF` | none | Open | 0 | — |
| 6 | Dread Brute | `4:5` | `#FF00FF` | none | Open | 0 | — |
| 7 | Standard graves `1x2` | `1:1` | `#FF00FF` | none | Open | 0 | — |
| 8 | Large graves `2x2` | `16:9` *(pad)* | `#FF00FF` | Order 7 Approved | Open | 0 | — |
| 9 | Keeper shooting | `4:5` | `#00FFFF` | none | Open | 0 | — |
| 10 | Keeper portrait | `2:3` | `#00FFFF` | none | Open | 0 | — |
| 11 | App icon | `1:1` | `opaque` | none | Open | 0 | — |
| 12 | Vertical ivy, Zone 1 ([separate order](zone1-vertical-ivy/nano_banana_brief.md)) | `9:16` *(pad)* | `#FF00FF` | none | Open | 0 | — |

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
**Pre-flight:** pad to a `16:9` blueprint (`5x2` grid) via `prepare_order.ps1` so cells remain square without aspect distortion. *(Optional quota saver: combine these 10 icons + Order 3's 6 pickups into one `4x4` `1:1` sheet.)*

**Attach, in this order**
1. `public/assets/sprites/keeper_spritesheet.png` (style and equipment of the Keeper)
2. `public/assets/sprites/station_chapel_altar.png` (holy light and gold)
3. `public/assets/sprites/station_weapons_master.png` (iron and leather)

**Prompt (paste as is)**

```text
Draw one sheet of 10 skill icons for a gothic graveyard game. The top row is martial (steel, gunsmoke, muted red), the bottom row is holy (pale gold, candle light, muted blue).

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: landscape canvas 2560x1024, a grid of 5 columns and 2 rows, each cell 512x512 (128x128 at 4x enlargement).
Row 1: (1) Shovel Sweep: a spade with a wide curved swing trail; (2) Evade Roll: a wide-brimmed hat and coat tail in a round motion trail, no face; (3) Fan Volley: seven bullets spreading in a fan; (4) Gravebreaker Shot: one heavy bullet smashing through a headstone; (5) Lead Tempest: a circle of silver bullets raining down.
Row 2: (1) Sanctuary Ward: a round holy shield with a cross; (2) Hallowed Chains: glowing chains crossing over a circle; (3) Consecrated Bolt: a straight beam of pale gold light; (4) Lantern Flare: a breaking lantern with a ring of flames; (5) Divine Judgment: a pillar of dawn light striking the ground.

Rules:
- One object per cell, centred, filling about 80% of the cell, nothing touching the cell edge.
- Every object must be recognisable at 44x44 px: strong silhouette, few details, clear light-dark contrast. It will stand on a very dark slot.
- All icons share one scale, outline weight and light direction, so they read as one set.
- No slot background, no border, no glow around the object unless named. No faces, no full characters.
- Motion trails and light are solid pixel shapes, not soft glows.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** do Lead Tempest and Fan Volley look different? Is Consecrated Bolt clearly a beam, and Divine Judgment a pillar?

**Import recipe** (not part of the prompt; used by `npm run art:import -- 2`)

```json
[
  {
    "source": "docs/art-references/ref_skill_icons.jpg",
    "key": "magenta", "grid": [5, 2], "size": [128, 128],
    "out": "public/assets/ui/icon_{name}.png",
    "cells": [
      "shovel_sweep", "evade_roll", "fan_volley", "gravebreaker_shot", "lead_tempest",
      "sanctuary_ward", "hallowed_chains", "consecrated_bolt", "lantern_flare", "divine_judgment"
    ]
  }
]
```

---
## Order 3: Pickups and money

**Used for:** loot on the ground at night, bile shots, and the resource bar. Now simple shapes drawn by code or CSS.
**Becomes:** 6 sprites, `64x64 px` each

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

**Import recipe** (not part of the prompt; used by `npm run art:import -- 5`)

```json
[
  {
    "source": "docs/art-references/ref_zombie_blight_spitter_spritesheet.jpg",
    "key": "magenta", "grid": [4, 4], "size": [128, 160], "feetRow": 152,
    "sheet": "public/assets/sprites/zombie_blight_spitter_spritesheet.png",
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

**Import recipe** (not part of the prompt; used by `npm run art:import -- 6`)

```json
[
  {
    "source": "docs/art-references/ref_zombie_dread_brute_spritesheet.jpg",
    "key": "magenta", "grid": [4, 4], "size": [128, 160], "feetRow": 152,
    "sheet": "public/assets/sprites/zombie_dread_brute_spritesheet.png",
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
- The grave fills the full width of its cell except for about 6 px (native) on each side, and its full length. Gables and crosses may rise at the top but stay inside the cell.
- Graves become richer from tier to tier, but keep one stone colour family. Stone blocks have the same size as in image 1.
- They must read as free-standing graves, never as a piece of wall.
- No grass or earth outside the stone border. No characters, no zombies.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** same footprint in every cell, tiers 4 and 5 clearly better than tier 3, stone blocks the same size as in the approved picture.

---
## Order 8: Large graves 2x2

**Used for:** the big landmark graves, 2 by 2 squares. Now enlarged `1x1` art.
**Becomes:** 7 images, `256x256 px` each, in `public/assets/tiles/`
**Pre-flight:** pad to a `16:9` blueprint (`4x2` grid) via `prepare_order.ps1` so cells remain square without aspect distortion. **Depends on:** Order 7 `Approved`.

**Attach, in this order**
1. `docs/art-references/ref_graves_spikes_decals.jpg` (the approved graves: style and steps between tiers)
2. `public/assets/tiles/tile_path_0.png` (the ground beside the graves)
3. `docs/art-references/ref_option_b_unified_walls.jpg` (the walls near the graves; the stone must fit, the shape must differ)
4. `(the approved result of Order 7)` (the same graves in the standard size)

**Prompt (paste as is)**

```text
Draw the seven graves of image 4 as large family graves, two squares wide and two squares long, in the same style, materials and tier steps. Design them for the wide shape (double slab, wider gable); do not stretch the narrow ones.

Style: dark-fantasy Victorian gothic hi-bit pixel art, matching the attached images exactly in pixel size, outline weight and shading. Crisp dark outlines (#14151a to #1d2028), painterly weathered stone, wood, iron and cloth, light from the upper left, hard edges. No blur, no anti-aliased haze, no half-transparent pixels, no new bright colours.

Layout: landscape canvas 2048x1024, a grid of 4 columns and 2 rows, each cell 512x512 (256x256 at 2x enlargement).
Top row, left to right: (1) empty plot: open rectangular grave pit with a low stone border and fresh dark earth inside; (2) Earth Grave: the same border with a full earth mound and a wooden cross at the head; (3) Stone Headstone: grass inside the border and an arched headstone at the head; (4) Stone Tomb: a closed stone slab with a small gothic gable at the head.
Bottom row, left to right: (1) Reinforced Crypt: the tomb with heavy iron bands and corner bolts across the slab and a barred gable; (2) Hallowed Vault: the richest grave, pale stone, dull gold inlay and a small carved angel at the head; (3) Consecrated Grave: a stone tomb with a lit candle in the gable and a warm golden sacred sign glowing on the slab; (4) nothing, only background.

Rules:
- All graves have exactly the same outer footprint and position in their cell; only the content changes. The head is at the top.
- The grave fills the full width of its cell except for about 6 px (native) on each side, and its full length. Gables and crosses may rise at the top but stay inside the cell.
- Graves become richer from tier to tier, but keep one stone colour family. Stone blocks have the same size as in image 1.
- They must read as free-standing graves, never as a piece of wall.
- No grass or earth outside the stone border. No characters, no zombies.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** same footprint in every cell, tiers 4 and 5 clearly better than tier 3, stone blocks the same size as in the approved picture. Compare with Order 7.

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

---

## Order 12: Vertical ivy, Zone 1

The full order is in [zone1-vertical-ivy/nano_banana_brief.md](zone1-vertical-ivy/nano_banana_brief.md), with its attachments in the same folder. **Pre-flight:** pad `source_strip.png` (`512x2048`, `1:4`) onto a native `9:16` magenta canvas via `prepare_order.ps1 -PadSource` before sending, so Nano Banana does not crop the wall ends.

---

## Patch Sheet

Single-cell misses from `Partial` multi-cell sheets are queued here and generated together in one cleanup Nano Banana call instead of regenerating entire sheets.

| Patch # | Source Order | Cell | What to fix | Status |
| :---: | :---: | :---: | :--- | :--- |
| — | — | — | *(none yet)* | — |

# Nano Banana orders (2026-12-25)

All graphics the game still needs. Each order is one image: attach the files, paste the prompt into Gemini, and bring the result back. Every result goes through Sample-and-Approve (compare, place beside its real neighbours, your approval) before it enters the game. Paths are relative to `C:\Users\11mic\Desktop\Projekty\GraveKeeper\`.

**Suggested order:** 1 first, because the new Blacksmith needs it. Then 2 (skills), 4 to 6 (zombies), 7 and 8 (graves), and the rest.

| # | Image | Contents | Status |
| :---: | :--- | :--- | :--- |
| 1 | Item icons | 6 guns, 6 spades, 2 potions, spikes, lantern | Open |
| 2 | Skill icons | 10 skills | Open |
| 3 | Pickups and money | Relic, Healing Soul, rare item, Gold, Faith, bile | Open; now simple shapes drawn by code or CSS |
| 4 | Ghoul | walking sheet | Open |
| 5 | Blight Spitter | walking sheet | Open |
| 6 | Dread Brute | walking sheet | Open |
| 7 | Standard graves `1x2` | empty, tiers 1-5, consecrated | Open |
| 8 | Large graves `2x2` | empty, tiers 1-5, consecrated | Open, after 7 is approved |
| 9 | Keeper shooting | 4-way sheet | Open |
| 10 | Keeper portrait | Keeper Screen | Open |
| 11 | App icon | phone home screen | Open |
| 12 | Vertical ivy, Zone 1 | [separate order](zone1-vertical-ivy/nano_banana_brief.md) | Open |

---
## Order 1: Item icons

**Used for:** inventory grid, Blacksmith, Keeper Screen, Building Bar, potion buttons. Now names.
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

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** can you tell all 6 spades apart at a small size? Do the rare guns share the shape of the normal ones?

---
## Order 2: Skill icons

**Used for:** skill bar, Weapons Master, Chapel Altar, Keeper Screen. Now names.
**Becomes:** 10 icons, `128x128 px` each, in `public/assets/ui/`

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

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** does each one still read at 24 px on the ground picture?

---
## Order 4: Ghoul walking sheet

**Used for:** the Ghoul at night. Now a tinted, scaled Shambler.
**Becomes:** `public/assets/sprites/zombie_ghoul_spritesheet.png`, `512x640 px`

**Attach, in this order**
1. `public/assets/sprites/zombie_shambler_spritesheet.png` (the approved Shambler: style, layout, scale and poses to follow)
2. `docs/art-references/ref_zombie_shambler_spritesheet.jpg` (its approved reference picture)
3. `public/assets/sprites/keeper_spritesheet.png` (the Keeper, only so that the new creature looks clearly different)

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
- Pallid, desaturated skin and cloth, so the creature stands out from dark soil and never resembles the dark-coated Keeper.
- One creature per cell. No weapons unless named, no blood splashes, no effects around it.
- It is lower than the Shambler: crouched, about 80% of its height in the cell.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** feet on one line in all rows, same height everywhere, silhouette recognisable at thumbnail size next to the Shambler, no pink fringe.

---
## Order 5: Blight Spitter walking sheet

**Used for:** the Blight Spitter at night. Now a tinted, scaled Shambler.
**Becomes:** `public/assets/sprites/zombie_blight_spitter_spritesheet.png`, `512x640 px`

**Attach, in this order**
1. `public/assets/sprites/zombie_shambler_spritesheet.png` (the approved Shambler: style, layout, scale and poses to follow)
2. `docs/art-references/ref_zombie_shambler_spritesheet.jpg` (its approved reference picture)
3. `public/assets/sprites/keeper_spritesheet.png` (the Keeper, only so that the new creature looks clearly different)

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
- Pallid, desaturated skin and cloth, so the creature stands out from dark soil and never resembles the dark-coated Keeper.
- One creature per cell. No weapons unless named, no blood splashes, no effects around it.
- Toxic green only on the pustules and jaw, as solid pixel highlights, visible from all four sides.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** feet on one line in all rows, same height everywhere, silhouette recognisable at thumbnail size next to the Shambler, no pink fringe.

---
## Order 6: Dread Brute walking sheet

**Used for:** the Dread Brute at night. Now a tinted, scaled Shambler.
**Becomes:** `public/assets/sprites/zombie_dread_brute_spritesheet.png`, `512x640 px`

**Attach, in this order**
1. `public/assets/sprites/zombie_shambler_spritesheet.png` (the approved Shambler: style, layout, scale and poses to follow)
2. `docs/art-references/ref_zombie_shambler_spritesheet.jpg` (its approved reference picture)
3. `public/assets/sprites/keeper_spritesheet.png` (the Keeper, only so that the new creature looks clearly different)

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
- Pallid, desaturated skin and cloth, so the creature stands out from dark soil and never resembles the dark-coated Keeper.
- One creature per cell. No weapons unless named, no blood splashes, no effects around it.
- It is much broader than the Shambler and fills the cell height, but arms and armour stay inside the cell.

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** feet on one line in all rows, same height everywhere, silhouette recognisable at thumbnail size next to the Shambler, no pink fringe.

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

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
```

**Check in the result:** lay it over the walking sheet: hat and feet must not jump. The gun must stay in the same hand.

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

Background: one flat magenta (#FF00FF) everywhere outside the art, also in empty cells. No ground, no cast shadows on the background, no text, no numbers, no labels, no frames, no grid lines.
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

The full order is in [zone1-vertical-ivy/nano_banana_brief.md](zone1-vertical-ivy/nano_banana_brief.md), with its attachments in the same folder.

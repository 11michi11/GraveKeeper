# Art Direction & Asset Pipeline Specification — GraveKeeper

This document is the **single source of truth** for GraveKeeper's visual identity, figure-ground readability rules, lighting and shadow grammar, spritesheet contracts, Zone visual progression, and pre-rendered PNG asset manifest.

All visual assets—whether ground tiles, walls, monuments, graves, props, landmarks, or character/enemy spritesheets—must conform to this specification so the world reads as a cohesive, handcrafted game.

---

## 1. Master Style Anchor

- **Unified Visual Identity:** **Dark-fantasy Victorian gothic hi-bit pixel art** — crisp dark pixel outlines (`#14151a`–`#1d2028`), painterly weathered stone/wood/iron/cloth shading, and a classic **3/4 top-down RPG perspective**.
- **2× Hi-Res Texel Density:** Every logical `64×64` world square is backed by **`128×128 px`** artwork rendered at `0.5` world scale (`TILE_SIZE = 64`, `HI_RES_TILE_PX = 128`). Multi-square landmarks and character sprites follow the exact same pixel density so texel size never clashes across tiles, props, buildings, and characters.
- **Zero Procedural Canvas2D Production Textures:**
  - The legacy procedural Canvas2D texture generator (`src/game/assets/generateTerrainTextures.ts`) is **scheduled for complete retirement** during the graphics overhaul.
  - Every ground tile, wall variant, 1×1 small structure, walkable floor decal, plot/grave tier, locked gate, defense, environmental prop, landmark building, station, and character/enemy spritesheet **must be a purpose-made pre-rendered PNG asset** matching the fidelity of the existing landmark sprites (`public/assets/sprites/chapel_building.png`, `public/assets/sprites/station_blacksmith.png`, `public/assets/sprites/prop_oak_tree.png`, `public/assets/sprites/sprite_keeper.png`).
  - Static terrain tiles continue to be composited into `32×32`-tile (`2048×2048 px`) WebGL `RenderTexture` chunks in `GraveyardRenderer` at load time for mobile 60 FPS performance—only the source textures change from Canvas2D code to preloaded PNGs.
- **Mandatory Sample-and-Approve Gate for All New Graphics:**
  - **Every new graphic or tileset MUST be sampled and approved by the user before final production or integration.**
  - Never substitute programmatically synthesized or procedural flat textures for hand-crafted, purpose-made hi-bit pixel art—this applies equally to ground tiles, wall tops, vertical wall runs, corners, `2×2+` solid wall roofs/parapets, locked gates, enemies, props, and UI art.
  - Always present crisp visual concept samples first, incorporate user feedback, archive approved references in `docs/art-references/`, and only then produce and integrate final assets.

### 1.1 Canonical Visual Reference Library (In-Repo)

All new art generation, painting, and QA reviews must visually match these canonical in-repo references:

| Reference File | Role & What It Locks In |
| :--- | :--- |
| [`public/assets/sprites/chapel_building.png`](public/assets/sprites/chapel_building.png) | Central landmark fidelity anchor — weathered stonework, pitched slate shingles, warm amber windows, dark gothic outline weight. |
| [`public/assets/sprites/station_blacksmith.png`](public/assets/sprites/station_blacksmith.png) | Daytime station fidelity anchor — wrought iron, timber, warm hearth glow, grounded base with no synthetic shadow. |
| [`public/assets/sprites/prop_oak_tree.png`](public/assets/sprites/prop_oak_tree.png) | Organic foliage & bark shading anchor — dark-outlined gnarly silhouette and muted forest-slate palette. |
| [`public/assets/sprites/sprite_keeper.png`](public/assets/sprites/sprite_keeper.png) | Original Gravekeeper silhouette & costume anchor — wide-brim hat, charcoal Victorian coat, crimson scarf, belt lantern, revolver. |
| [`docs/art-references/ref_keeper_spritesheet.jpg`](docs/art-references/ref_keeper_spritesheet.jpg) | Approved **4×4 Gravekeeper walk-cycle spritesheet** style, proportions, costume clarity, and animation resolution anchor. |
| [`docs/art-references/ref_zombie_shambler_spritesheet.jpg`](docs/art-references/ref_zombie_shambler_spritesheet.jpg) | Approved **4×4 Shambler Zombie walk-cycle** baseline — distinct hunched silhouette and pale-sage/earth shroud palette contrasting against both the dark-cloaked Keeper and ground. |
| [`docs/art-references/ref_terrain_rich.jpg`](docs/art-references/ref_terrain_rich.jpg) | **Option A benchmark** — richly weathered gothic masonry, moss seams, plots, walls, and sculpted 1×1 monuments. |
| [`docs/art-references/ref_terrain_clean.jpg`](docs/art-references/ref_terrain_clean.jpg) | **Option B benchmark** — calmer, lower-noise walkable ground contrast and crisp obstacle silhouette readability. |
| [`docs/art-references/ref_late_zones_monuments.jpg`](docs/art-references/ref_late_zones_monuments.jpg) | Approved **late-game Zone progression** — `wall_iron_fence`, `wall_ossuary_wall`, `wall_catacomb_wall`, chained `tile_gate_locked`, glowing `struct_brazier`, and rune-etched `struct_obsidian_obelisk`. |
| [`docs/art-references/ref_graves_spikes_decals.jpg`](docs/art-references/ref_graves_spikes_decals.jpg) | Approved **grave tier progression** (`tile_grave_t1` wooden cross → `tile_grave_t2` arched headstone → `tile_grave_t3` ornate crypt tomb → `tile_grave_consecrated` candlelight & sacred sigil glow), `defense_spikes`, and flat walkable floor decals. |
| [`docs/art-references/ref_single_walls_z1.jpg`](docs/art-references/ref_single_walls_z1.jpg) | Approved 1-tile-thick `wall_hedge` & `wall_stone_wall` single walls (~`50px`-wide coping runs), corners, and T-junctions. |
| [`docs/art-references/ref_single_walls_iron.jpg`](docs/art-references/ref_single_walls_iron.jpg) | Approved 1-tile-thick `wall_iron_fence` & `wall_iron_grate` horizontal/vertical runs and carved stone corner posts. |
| [`docs/art-references/ref_single_walls_z2_z5.jpg`](docs/art-references/ref_single_walls_z2_z5.jpg) | Approved 1-tile-thick `wall_garden_wall`, `wall_crypt_wall`, `wall_ossuary_wall`, and `wall_catacomb_wall` slim coping & corners. |
| [`docs/art-references/ref_solid_2x2_z1_z3.jpg`](docs/art-references/ref_solid_2x2_z1_z3.jpg) | Approved solid `2×2+` parapet-framed bastions/thickets for Zones 1–3 (`hedge`, `stone_wall`, `garden_wall`, `crypt_wall`). |
| [`docs/art-references/ref_solid_2x2_z4_z5.jpg`](docs/art-references/ref_solid_2x2_z4_z5.jpg) | Approved solid `2×2+` bastions for Zones 4–5 (`ossuary_wall` with irregular 1–2 plain-bay skull spacing; `catacomb_wall` dark basalt without skulls). |

---

## 2. Figure-Ground Balance (Blended Option A + Option B Principle)

GraveKeeper is a high-tempo night action shooter played on both desktop monitors and mobile landscape screens. Terrain beauty must never compete with combat readability. All environment art follows a strict **blended Option A + Option B** separation:

1. **Walkable Ground (`tile_path_*`, `tile_dirt_*`, `tile_turf_*`, `tile_chapel_floor`):**
   - Lean toward **Option B** (`ref_terrain_clean.jpg`): calmer, lower-noise internal value contrast, subdued specular highlights, and unified mid-dark tonal bands so moving characters, zombies, traps, loot drops, and projectiles pop immediately—especially under Night lighting.
   - Blend in subtle **Option A** (`ref_terrain_rich.jpg`) craft: gentle organic mortar wear, restrained moss tufts along seams, and hand-painted dampness so floors remain rich and painterly rather than flat.
   - Must tile seamlessly across adjacent squares (with 2 deterministic variants `_0` / `_1` for `turf`, `path`, and `dirt` to break grid repetition).
   - **Organic Ground-Type Edge Transitions (`tile_path_*` ↔ `tile_dirt_*`, Pending 15:00 Sample-and-Approve):** Walkable terrain types (`tile_path_*` cobblestones vs. `tile_dirt_*` mossy dirt, plus outer `tile_turf_*` and Courtyard thresholds) **MUST NOT** meet along razor-sharp 90° grid borders. Wherever cobblestone path tiles border mossy dirt tiles (cardinal `N`/`E`/`S`/`W` edges and diagonal `NE`/`SE`/`SW`/`NW` corners), render **purpose-made hi-bit transparent edge/corner transition overlays** showing damp earth, creeping olive moss, tiny pebbles, and weathered/sunken border flagstones encroaching naturally into the cobblestone edge—making paths look authentically worn and overgrown rather than pasted squares. In strict accordance with the **Mandatory Sample-and-Approve Gate (Rule #9)**, a concept sample board must be reviewed and approved by the user first (scheduled for the `15:00` sample session, then archived in `docs/art-references/`) before producing and integrating the final transition overlay PNG sheet.
2. **Solid Architecture, Walls, Plots & 1×1 Monuments:**
   - Lean toward **Option A + Option B blend**: rich sculptural dark-gothic detail, clear 3/4 vertical face vs. top-plane contrast, crisp dark exterior silhouettes, and weathered moss/iron/bone craft so impassable cover and projectile blockers read at a glance.
   - Structural walls use **47-tile 8-neighbor Blob Auto-Tiling** (see Section 5.1) so adjacent walls never render as isolated horizontal-only strips; they join continuously horizontally and vertically and merge into solid filled blocks across `2×2+` clusters.
   - Walls and free-standing 1×1 structures are composited on top of grounded floor tiles (`tile_path_*` / `tile_dirt_*` / `tile_turf_*`) during chunk baking, so transparent edges blend naturally onto terrain without ever showing black seams.
3. **Chapel Courtyard Sanctuary Contrast (`tile_chapel_floor` & Enriched Courtyard Flooring):**
   - The central Chapel Courtyard **must look explicitly warmer and safer** than the surrounding graveyard zones.
   - `tile_chapel_floor` uses **dressed warm sandstone / cathedral flagstones** with cleaner joints, a slightly lighter inviting warm-stone value (`#6f6558`–`#8a7d6b` midtones with warm umber mortar), and minimal subtle edge moss—bathed in warm lantern glow from the Chapel and courtyard posts.
   - **Enriched Sanctuary Courtyard Requirement (Pending Sample-and-Approve alongside Orientation-Aware Multi-Tile Locked Gates):** The Chapel Courtyard floor must go beyond a single uniform repeating sandstone tile. It must incorporate **visible dressed walkways leading to every daytime station** (Blacksmith, Weapons Master, Chapel Altar, Sacrificial Altar, Chapel Bell) **and every Zone gate**, plus **subtle non-blocking sanctuary floor cosmetics** (such as a central carved stone medallion before the Chapel steps, varied weathered flagstones, delicate moss seams, fallen leaves, recessed iron drain grates, and subtle hearth/altar floor wear) while maintaining calm Option B walkable readability.
   - This creates an immediate spatial boundary and intuitive wayfinding between the welcoming **Sanctuary Hub** and the cold, damp slate-blue cobblestones (`tile_path_*`), muddy overgrown earth (`tile_dirt_*`), and dark outer turf (`tile_turf_*`) of the five graveyard Zones.

---

## 3. Shadows, Lighting & Depth Rules

### 3.1 Strict Ground Shadow Rule
- **Static objects NEVER cast synthetic ground shadow ellipses:** The central Chapel (`chapel_building`), all 5 multi-square stations, all walls, locked gates, grave plots, 1×1 small structures, Lantern Posts, and environmental props (`prop_oak_tree`, `prop_cypress_tree`, `prop_boulder`) must have **zero synthetic drop shadows** drawn underneath them in code or baked as detached floating ovals in PNGs.
- Grounding and volume for static art come exclusively from:
  1. Painted 3/4 perspective base contact shading inside the sprite itself,
  2. Natural placement over grounded terrain tiles, and
  3. Consistent Y-depth sorting (`setDepth(bottomY)` with bottom-center origin `(0.5, 1)` for tall landmarks, stations, lanterns, and props).
- **Moving characters ONLY cast subtle ground shadows:** Only the Gravekeeper and active zombies render a soft, subtle dark oval ground shadow beneath their feet at runtime to anchor walk-cycle locomotion against terrain. Character PNG spritesheets themselves must **not** bake ground shadows into the sprite frames.

### 3.2 Lighting & Color Grammar (Warm Sanctuary vs. Eerie Threat)
- **Warm Amber / Gold Light (`#f7c95c`, `#ffaa44`, `#ffd98a`):** Exclusively signals **sanctuary, faith, player tools, and safe guidance**:
  - Stained-glass / arched windows on `chapel_building` and forge hearth in `station_blacksmith`
  - Courtyard & player-placed `defense_lantern` (warm radial glow + night illumination)
  - `struct_brazier` embers (tactical landmark warmth in deeper zones)
  - `tile_grave_consecrated` (golden candlelight + subtle sacred sigil glow indicating 0 zombie spawns)
  - Keeper's belt lantern and holy Spirit skills
- **Pale Sickly / Eldritch Accents (`#7fa884`, `#8cc973`, `#6f8fd6`, `#8d6bd9`):** Signal **undead threat, corruption, and endgame depth**:
  - Subtle pale-green / sickly eye glints and Blight Spitter bile projectiles
  - Faint cold violet/cyan runes carved into Zone 5 `struct_obsidian_obelisk`
  - Unconsecrated grave eruption telegraphs during Night waves

---

## 4. Character & Enemy Spritesheet Standards

### 4.1 4×4 Grid & Technical Contract
All moving characters (Gravekeeper and all 4 zombie archetypes) use a standardized **4×4 spritesheet layout**:

| Row Index | Facing Direction | Frames (`0..3`) |
| :---: | :--- | :--- |
| **Row 0** | `down` (front-facing) | Idle / Contact → Step L → Passing → Step R |
| **Row 1** | `left` | Idle / Contact → Step L → Passing → Step R |
| **Row 2** | `right` | Idle / Contact → Step L → Passing → Step R |
| **Row 3** | `up` (back-facing) | Idle / Contact → Step L → Passing → Step R |

- **Dimensions:** `128×160 px` per cell (`512×640 px` full sheet) for humanoid characters—or higher integer-compatible hi-bit resolution where `sheetWidth = 4 × frameWidth` and `sheetHeight = 4 × frameHeight` with exact cell registration. Larger heavy enemies (e.g., `dread_brute`) may use a wider/taller uniform cell (e.g., `160×160 px` / `640×640 px`) if needed, scaled cleanly to world footprint.
- **Registration & Alignment:**
  - Consistent character scale across all 16 frames (no drifting height between rows).
  - Foot contact points anchored horizontally centered and consistently aligned to the bottom-center baseline of every cell so directional transitions and runtime ground shadows never jitter.
- **Clean Transparency & Zero Chroma Fringe:**
  - True 32-bit RGBA PNG with alpha transparency (`0` alpha outside the dark pixel outline).
  - If authored via chroma-key extraction (e.g., magenta/green backdrop), edges must be cleanly de-fringed and verified at 400% zoom so **zero** magenta, pink, or bright halo pixels remain on outlines.
  - **No baked ground shadows** inside sprite cells.

### 4.2 Character Silhouette & Palette Separation
- **Gravekeeper (`keeper_spritesheet.png` — reference: `docs/art-references/ref_keeper_spritesheet.jpg`):**
  - Upright resolute stance, dark tattered Victorian charcoal greatcoat, wide-brimmed hat with brass band, unmistakable **crimson scarf** focal accent, warm glowing **brass belt lantern**, and steel **revolver** held ready.
  - Warm lantern + crimson scarf guarantee instant player tracking in dark alleys even when surrounded.
- **Zombie Archetypes (Distinct Silhouettes & Pallid Palettes):**
  - Enemies must never blend into the dark-cloaked Keeper or dark soil/cobblestone floors. They use cooler, desaturated **pallid sage-grey / bone / weathered muddy-shroud** midtones with distinct hunched or bulky silhouettes:
  - **Shambler (`zombie_shambler_spritesheet.png` — reference: `docs/art-references/ref_zombie_shambler_spritesheet.jpg`):** Hunched outstretched-arm gait, tattered muddy burial shroud, pallid sage-grey skin, faint eerie eye glint.
  - **Ghoul (`zombie_ghoul_spritesheet.png`):** Low, predatory crouched sprint silhouette, lean gaunt limbs, ragged dark-ash wraps, sickly pale skin so fast rushers read immediately.
  - **Blight Spitter (`zombie_blight_spitter_spritesheet.png`):** Stooped robed/bloated torso with glowing toxic-green pustules/jaw accents telegraphing ranged bile attacks.
  - **Dread Brute (`zombie_dread_brute_spritesheet.png`):** Broad, towering grave-armored juggernaut silhouette with rusted iron pauldrons, broken chain/slab details, and heavy plodding stride.

---

## 5. Zone Visual Progression (5 Zones)

To prevent sharp, unnatural mid-wall material transitions (such as green hedges abruptly splicing into grey stone coping), **every Zone uses one single, cohesive `wallVariant` across its entire maze and perimeter** (configured via a single `wallVariant` property on `ZoneThemeConfig` in `src/data/zones.ts` — zero mid-zone wall mixing), while the central **Chapel Courtyard perimeter** uses classic weathered parish stone (`stone_wall`). As the player fills plots and unlocks successive wings radiating from the warm Chapel Courtyard, architectural materials progress cleanly from overgrown parish borders to ancient subterranean bone and obsidian catacombs:

| Area / Zone | Name | `wallVariant` | `smallStructures` (1×1) | Visual Identity & Mood |
| :---: | :--- | :--- | :--- | :--- |
| **Courtyard** | **Chapel Courtyard Perimeter** | `stone_wall` | — *(Courtyard landmark & stations)* | Warm sanctuary enclosure — mossy rough-hewn weathered parish stone perimeter framing the dressed sandstone Chapel Courtyard and its Zone gates. |
| **1** | **Old Parish Yard** | `hedge` | `statue`, `obelisk` | Overgrown Victorian parish graveyard — cohesive clipped-but-wild dark thorny hedges throughout all maze alleys and perimeter walls, punctuated by weathered stone angel/gargoyle statues and parish obelisks. |
| **2** | **East Orchard** | `garden_wall` | `shrine`, `statue` | Neglected estate orchard burial ground — cohesive ivy-draped low stone-and-brick garden walls throughout the entire orchard maze and perimeter, paired with wayside stone shrines and weathered statues. |
| **3** | **South Crypts** | `crypt_wall` | `sarcophagus`, `broken_pillar`, `brazier` | Sunken mausoleum alleys — cohesive heavy carved crypt masonry throughout all corridors and bastions, accented by carved stone sarcophagi, cracked fluted stone pillars, and warm flickering iron braziers. |
| **4** | **West Ossuary** | `ossuary_wall` | `skull_cairn`, `broken_pillar`, `brazier` | Charnel bone-lined corridors — cohesive carved ossuary masonry with recessed skull alcoves paced by irregular 1–2 plain-bay stone arches (`wall_ossuary_wall` + `wall_ossuary_wall_plain`, `ref_solid_2x2_z4_z5.jpg`), stacked skull cairns, shattered pillars, and braziers. |
| **5** | **Outer Catacombs** | `catacomb_wall` | `obsidian_obelisk`, `brazier`, `statue` | Ancient cursed outer ring — cohesive dark monolithic sculpted basalt catacomb walls strictly without skulls (`ref_single_walls_z2_z5.jpg`, `ref_solid_2x2_z4_z5.jpg`), glowing rune-carved obsidian obelisks, ember braziers, and grim weathered statues. |

- **Preloaded/Archived Iron Barriers (`wall_iron_fence`, `wall_iron_grate`):** `wall_iron_fence` and `wall_iron_grate` remain preloaded/archived **1-tile-thick** barrier assets in `public/assets/tiles/` (available for standalone fence/grate enclosures or gate framing if needed), rather than being spliced mid-wall into Zone masonry.

### 5.1 Continuous Wall Connectivity (47-Tile 8-Neighbor Blob Auto-Tiling)

Structural wall tiles (`tile.type === 'WALL'` with `!tile.smallStructure`) **must never** render as isolated horizontal-only strips when adjacent to other walls. All 8 `WallVariant` architectures use a standardized **47-tile 8-neighbor Blob Auto-Tile spritesheet** contract:

- **Spritesheet Contract (All 8 `WallVariant` Types + Companion Ossuary Plain Sheet):**
  - **Affected Assets:** `wall_hedge`, `wall_stone_wall`, `wall_iron_fence`, `wall_garden_wall`, `wall_crypt_wall`, `wall_ossuary_wall`, `wall_ossuary_wall_plain` (companion plain-bay sheet for `ossuary_wall`), `wall_iron_grate`, `wall_catacomb_wall`.
  - **Path:** `public/assets/tiles/wall_<variant>.png` (and `public/assets/tiles/wall_ossuary_wall_plain.png`).
  - **Dimensions & Grid:** **`1024×768 px`** transparent RGBA PNG laid out as **`8 columns × 6 rows`** of **`128×128 px`** frames (`TILE_SIZE = 64` world units rendered at `0.5` scale).
  - **Frame Allocation:** Frame indices **`0..46`** cover the 47 canonical 8-neighbor blob states; frame **`47`** (column 7, row 5) is unused and left fully transparent.
  - **Phaser Loading:** Loaded via `load.spritesheet('wall_<variant>', '/assets/tiles/wall_<variant>.png', { frameWidth: 128, frameHeight: 128 })` (plus `'wall_ossuary_wall_plain'` using the exact same `128×128 px` 47-tile layout).
- **Same-Variant Neighbor Connection & Masking Rules (`wallAutoTile.ts`):**
  - **Eligible Neighbors (Strict Same-Variant Rule):** A structural wall tile (`WALL` with `!smallStructure`) connects to cardinal (`N, E, S, W`) and diagonal (`NE, SE, SW, NW`) neighbors **ONLY** if the neighbor is either:
    1. a structural `WALL` tile (`!smallStructure`) with the **exact same `wallVariant`**, OR
    2. a `GATE` tile (so zone walls abut locked/unlocked Zone gates seamlessly).
  - **Clean Area Borders:** Restricting wall-to-wall connections to matching `wallVariant` tiles guarantees crisp, finished end-caps and outer outlines wherever two distinct architectural areas meet (e.g., where Zone 1 `hedge` borders the Chapel Courtyard `stone_wall` perimeter, or where two Zones meet along a shared border).
  - **Diagonal Masking:** A diagonal neighbor (`NE`, `SE`, `SW`, `NW`) only counts as connected if **both** of its flanking cardinal neighbors are also connected (e.g., `NE` requires `N` and `E`; `SE` requires `S` and `E`; `SW` requires `S` and `W`; `NW` requires `N` and `W`), reducing the 256 raw bitmasks to exactly **47** canonical blob states.
  - **Free-Standing 1×1 Monuments:** 1×1 `smallStructure` monuments (`statue`, `obelisk`, `shrine`, `brazier`, `broken_pillar`, `skull_cairn`, `sarcophagus`, `obsidian_obelisk`) stand free on grounded terrain as standalone `128×128 px` sprites and **do not** merge into adjacent wall auto-tiling.
- **Visual Geometry Requirements (Per Frame State — Locked by Approved Boards):**
  - **Crisp Hand-Crafted Hi-Bit Wall Tops & Vertical Walls:** Wall tops, vertical wall segments, and `2×2+` solid bastions/thickets **must** match the exact crisp pixel density, organic weathering, and dark-outlined craft of the 3/4 wall faces—zero flat, stretched, or visibly tiling programmatic strips.
  - **Slim 1-Tile-Thick Single-Wall Coping Runs (~`50px` Wide):** Single-tile-thick masonry, hedge, and iron wall segments use slim, crisp ~`50px`-wide coping/canopy/railing profiles centered cleanly within the `128×128 px` cell so narrow alleys stay spacious and wall edges read sharply (`ref_single_walls_z1.jpg`, `ref_single_walls_iron.jpg`, `ref_single_walls_z2_z5.jpg`).
  - **Horizontal Runs (`E`/`W`):** Continuous edge-to-edge top cap and 3/4 front masonry/hedge/iron face with uninterrupted mortar, foliage, or railing rhythm across tile seams.
  - **Vertical Runs (`N`/`S`):** Continuous edge-to-edge North–South wall body (`y = 0..128`, zero horizontal gaps between stacked vertical walls) with crisp left/right dark gothic outlines and slim ~`50px` top cap/crown; south-facing terminals (`S = 0`) display the rich 3/4 vertical front face.
  - **Corners & Junctions (`L`, `T`, `+`):** Seamless mitered/beveled top-cap transitions (and carved stone corner posts for `wall_iron_fence` / `wall_iron_grate`) with zero dirt seams or notches between connected arms.
  - **Solid 2×2+ Multi-Tile Bastions & Thickets ("Raised Outer Coping Parapet + Recessed Interior"):** Whenever walls meet in a `2×2` (or larger) solid mass, the shared interior corner diagonals are filled **100% solid** (zero interior gap, seam, or notch), framed by a **raised outer coping parapet** enclosing a **recessed hand-painted stone roof or dense thorny thicket interior** (`ref_solid_2x2_z1_z3.jpg`, `ref_solid_2x2_z4_z5.jpg`), with a continuous outer perimeter outline and a unified 3/4 front face along the exposed southern edge.
- **Irregular Ossuary Skull Spacing & Skull-Free Catacombs:**
  - **`wall_ossuary_wall` + `wall_ossuary_wall_plain`:** `wall_ossuary_wall_plain.png` (`1024×768 px`, 47-tile blob sheet matching `wall_ossuary_wall.png`) replaces the skull alcoves with plain recessed stone arch bays. The pure deterministic helper **`shouldUseOssuarySkullVariant(x, y)`** in `src/game/core/wallAutoTile.ts` selects between `wall_ossuary_wall` (skull alcove) and `wall_ossuary_wall_plain` (plain stone arch bay) to guarantee **irregular 1-tile and 2-tile plain-bay spacing between skull alcoves**—never placing skulls on every consecutive tile (`ref_solid_2x2_z4_z5.jpg`).
  - **`wall_catacomb_wall` (Strictly Skull-Free):** Zone 5 `wall_catacomb_wall` remains **strictly skull-free**, featuring dark sculpted basalt arcades, heavy carved piers, and weathered slate-basalt coping/parapets (`ref_single_walls_z2_z5.jpg`, `ref_solid_2x2_z4_z5.jpg`).
- **Preloaded/Archived 1-Tile-Thick Barrier Restriction (`wall_iron_fence`, `wall_iron_grate`):**
  - Transparent linear barriers (`wall_iron_fence`, `wall_iron_grate`) remain preloaded/archived **1-tile-thick** barrier assets in `public/assets/tiles/` (available for standalone fence/grate enclosures or gate framing if needed), rather than being spliced mid-wall into Zone masonry.
  - Whenever used, they **must ONLY** be placed on **1-tile-thick** wall runs (horizontal runs, vertical runs, or clean carved stone corner posts per `ref_single_walls_iron.jpg`) and **NEVER** as solid `2×2+` filled grid blocks.
  - All Zone mazes and thick `2×2+` solid wall masses use their Zone's single cohesive solid wall variant (e.g., `wall_hedge` in Zone 1, `wall_garden_wall` in Zone 2, `wall_crypt_wall` in Zone 3, `wall_ossuary_wall` in Zone 4, `wall_catacomb_wall` in Zone 5; `wall_stone_wall` for the Chapel Courtyard perimeter) with raised outer coping parapets and recessed hand-painted rooftop/thicket interiors—never stretched procedural stone rows or mid-wall material splices.
- **Orientation-Aware Continuous Locked Gates:**
  - Locked Zone gates **MUST** adapt to gateway orientation based on their flanking walls: **`horizontal`** for North/South passages bordered by walls on East/West, and **`vertical`** for East/West passages bordered by walls on North/South—**never** render horizontal gates stacked vertically.
  - Multi-tile gateways (e.g., 2–3 tile openings) must render as **one cohesive continuous barred & chained gateway** anchored by stone end-pillars at the wall boundaries rather than repeating miniature standalone gates on every tile.

---

## 6. Complete Purpose-Made PNG Asset Manifest

### 6.1 Directory Structure & Naming Rules
- **`public/assets/tiles/`** — All tile-grid artwork (`TILE_SIZE = 64` world units rendered at `0.5` scale per `128×128 px` tile/frame): `128×128 px` PNGs/frames for ground tiles (including planned enriched Chapel Courtyard walkways & sanctuary floor cosmetics), 1×1 small structures, walkable floor decals, orientation-aware locked gates, empty plot, and grave progression tiers, plus **`1024×768 px` 47-tile Blob Auto-Tile spritesheets** (`8×6` grid of `128×128 px` frames) for all 8 structural wall variants plus companion `wall_ossuary_wall_plain.png`.
- **`public/assets/sprites/`** — All multi-square landmarks, daytime stations, environmental props, placeable defenses, and 4×4 character/enemy spritesheets.
- **Naming Convention:** Lowercase `snake_case` matching the exact Phaser texture key (e.g., `public/assets/tiles/wall_ossuary_wall.png` → spritesheet key `'wall_ossuary_wall'`, `public/assets/tiles/wall_ossuary_wall_plain.png` → `'wall_ossuary_wall_plain'`).

### 6.2 Tiles, Walls, Structures, Decals, Gates & Plots (`public/assets/tiles/`)

Single-frame assets in this folder are **`128×128 px` PNGs** (opaque for base ground tiles; transparent RGBA for ground edge transition overlays, 1×1 structures, decals, courtyard cosmetics, gates, and plot/grave overlays). All 8 structural **Wall Variants (`wall_<variant>.png`)** plus companion **`wall_ossuary_wall_plain.png`** (9 wall blob sheets total) are **`1024×768 px` transparent RGBA 47-tile Blob Auto-Tile spritesheets** (`8 columns × 6 rows` of `128×128 px` frames; indices `0..46` active, frame `47` unused/transparent).

| Category | Texture Keys / Filenames (`.png`) | Dimensions / Format | Transparency | Visual Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Ground Tiles (7 + Enriched Courtyard Planned)** | `tile_turf_0`, `tile_turf_1`, `tile_path_0`, `tile_path_1`, `tile_dirt_0`, `tile_dirt_1`, `tile_chapel_floor` *(plus enriched Chapel Courtyard dressed station/gate walkway tiles & non-blocking sanctuary floor cosmetics; sampled & approved before integration)* | `128×128 px` single frame *(multi-tile medallion / walkway variants as approved)* | Opaque base tiles; Transparent RGBA for floor cosmetics | `tile_chapel_floor`: warmer sandstone sanctuary flagstones, expanding beyond a uniform single tile with visible dressed walkways to every daytime station & Zone gate plus subtle non-blocking floor cosmetics (central carved stone medallion before Chapel steps, varied weathered flagstones, moss seams, fallen leaves, iron drain grates, subtle forge/altar wear). `tile_path_*`: calm damp slate cobblestones. `tile_dirt_*`: mossy earth. `tile_turf_*`: dark outer graveyard turf. |
| **Ground Edge Transitions (`path` ↔ `dirt`, Pending 15:00 Sample-and-Approve)** | Purpose-made `path` ↔ `dirt` feathered edge & corner transition overlay sheet *(final key & sheet layout locked at `15:00` sample-and-approve)* | `128×128 px` per frame *(cardinal `N/E/S/W` edges + diagonal `NE/SE/SW/NW` corners)* | Transparent RGBA | Hand-crafted hi-bit transparent overlays showing damp earth, creeping olive moss, tiny pebbles, and weathered/sunken border flagstones encroaching naturally into `tile_path_*` cobblestones wherever paths border `tile_dirt_*` mossy dirt (plus outer turf / Courtyard thresholds), eliminating hard 90° grid seams while preserving calm Option B readability. Subject to Mandatory Sample-and-Approve Gate (Rule #9) prior to final PNG sheet production. |
| **Wall Variants (8 + 1 Companion = 9 Sheets)** | `wall_hedge`, `wall_stone_wall`, `wall_iron_fence`, `wall_garden_wall`, `wall_crypt_wall`, `wall_ossuary_wall`, `wall_ossuary_wall_plain`, `wall_iron_grate`, `wall_catacomb_wall` | `1024×768 px` (`8×6` sheet of `128×128 px` frames; `0..46` active, `47` unused) | Transparent RGBA | 47-tile 8-neighbor Blob Auto-Tile spritesheets (`load.spritesheet`, Section 5.1) locked to the 5 archived wall reference boards (`ref_single_walls_*`, `ref_solid_2x2_*`): slim ~`50px`-wide single-wall coping runs, carved stone corner posts for iron barriers, and `2×2+` solid bastions/thickets framed by a raised outer coping parapet + recessed hand-painted roof/thicket interior. Each Zone uses one single consistent `wallVariant` (`hedge`, `garden_wall`, `crypt_wall`, `ossuary_wall`, `catacomb_wall`) while the Chapel Courtyard perimeter uses `stone_wall`, and auto-tiling connects only matching `wallVariant` neighbors or `GATE` tiles. `wall_ossuary_wall_plain.png` provides plain recessed stone arch bays paired with `shouldUseOssuarySkullVariant(x, y)` in `src/game/core/wallAutoTile.ts` for irregular 1–2 plain-bay skull spacing. `wall_catacomb_wall` is strictly skull-free dark sculpted basalt arcades. `wall_iron_fence` & `wall_iron_grate` remain preloaded/archived 1-tile-thick barrier assets (for standalone enclosures or gate framing if needed; never spliced mid-wall into Zone masonry and never `2×2+` solid blocks). |
| **1×1 Small Structures (8)** | `struct_statue`, `struct_obelisk`, `struct_shrine`, `struct_brazier`, `struct_broken_pillar`, `struct_skull_cairn`, `struct_sarcophagus`, `struct_obsidian_obelisk` | `128×128 px` single frame | Transparent RGBA | Free-standing 1×1 cover monuments (never merge into adjacent wall auto-tiling); no synthetic ground shadow. `struct_brazier` carries warm ember glow; `struct_obsidian_obelisk` carries subtle pale eldritch runes. |
| **Walkable Floor Decals (8)** | `decal_skull`, `decal_bones`, `decal_fern`, `decal_weeds`, `decal_leaves`, `decal_crack`, `decal_pebbles`, `decal_moss` | `128×128 px` single frame | Transparent RGBA | Flat, low-contrast ground dressing (`ref_graves_spikes_decals.jpg`); never reads as a solid obstacle. |
| **Locked Zone Gates (Orientation-Aware)** | `tile_gate_locked` *(horizontal & vertical span/end-pillar variants; sampled & approved before integration)* | `128×128 px` per tile/frame | Transparent RGBA | Heavy wrought-iron barred & chained gateway (`ref_late_zones_monuments.jpg`) adapting to `horizontal` (N/S passage, walls E/W) vs. `vertical` (E/W passage, walls N/S) orientation—never horizontal gates stacked vertically. Multi-tile (2–3 tile) gateways render as one continuous chained span anchored by stone end-pillars at wall boundaries, with adjacent walls auto-connecting seamlessly. |
| **Plots & Grave Tiers (5)** | `tile_plot_empty`, `tile_grave_t1`, `tile_grave_t2`, `tile_grave_t3`, `tile_grave_consecrated` | `128×128 px` single frame | Transparent RGBA | Clear 4-stage visual escalation (`ref_graves_spikes_decals.jpg`): dug soil plot → T1 wooden cross & mound → T2 weathered arched headstone → T3 ornate reinforced crypt tomb → Consecrated sacred glow + warm candles. |

### 6.3 Landmarks, Stations, Props, Defenses & Characters (`public/assets/sprites/`)

All assets in this folder are **transparent RGBA PNGs** (zero chroma fringe, no baked ground shadows):

| Category | Filename (`public/assets/sprites/...`) | Target Dimensions / Footprint | Status |
| :--- | :--- | :--- | :--- |
| **Central Landmark** | `chapel_building.png` | `8×6` tiles (hi-res landmark, ~`1024×768 px` class) | Existing anchor |
| **Daytime Stations (5)** | `station_blacksmith.png`, `station_weapons_master.png`, `station_chapel_altar.png`, `station_sacrificial_altar.png`, `station_chapel_bell.png` | `3×2` (`384×256 px` class) or `2×2` (`256×256 px` class) | Existing anchors |
| **Environmental Props (3)** | `prop_oak_tree.png`, `prop_cypress_tree.png`, `prop_boulder.png` | Tall/organic props scaled to world units | Existing anchors |
| **Defenses (2)** | `defense_lantern.png`, `defense_spikes.png` | `defense_lantern.png`: existing tall lantern post; `defense_spikes.png`: `128×128 px` iron spike floor trap (`ref_graves_spikes_decals.jpg`) | `defense_lantern.png` exists; `defense_spikes.png` to be added (replaces procedural `defense_spikes`) |
| **Player Spritesheet (1)** | `keeper_spritesheet.png` | `4×4` grid, `128×160 px` / cell (`512×640 px`) | Replace placeholder with hi-bit sheet matching `ref_keeper_spritesheet.jpg` |
| **Enemy Spritesheets (4)** | `zombie_shambler_spritesheet.png`, `zombie_ghoul_spritesheet.png`, `zombie_blight_spitter_spritesheet.png`, `zombie_dread_brute_spritesheet.png` | `4×4` grid, `128×160 px` / cell (`512×640 px`; larger uniform cell allowed for `dread_brute`) | Planned (Milestone 4 / Graphics Overhaul; Shambler anchored by `ref_zombie_shambler_spritesheet.jpg`) |

*(Note: `public/assets/sprites/sprite_keeper.png` is preserved as the original static Keeper reference anchor and may be used for UI portraits or title-screen art.)*

---

## 7. Asset Acceptance & QA Checklist

Before any new or replacement PNG asset is merged into `public/assets/`:
1. **Mandatory Sample-and-Approve Gate:** Visual concept samples for every new graphic or tileset have been presented to and explicitly approved by the user, with approved references archived in `docs/art-references/`. Zero programmatically synthesized or procedural flat textures were substituted for hand-crafted hi-bit pixel art (including ground transition overlays, wall tops, vertical wall runs, corners, `2×2+` solid roofs/parapets, locked gates, enemies, props, or UI art).
2. **Style Cohesion:** Placed next to `chapel_building.png`, `station_blacksmith.png`, and `prop_oak_tree.png`, the asset matches outline weight, texel scale, and Victorian dark-gothic shading.
3. **Figure-Ground Test:** Walkable ground tiles remain calm enough that the Keeper, Shambler zombies, iron spikes, and projectiles read effortlessly under both Day and Night lighting; `tile_chapel_floor` reads unmistakably warmer/safer than `tile_path_*` and `tile_dirt_*`.
4. **Alpha & Edge Hygiene:** Zero magenta/chroma halo pixels, zero stray semi-transparent dust artifacts, and zero baked drop-shadow ovals on static structures or character frames.
5. **Tiling, Ground Transitions, Wall Connectivity, Gates & Alignment:** Base ground tiles wrap seamlessly on all 4 edges, and walkable terrain boundaries (`tile_path_*` ↔ `tile_dirt_*`, plus outer turf / Courtyard thresholds) blend organically across cardinal (`N`/`E`/`S`/`W`) edges and diagonal (`NE`/`SE`/`SW`/`NW`) corners via approved purpose-made transparent hi-bit moss/dirt/flagstone transition overlays with zero razor-sharp 90° grid seams; each Zone uses one single consistent `wallVariant` across its entire maze and perimeter (zero mid-zone wall mixing; `stone_wall` for the Chapel Courtyard perimeter); 47-tile wall auto-tile sheets (`1024×768 px`, `8×6` grid of `128×128 px` frames, including companion `wall_ossuary_wall_plain.png`) connect continuously across horizontal and vertical seams **only** with same-`wallVariant` structural walls or `GATE` tiles (guaranteeing clean finished edges wherever distinct areas meet), with slim ~`50px`-wide hand-crafted single-wall coping runs, mitered `L`/`T`/`+` transitions, `2×2+` solid bastions/thickets framed by a raised outer coping parapet + recessed hand-painted roof/thicket interior (zero flat, stretched, or visibly tiling programmatic strips), irregular 1–2 plain-bay ossuary skull spacing via `shouldUseOssuarySkullVariant(x, y)`, strictly skull-free dark sculpted basalt arcades on `wall_catacomb_wall`, unified southern 3/4 front faces, and a transparent unused frame `47`; preloaded/archived `wall_iron_fence` and `wall_iron_grate` are reserved for standalone 1-tile-thick enclosures or gate framing if needed (never `2×2+` solid blocks or spliced mid-wall into Zone masonry); locked gates orient cleanly (`horizontal` vs. `vertical`) as continuous barred & chained spans with boundary stone end-pillars; 4×4 character sheets hold steady foot-anchor baselines across all 16 frames without bobbing or horizontal drift.
6. **Exact Key & Dimension Match:** Filename matches the exact key expected by `PreloadScene` and `src/data/types.ts`, and dimensions adhere to Section 6.

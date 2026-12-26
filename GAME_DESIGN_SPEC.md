# Game Design & Mechanics Specification — GraveKeeper

## 1. High-Level Concept

**GraveKeeper** is a single-player, top-down twin-stick gothic action shooter structured around an escalating **Day / Night loop**:
- **By Day:** Manage a growing graveyard. Perform funerals on grave plots to earn **Gold** and **Faith**, spend resources at daytime stations around the Chapel to upgrade your weapons, skills, and tools, consecrate graves, and place defensive traps and lanterns in graveyard alleys.
- **By Night:** Survive against undead rising from every unconsecrated grave you have buried. Fight with gothic firearms, a shovel, and customizable martial and spirit skills, collecting rare gear, relics, and healing souls.
- **Core Risk–Reward Tension:** Funerals are the **sole source of Gold** and a primary source of Faith, but every unconsecrated grave permanently adds to future nighttime zombie waves. Performing extra funerals accelerates your economy—at the cost of harder nights and faster progression into deadlier graveyard zones.
- **Run Mode & Score (MVP):** Pure arcade single-run survival. Final score is the **number of nights survived**. Run ends when the Gravekeeper's HP reaches `0`.

*(Deferred post-MVP ideas—Chapel Defense, Roguelite Meta-Progression, and Salvage/Upgrade Materials—are tracked in [IDEAS_TO_EXPLORE.md](file:///c:/Users/MichalPompa/Desktop/GraveKeeper/IDEAS_TO_EXPLORE.md).)*

---

## 2. Core Day / Night Loop

```mermaid
stateDiagram-v2
    [*] --> DayPhase
    DayPhase: Day Phase (08:00 - 22:00)
    NightPhase: Night Phase (Combat)
    Dawn: Dawn Resolution
    GameOver: Game Over (Score = Nights Survived)

    DayPhase --> DayPhase: Perform Funeral (advances clock)\nShop / Learn Skills / Place Defenses / Consecrate
    DayPhase --> NightPhase: Ring Chapel Bell / Start Night\n(requires >= 1 funeral done)
    NightPhase --> Dawn: All spawned zombies defeated
    NightPhase --> GameOver: Keeper HP <= 0
    Dawn --> DayPhase: Auto-magnetize loot, restore HP & Mana,\nincrement Night counter, reset clock to 08:00
```

### 2.1 Day Phase Rules (`08:00` – `22:00`)
- **No Real-Time Countdown:** The daytime clock does **not** tick on its own. Players can explore, shop, plan grave placement, and place defenses without time pressure.
- **Funeral Time Cost:** Time advances **only** when performing a funeral.
  - Day starts at `08:00` and ends at `22:00` (**14 in-game hours** available).
  - Baseline funeral duration starts at **4 hours** (allowing up to **3 funerals/day** initially, leaving 2 hours unused).
  - Purchasing **Funeral Speed upgrades** (or equipping a rare faster shovel) reduces funeral duration (e.g., `4h → 3h → 2h`), allowing more funerals per day.
- **Mandatory Daily Funeral:**
  - At least **1 funeral is mandatory** each day before the player can begin the Night phase (ensuring baseline progression of at least +1 grave per day as long as empty plots exist).
  - After the mandatory funeral, the player may perform additional funerals (push-your-luck) while enough daylight remains before `22:00`, or trigger Night immediately at any time.
- **Daytime Interaction Proximity (`<= 2.5` tiles):** Interacting with a plot, occupied grave, alley square, station, or locked gate during Day requires the Gravekeeper to be within **`2.5` tiles** (measured from the Gravekeeper's position to the closest edge/square of the target tile or multi-square station footprint). Clicking/tapping an out-of-range target displays a non-blocking `"Move closer to interact"` toast, and desktop hover highlights visually differentiate in-range vs. out-of-range targets.
- **End-of-Daylight (Dusk at `>= 20:00`) & Manual Night Start:** Night **never starts automatically**. Once the clock reaches **`20:00` or later** (Dusk), nightfall is enabled and triggered manually via the **Chapel Bell** (or HUD **Begin Night**). Additionally, once remaining daylight is less than the current funeral duration (`clockHours + duration > 22`), no further funerals can be started that day; a subtle **Dusk toast** notifies the player (*"Dusk reached — ring the Chapel Bell or press Begin Night when ready"*) and the HUD **Begin Night** button visually highlights/pulses. The player may still finish shopping, equipping skills, consecrating graves, and placing traps before ringing the **Chapel Bell** (or pressing **Begin Night**).
- **3 Animated Lighting Moods (Smooth Crossfade Transitions):**
  - **Day (`08:00–19:59`):** Crisp overcast daylight.
  - **Dusk (`>= 20:00` during Day):** Warm amber-violet gothic twilight as lanterns, Chapel windows, braziers, and consecrated grave candles smoothly ignite and glow.
  - **Night:** Moody moonlit blue-black darkness (unlit alleys remain faintly readable for twin-stick combat) with warm glowing light pools around the Gravekeeper's belt lantern, Chapel windows, Courtyard lanterns, player-placed Lantern Posts, consecrated grave candles, and glowing braziers.

### 2.2 Night Phase Rules
- Daytime stations close at nightfall; combat begins.
- Every **occupied, unconsecrated grave** spawns **1 zombie** during the night.
- Zombies emerge in **staggered bursts** grouped in nearby clusters rather than all at once, with a brief visual/audio telegraph (ground rumble + glow) on each grave before eruption so players have fair reaction time.
- **Night Completion:** The Night ends immediately when **all zombies spawned for that night are defeated**.
  - *Edge case:* If **every** existing grave has been consecrated (0 active graves), no zombies spawn and the night resolves immediately.
- **Dawn Resolution:**
  1. All uncollected loot remaining on the ground **auto-magnetizes** to the Gravekeeper.
  2. Keeper **HP and Mana fully restore** to 100%.
  3. **Nights Survived** score increments by `+1`.
  4. Clock resets to `08:00` and daytime stations reopen.

---

## 3. Graveyard Structure, Plots & Progression

### 3.1 Walled Burial Sections Joined by Avenues
- The graveyard is **not** an open flat field. At the exact center stands a **large landmark Chapel building** (visual `8×6` roof/spire, solid stone foundation **`8×4`**) surrounded by a spacious **Chapel Courtyard** housing multi-square daytime stations, with **5 gated Graveyard Zones** radiating outward around it.
- Even **Zone 1** is spacious enough that it extends well beyond a single screen, encouraging real exploration and camera panning across winding corridors from Day 1.
- Each Zone is a hand-drawn cemetery: **walled burial sections joined by straight cobblestone avenues**. Sections differ in size, avenues are staggered, and entrances vary, so no Zone is symmetrical. Zone 1 is an orderly parish yard; later Zones are split into tighter burial bays (obstacle density rises from about 20% to 25%). Every Zone uses **one single, cohesive zone-themed wall variant** across its entire interior and perimeter (~50%-ivy overgrown vine-draped parish stone walls in Zone 1, ivy garden walls in Zone 2, carved crypt walls in Zone 3, bone-lined ossuary walls in Zone 4, dark basalt catacomb walls in Zone 5 — radiating outward from the weathered parish stone Chapel Courtyard perimeter), paired with orchard trees/boulders and **1×1 impassable small structures** (statues, obelisks, shrines, sarcophagi, broken pillars, skull cairns, obsidian obelisks, and braziers). Every section has **at least two ways in**, so the player is never trapped by a single blocked opening. Avenues run right up to the section walls, with no strip of grass in between. **No solid `2×2` blocks:** no `2×2` square anywhere on the map may consist entirely of `WALL`/`PLOT` tiles (a single `2×2` grave is the only exception), so every wall is exactly one tile thick.
- **Cover & Line-of-Sight:** Solid structures (walls, ruined crypts, small 1×1 structures, Chapel, stations, and locked gates) **block both movement and projectiles** (player firearms and ranged zombie bile). Grave plots block movement as low ground obstacles while letting projectiles pass over.
- **Continuous Connected Wall & Gate Architecture (Single Variant per Zone, Option A Single-Tile Walls & Permanent Gate-Pillars):** To avoid jarring mid-wall material transitions, the central Chapel Courtyard perimeter uses classic parish stone (`stone_wall`) while **every Zone uses one single consistent `wallVariant`** across its entire interior and perimeter (zero mid-zone wall mixing). Adjacent areas (Chapel Courtyard ↔ Zone, or Zone ↔ Zone) share a **single 1-tile boundary wall**, and two structural walls of **different `wallVariant`s** MUST NEVER run **parallel side-by-side** (a horizontal run stacked vertically against a horizontal run of another variant, or a vertical run stacked horizontally against a vertical run of another variant). Walls inside a Zone never touch a wall of another variant; at least one walkable tile separates them. Different variants meet only on the outer Zone borders, where they are drawn joined, so no false gap ever shows between them. Every wall is strictly **1 tile thick** (no `2×2` walls exist on the map, and no `2×2` wall art is used or generated), using **16 cardinal single-tile states (`N|E|S|W`) + rhythm variants** at **Option A `128×160 px` elevation** (slim `36 px` vertical walls, `~138 px` height, integrated open-end pilasters, matching slim gate pillars, tight base contact shading), while **Strict Courtyard Side Ownership** ensures `'chapel'` flooring never bleeds onto the outward Zone-facing half of Courtyard perimeter walls (`y = 39` north half, `y = 56` south half, `x = 37` west half, `x = 58` east half) or outside the Courtyard footprint. Preloaded/archived transparent iron barriers (`wall_iron_fence`, `wall_iron_grate`) are reserved for standalone **1-tile-thick** enclosures or gate framing if needed (never spliced mid-wall into Zone masonry). Every gateway—both the always-open **Zone 1 North Archway** (flanking wall ends `(45, 39)` and `(50, 39)` framed by `wall_stone_wall` end-piece pillars) and all **10 approved multi-tile Zone gates** (7 × Horizontal `2×1`, 1 × Horizontal `3×1`, 2 × Vertical `1×3`; `23` total `GATE` tiles across `10` spans, zero 1-square gates; [`docs/art-references/ref_gates_multitile.jpg`](docs/art-references/ref_gates_multitile.jpg))—is permanently framed by **carved gothic stone end-pillars** anchoring flanking wall ends and capping floor transition corners: locked gates render as **one cohesive multi-tile wrought-iron double-gate sprite** with **zero brick wall/curb underneath the swinging iron bars**, and unlocking a Zone hides only the iron doors, chain and padlock (door regions of `gate_locked_*`), leaving the two wall-matched end-pillars in place. Free-standing **1×1 small structures** (statues, obelisks, shrines, braziers, broken pillars, skull cairns, sarcophagi, obsidian obelisks) remain standalone cover monuments over normal organically feathered walkable ground without merging into walls or suppressing cobblestone feathering (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) and [TECHNICAL_SPEC.md](TECHNICAL_SPEC.md)).
- **Visual-Matched Wall Collision & Depth Sorting (Option A):**
  - Walls overhang **`16` world px north** above their tile and sort by ground row so the Keeper and zombies walk cleanly *behind* a wall's top overhang and *in front of* its south face.
  - **Movement collision** matches each wall's visible stone base footprint (slim `18` world px vertical spine `x = 23..41`, horizontal base `y = 16..62`, trimmed open horizontal end-pilasters) so the player never hits invisible air along vertical walls or open doorways.
  - **Projectiles** stop against the visual wall facade (`y = -14..62` horizontal, `x = 23..41` vertical) via `isBulletBlockedByCover`, matching what the player sees.
- **Floor Detail & Visual Readability (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) and `docs/art-references/`):**
  - **Chapel Courtyard Sanctuary Contrast & Spacious True-Centerline Layout — Rustic Cloister Yard (Option B, Locked to [`docs/art-references/ref_courtyard_option_b.jpg`](docs/art-references/ref_courtyard_option_b.jpg)):** Inside the `20×16` Courtyard (`x = 38..57, y = 40..55`, aligned to North–South true centerline **`x = 48.0`**, even parity), the Chapel Building sprite spans `8×6` visually with its **solid stone foundation footprint at `8×4` (`x = 44..51, y = 44..47`, center `48.0`, `chapelBottomY` anchored at `y = 48`)**, opening the visible courtyard flooring behind the Chapel (`y = 42..43`, total **`4` north rows `y = 40..43`**) for walking to the `4×1` **North Archway** at `x = 46..49, y = 39` (center `48.0`) — with smooth **translucent roof occlusion** (`alpha ~0.48`) whenever the Keeper walks behind the upper roofline/spire — while keeping `8` full front plaza rows `y = 48..55`. Darker, rustically worn **warm-brown cloister brickwork** (`tile_chapel_floor.png`) forms the base bays, contrasted by prominent **brighter warm sandstone bordered walkways** (`tile_chapel_walkway.png`, chiseled cut-stone curb edging) framing the `4×2` **Chapel Entrance Apron** (`x = 46..49, y = 48..49`, center `48.0`, symmetrically flanked by front lanterns at `(45, 48)` and `(50, 48)`), the central `3×3` **carved gothic cross/sunburst medallion plaza** (`chapel_medallion.png`, centered on exact world centerline **`(48.0, 51.5)`**, `x = 46.5..49.5, y = 50.0..53.0`, top-left `(46.5, 50.0)`, sitting dead-center beneath the Chapel doors and cross spire), and the `2×3` **South Grand Boulevard** (`x = 47..48, y = 53..55`, center `48.0`, symmetrically flanked by south lanterns at `(45, 55)` and `(50, 55)`) leading straight to the `2×1` **South Zone 3 Gate** (`x = 47..48, y = 56`, `gate_locked_h2.png`, center `48.0`, aligned 1:1 with Zone 3's `47..48` central cobblestone spine), plus direct links to all 5 well-spaced daytime stations (**zero cramping, zero dead-end walkway stubs**: `blacksmith` `3×2` at `(39..41, 42..43)`, `weapons_master` `3×2` at `(54..56, 42..43)`, `sacrificial_altar` `2×2` at `(39..40, 52..53)`, `chapel_altar` `2×2` at `(43..44, 52..53)`, and `chapel_bell` `2×2` at `(55..56, 52..53)`) and all 4 Courtyard Zone exits (`N/E/S/W`, with walkways aligned cleanly to each gateway width), dressed with subtle flat non-blocking sanctuary cosmetics (`decal_courtyard_leaves.png` fallen autumn oak leaves and `decal_courtyard_drain.png` flush iron rainwater drain grates). Bathed in warm lantern glow, the Sanctuary Hub feels unmistakably welcoming and effortlessly navigable compared to the cold damp slate cobblestones (`path`) and overgrown mossy earth (`dirt`) of the outer Zones.
  - **Blended Ground vs. Structure Readability:** Walkable Zone interiors distinguish **main worn cobblestone paths** from **overgrown mossy dirt** in between (both walkable and valid for defenses) using calmer, lower-noise tonal contrast blended with subtle weathering and flat non-blocking gothic decals (skulls, bones, ferns, weeds, leaves, cracks, pebbles, moss) so characters, traps, and projectiles pop cleanly at night. Solid walls, plots, and 1×1 monuments carry rich dark-gothic sculptural detail and crisp dark silhouettes so cover reads instantly.
  - **Universal Floor-Type Transitions (Zero Unblended Floor Seams):** No two distinct walkable floor types ever meet along an unblended razor-sharp 1-pixel straight line (`CHAPEL_FLOOR` / `tile_chapel_walkway` ↔ Zone `path`/`dirt`, `path` ↔ `dirt`, and `dirt` ↔ outer `turf`):
    - **Chapel Courtyard ↔ Zone Gateways (`N/E/S/W`):** Courtyard walkways align cleanly with the exact width of all 4 gateways (`N`, `E`, `S`, `W`) and render a purpose-made hi-bit **weathered stone threshold / feathered floor transition** (gated by Sample-and-Approve) blending warm sandstone & cloister brickwork organically into cold damp graveyard cobblestones & moss.
    - **Zone `path` ↔ `dirt` (Locked to [`docs/art-references/ref_path_dirt_transitions.jpg`](docs/art-references/ref_path_dirt_transitions.jpg)):** Across all 5 Zones (which share unified `tile_path_*` and `tile_dirt_*` textures), cardinal (`N/E/S/W`) edges and diagonal (`NE/SE/SW/NW`) corners are softened by the approved 47-tile feathered hi-bit transition sheet (`tile_path_blob.png`) stamped over `tile_dirt_*`, featuring irregular protruding & chipped border flagstones, scattered tiny slate pebbles, creeping olive moss, soft encroaching earth, and rounded inner/outer corners—making graveyard walkways look authentically worn and overgrown rather than pasted squares.
    - **Zone `dirt` ↔ Outer `turf`:** Walkable mossy `dirt` boundaries meeting outer `turf` are similarly feathered organically (gated by Sample-and-Approve) so zero straight grid seams remain.
- This topology creates natural **chokepoints and cover**, making free-placed traps (Iron Spikes) and Lantern Posts tactically impactful because zombies must navigate corridors instead of walking freely around defenses.

### 3.2 Five Expandable Zones
**Grave Sizes:** `1×2` tiles (1 wide, 2 long) is the standard grave; `2×2` large graves are mixed in as landmarks, and `1×2` graves outnumber them in every Zone. Size is purely visual and spatial; it does not change cost, tier, or zombies. **Graves in Rows:** graves stand inside walled sections and line up in rows or columns with other graves or monuments; monuments are mixed in among the graves. Every grave stands at least `3` tiles (Chebyshev distance) from any cobblestone avenue and at least `2` tiles from the Zone's border wall. **Free-Standing Graves & Monuments:** every grave and every 1×1 small structure has walkable ground on all `8` surrounding tiles. Neither may sit in a gap between two walls that end there, and no wall end may point straight at a small structure from `2` tiles away (it would look like a missing piece of wall). Single wall blocks with no wall neighbor are not left standing.

The graveyard scales across **5 zones**, starting at **10 plots** and growing by **+5 plots** per zone (**100 total plots**):

| Zone | New Plots | Cumulative Plots | Difficulty & Unlock Effect |
| :--- | :---: | :---: | :--- |
| **Zone 1** | 10 | 10 | Starting area (*Old Parish Yard*); allows initial upgrades and learning the loop. |
| **Zone 2** | 15 | 25 | Unlocks upon filling Zone 1 (*East Orchard*); un-upgraded plots spawn stronger zombies; unlocks Tier 2 weapons, skills & upgrades. |
| **Zone 3** | 20 | 45 | Unlocks upon filling Zone 2 (*South Crypts*); higher baseline zombie power & tougher archetypes; unlocks Tier 3 gear & skills. |
| **Zone 4** | 25 | 70 | Unlocks upon filling Zone 3 (*West Ossuary*); elevated threat scaling; unlocks Tier 4 upgrades. |
| **Zone 5** | 30 | 100 | Final graveyard wing (*Outer Catacombs*); maximum baseline difficulty & top-tier unlocks. |

- **Zone Visual Progression (Single Consistent Wall Variant per Zone):** Radiating outward from the classic weathered parish stone perimeter (`stone_wall`) of the warm Chapel Courtyard, each unlocked Zone uses **one single, cohesive wall variant** across its entire interior and perimeter (zero mid-zone wall mixing) paired with signature 1×1 monuments—from weathered parish gothic stone walls with ashlar masonry densely overgrown with ~50% creeping dark-green ivy vines, woody tendrils, and moss (`wallVariant: 'hedge'`, [`docs/art-references/ref_z1_vine_stone_wall.jpg`](docs/art-references/ref_z1_vine_stone_wall.jpg)) paired with weathered statues & obelisks (*Zone 1: Old Parish Yard*), to ivy-draped garden walls with wayside shrines & statues (*Zone 2: East Orchard*), heavy carved crypt masonry with sarcophagi, broken pillars & glowing braziers (*Zone 3: South Crypts*), skull-lined ossuary walls paced by irregular 1–2 plain-bay stone arches with skull cairns, broken pillars & braziers (*Zone 4: West Ossuary*), and skull-free dark basalt catacomb walls with rune-carved obsidian obelisks, braziers & statues (*Zone 5: Outer Catacombs*). Full material themes and reference sheets are defined in [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md).
- **Zone Unlock Trigger:** Filling **all plots** in the currently active zone automatically unlocks the gate to the next zone.
- **Locked-Zone & Outer `VOID` Animated Mist (Shroud & Unlock Dissolve):** Every locked Zone (`zoneId > unlockedZone`, Zones `2–5` at run start) is completely shrouded beneath an animated, impenetrable **Cold Slate graveyard mist** that hides 100% of locked ground tiles, paths, decals, and grave plots until the Zone is unlocked. The exact same animated Cold Slate mist (`2 px`, Light Bayer 4×4 Dither, `1.5×` drift speed, 3 opposing layers, upper veil, motes) is **permanently present across all non-unlockable outer `VOID` areas** (never dissolving) and merges seamlessly with locked Zone `2–5` mist. The **protruding tops rule applies across the entire misted map**, including `VOID`: tall architectural tops and outer props (1×1 monuments, interior wall coping crests, plus outer gnarled oak/cypress tree crowns and boulders in `VOID`) protrude eerily above the lower fog sea beneath drifting upper mist ribbons while `tile_turf` ground stays 100% hidden. When a Zone unlocks, its locked mist smoothly dissolves and parts with swirling wispy erosion (~`1.6 s`) as the wrought-iron gate doors open, revealing the new wing.
- **Full-Graveyard Edge Case (All 100 Plots Filled):** Once all 5 zones (100 plots) are filled, the mandatory daily funeral requirement is lifted; players may continue preparing during Day and surviving consecutive Nights against all remaining unconsecrated graves to push their score.

### 3.3 Funerals, Plot Upgrades & Consecration
Funerals are initiated during the Day by moving within **`2.5` tiles** of any **empty plot** and clicking/tapping it to open the **`Perform Funeral` Dialog directly (1-step)** — showing **only currently unlocked Plot Tiers (`1–5`, 1 unlocked per Zone)** with a single subtle note (*"Unlock more zones to see better options."*) when `unlockedZone < 5`, a 3-way consecration choice (**None / Faith / Relic**), clock preview (`08:00 → 12:00`), and Gold/Faith payout preview without an intermediate 1-button picker or debug coordinate footers. The player picks the consecration first; clicking/tapping a grave then performs the funeral immediately:
1. **Plot Tier Upgrade (Global Upfront Resource Rule):** **The player must already possess all required Gold, Faith, and/or Relics before performing any action**, even when that action generates resources (funeral rewards are never credited toward paying the same funeral's plot tier Gold or Faith consecration cost). Plot Tiers scale across **5 tiers (1 unlocked per Zone `1..5`)**:
   - **Tier 1 (`Earth Grave`, Zone 1, `0 Gold`):** *"Standard burial"*
   - **Tier 2 (`Stone Headstone`, Zone 2, `25 Gold`):** *"Slightly weakens the risen dead"*
   - **Tier 3 (`Stone Tomb`, Zone 3, `55 Gold`):** *"Considerably weakens the risen dead"*
   - **Tier 4 (`Reinforced Crypt`, Zone 4, `95 Gold`):** *"Significantly weakens the risen dead"*
   - **Tier 5 (`Hallowed Vault`, Zone 5, `150 Gold`):** *"Massively weakens the risen dead"*
   - Player-facing dialogs hide raw weakening percentages and display clean tier prices without redundant *"Need X gold upfront"* wording. Higher plot tiers weaken the zombie spawned by that grave (exact internal percentages in [DATA_AND_BALANCE_SPEC.md](DATA_AND_BALANCE_SPEC.md)).
2. **Consecration (Disables Spawning):**
   - **During Funeral:** The player may spend **`35 Faith`** (`+10 Faith` per higher Zone, upfront) OR **`1 Relic`** (upfront) directly inside the `Perform Funeral` Dialog (3-way choice: None / Faith / Relic) to **consecrate** the grave immediately, matching post-burial consecration.
   - **Post-Burial:** Interacting with an existing occupied, unconsecrated grave during the Day allows the player to consecrate it using **Faith** or a **Relic** (upfront).
   - A **consecrated grave** visually changes (warm golden candlelight and sacred sigil glow) and spawns **0 zombies** on all subsequent nights. Grave tiers escalate visually from dug earth → wooden cross (`T1`) → weathered arched headstone (`T2`) → closed stone tomb (`T3`) → iron-banded crypt (`T4`) → pale vault with gold and an angel (`T5`) → consecrated sanctuary light (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) and [docs/art-references/ref_graves_spikes_decals.jpg](docs/art-references/ref_graves_spikes_decals.jpg)).
3. **Rewards & Assignment:**
   - Completing a funeral advances the clock by the current funeral duration, awards **Gold** and **Faith**, and permanently assigns a **random zombie archetype** (weighted by current zone tier) to the grave.

---

## 4. Economy & Resource System

GraveKeeper uses a strict **Mundane vs. Spiritual** resource split so every currency has a clear identity:

| Resource | Primary Sources | Primary Uses |
| :--- | :--- | :--- |
| **Gold** *(Mundane)* | **Funerals only** *(never dropped by zombies)* | Firearms & weapon upgrades (Blacksmith), Martial skills (Weapons Master), Funeral speed upgrades, Plot tier upgrades, HP/Mana Potions, Graveyard defenses (Lantern Posts, Iron Spikes). |
| **Faith** *(Spiritual)* | Funerals; sacrificing **Relics** at the **Sacrificial Altar** | Spirit skills & upgrades (Chapel Altar), Max Mana upgrades, unlocking the Sacrificial Altar, Consecrating graves. |
| **Relics** *(Combat Loot)* | Dropped by slain zombies | Consecrate a grave during a funeral (or post-burial), or sacrifice at the Sacrificial Altar for **Faith**. |
| **Potions** *(HP & Mana)* | Purchased with Gold at the Blacksmith | Instant in-combat recovery of HP or Mana during Night. |

### Zombie Loot Rules
- **Pickup Behavior:** Dropped loot is **auto-picked up** into the player's inventory when walked near. At Dawn, any uncollected ground loot **auto-magnetizes** to the player.
- **Drop Types:**
  1. **Relics:** Core bridge between nighttime combat and daytime grave control / Faith generation.
  2. **Healing Souls:** Occasional kill drops that immediately restore a portion of Keeper HP on pickup (never stored in inventory).
  3. **Rare Weapons & Tools (Unique Modifiers):** Low-chance drops from defeated zombies (higher chance from tougher archetypes) that grant special variants with unique passive modifiers—for example: A found item is usable from the next Day (equip it on the **Keeper Screen**), and every gun has its own upgrade level. Rare guns can drop any number of times. Spare rare items can be sold at the Blacksmith, but he never offers them for sale. Each of the 5 spade levels has one rare variant; it does not drop again while the player owns it.
     - *Blessed Spade:* Reduces funeral duration **and** weakens zombies emerging from graves dug with it.
     - *Silver-Lined Revolver / Sanctified Crossbow / Grave-Iron Blunderbuss:* Special firearm variants with unique combat perks (e.g., extra knockback, chance to slow, bonus damage vs. Brutes).

---

## 5. Daytime Interactive Stations

Located around the central **Chapel** inside the **Chapel Courtyard**, open **only during the Day**. Each station is a detailed **multi-square structure** (`2×2` or `3×2` squares); clicking/tapping any square within a station's footprint while within **`2.5` tiles** (measured to the closest edge/square of the footprint) opens its **Action Dialog** (clicking from farther away displays `"Move closer to interact"`): **Walk Behind, Not Through:** only the front row (`STATION_BASE_ROWS = 1`) of each station footprint, its base, is solid for movement and projectiles. The row behind it is roof, arch, or altar top and stays walkable, like the back of the Chapel; the station turns translucent while the Keeper stands behind it. The whole footprint can still be clicked/tapped. This rule applies to every future multi-square structure.

| Station | Currency | Responsibilities |
| :--- | :--- | :--- |
| **Blacksmith** | Gold | **Shop:** buy firearms (**Blunderbuss**, **Crossbow**; any number of copies), **HP & Mana Potions**, **Iron Spikes** and **Lantern Posts**; sell items for half their value. **Upgrade:** improve guns, the player's own spade, spikes and lanterns one level at a time. He sells no spades. |
| **Weapons Master** | Gold | Learn and upgrade **Martial Skills** (melee & ranged combat techniques). |
| **Chapel Altar** | Faith | Learn and upgrade **Spirit Skills** (holy attacks, buffs, crowd control); upgrade **Max Mana**. |
| **Sacrificial Altar** *(Unlockable)* | Relics → Faith | Opened with Faith **at the altar itself**, then converts collected **Relics** into **Faith**. |
| **Grave Plots** *(In Zones)* | Gold / Faith / Relics | Empty plot: perform funeral (select plot tier & optional Relic consecration). Occupied plot: consecrate existing grave. |
| **Chapel Bell** *(or HUD button)* | — | Ends Day and starts Night (enabled once the mandatory daily funeral is complete). |

---

## 6. Combat, Weapons, Skills & Defenses

### 6.1 Primary Combat & Controls
- **Movement & Aim (No Auto-Aim):** Twin-stick control (`WASD` + mouse cursor on desktop; left move stick + right aim/fire stick on mobile). Desktop holds Left Mouse Button to fire continuously toward the mouse cursor; mobile drags the right thumb stick past its outer deadzone/fire threshold to auto-fire continuously in the stick's aim direction.
- **Solid Bodies:** The Keeper and zombies never overlap, and neither do zombies with each other. The Keeper cannot walk through zombies and zombies cannot push the Keeper; they stop at contact and queue or spread around. *Evade Roll* is the only exception: it passes through zombies, and any zombie the Keeper lands on is moved aside.
- **Contact Damage:** Melee zombies (Shambler, Ghoul, Dread Brute) hurt the Keeper when their hitbox touches the Keeper's hitbox, not from a distance. Attack cooldowns and the `0.6 s` of protection after a hit still apply. Blight Spitters only hurt with bile.
- **Primary Firearms:** Work by Day and Night. Infinite continuous firing (no manual reload interruption). Players start with the **Revolver** (active in M4) and unlock/swap firearms via the Blacksmith in M5 as they earn Gold and open zones:
  - **Revolver:** Balanced fire rate, medium range, reliable single-target damage.
  - **Blunderbuss:** Wide short-range pellet cone with knockback—ideal for narrow alleys and swarming Ghouls.
  - **Crossbow:** High-damage piercing bolts suited for lined-up alley corridors and armored Dread Brutes.
- **Combat Readability & Feedback:**
  - **Post-Hit Invulnerability (`0.6 s`):** The Gravekeeper gains `0.6 s` of invulnerability frames after taking damage (brief hit flash + subtle screen shake) so alley zombie packs cannot instant-kill in a single frame.
  - **Zombie HP Bars:** Crisp pixel HP bars remain always visible above all living zombies.
  - **Floating Damage Numbers:** Hit damage pops cleanly above enemies, rising smoothly upward and fading out over **`1.0 s`**.
  - **Off-Screen Last-Zombie Indicator:** Once all scheduled spawn bursts have erupted and only **1 living zombie** remains outside the visible camera view, a crisp screen-edge directional arrow/pip points toward it so stragglers are easy to locate in the dark `96×96` graveyard.
- **Health & Mana:**
  - Both restore to **100% at Dawn**.
  - During Night, HP is restored via **HP Potions** or dropped **Healing Souls**; Mana is restored via **Mana Potions**.
  - Base Max Mana starts small and scales via **Faith** upgrades at the Chapel Altar.

### 6.2 Customizable Skill System (4-Slot Bottom Bar)
- The player has **4 active skill slots** on the bottom HUD bar and may freely allocate any unlocked **Martial** or **Spirit** skills into those 4 slots during Day.
- **10 Total MVP Skills (5 Martial + 5 Spirit):** Only 1 Martial (*Shovel Sweep*) and 1 Spirit (*Sanctuary Ward*) skill are available to learn in Zone 1; **1 new Martial and 1 new Spirit skill unlock with each new graveyard zone**, scaling up to powerful endgame skills in Zone 5 (see [DATA_AND_BALANCE_SPEC.md](file:///c:/Users/MichalPompa/Desktop/GraveKeeper/DATA_AND_BALANCE_SPEC.md)). Each skill can be upgraded twice (Lv 1 → 3).
- **Potions** (HP & Mana) sit in compact dedicated buttons beside the 4-slot skill bar so they do not occupy skill slots.
- **Skill Categories:**
  - **Martial Skills (Weapons Master — Gold):** Tied to melee (Shovel) and ranged firearms. Typically use cooldowns (0 or low Mana). Examples:
    - *Shovel Sweep (Melee):* Wide knockback arc in front of the player to clear space.
    - *Ricochet / Fan Shot (Ranged):* Rapid burst or bouncing projectile suited to alleyways.
    - *Evade / Vault (Mobility):* Quick dash with brief invulnerability frames.
  - **Spirit Skills (Chapel Altar — Faith):** Holy attacks, buffs, and crowd control. Consume **Mana** + cooldown. Examples:
    - *Consecrated Bolt (Attack):* High-damage piercing holy beam along a chosen line.
    - *Lantern Flare / Solar Circle (AoE Attack):* Calls down searing light on a chosen target zone, burning enemies inside.
    - *Sanctuary Ward (Buff):* Temporary damage reduction / movement boost or sacred aura.
    - *Hallowed Chains (Crowd Control):* Holds zombies inside a chosen target area, then slows them; at Lv 3 the chains also deal damage every second.
- **Tactical Pause Targeting (Aimed Skills):**
  - Triggering an aimed/AoE skill **pauses the game** and overlays a targeting reticle/area preview.
  - The player selects the desired target area/direction (click on desktop, tap/drag on mobile) and confirms (or cancels without spending Mana/cooldown), at which point the skill fires and real-time combat resumes. The Keeper turns towards the target.
  - Instant self-centered or directional melee skills (e.g., *Shovel Sweep*, *Sanctuary Ward*) execute immediately without interrupting flow.

### 6.3 Free-Placed Graveyard Defenses (Daytime Building Bar)
Purchased with **Gold** at the Blacksmith and placed **freely** on valid walkable `ALLEY` squares during the Day via the **Daytime Building Bar** (selectable defense slots: **Iron Spikes**, **Lantern Post** with inventory counts). Selecting a structure enters reach-gated Build Mode (`<= 2.5` tiles) with a translucent ghost preview; placing **one** structure immediately **exits Build Mode** (so the player can immediately choose their next action on mobile). Clicking empty `ALLEY` tiles outside Build Mode does not open a dialog. Placed defenses are **not pickable/relocatable** and have **durability** that wears out during Night combat. Every spike and lantern is an item with a level (1–5). When a new Zone opens, the Blacksmith automatically sells the version of that level; older ones in the inventory are upgraded one by one in his Upgrade tab. Placed defenses keep the level they were placed with. The Building Bar shows the total count and places the highest level first.
- **Iron Spikes:** Ground hazard placed in alleys/chokepoints; damages and slows zombies walking across them, losing durability per hit. Each level adds **durability** and **damage**.
- **Lantern Posts:** Illuminates a radius around the post; weakens and slows undead inside the light aura, burning down over nights. Each level adds **durability** and **light radius**.

---

## 7. Enemy Archetypes

When a grave is created during a funeral, one of **4 MVP zombie archetypes** is assigned at random (with spawn weights shifting toward tougher types in later zones). Un-upgraded graves in higher zones apply a difficulty scaling multiplier to zombie stats; upgraded plots apply a weakening reduction to HP, damage, and movement speed.

- **Zombie Speed Balance & Modifiable Speed Stat:** All zombie base speeds are kept at **`<= 50%`** of the Gravekeeper's **`288 px/s`** speed so every enemy pack remains kiteable (**Shambler** `115 px/s`, **Ghoul** `144 px/s`, **Blight Spitter** `100 px/s`, **Dread Brute** `82 px/s`). **Zombie movement speed is a modifiable stat** reduced by upgraded **Plot Tiers** (`0% / -8% / -16% / -24% / -32%` via `speedWeakeningPct`, floored at `0.35×` base), **Lantern Post light** (`-20%`, M6), **Iron Spikes** (`-35%`, M6), and **AoE slow skills** (such as *Hallowed Chains* `-40%` and future AoE slow effects in M5).

- **Visual Readability & Silhouette Baseline:** All zombies use purpose-made 4×4 hi-bit dark gothic spritesheets with pallid sage-grey / bone / weathered muddy-shroud palettes and distinct silhouettes so they read cleanly against both dark ground and the dark-cloaked, crimson-scarfed Gravekeeper (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md) and the approved Shambler baseline in [docs/art-references/ref_zombie_shambler_spritesheet.jpg](docs/art-references/ref_zombie_shambler_spritesheet.jpg)).

| Archetype | Role | Core Behavior | Tactical Counterplay |
| :--- | :--- | :--- | :--- |
| **Shambler** | Baseline melee | Steady speed, moderate HP, swarms in numbers. | Funnel through alleys/spikes; clear with Blunderbuss or AoE skills. |
| **Ghoul** | Fast rusher | Low HP, high movement speed, closes distance rapidly. | Shovel Sweep knockback, Lantern slow zones, crowd-control skills. |
| **Blight Spitter** | Ranged threat | Stops at mid-range to fire slow telegraphed bile projectiles; forces movement. | Side-step using alley cover; prioritize with Crossbow or Consecrated Bolt. |
| **Dread Brute** | Heavy bruiser | High HP, slow movement, heavy melee hit; higher chance to drop Relics or rare gear. | Kite around loops, weaken with Lantern Posts/plot upgrades, focus with heavy skills. |

---

## 8. HUD & UI Overview (Design Requirements)

Consistent with `TECHNICAL_SPEC.md`, the HUD remains minimal and uncluttered across desktop and mobile:
- **Top Resources Bar:** Displays **Day/Night indicator & Clock (`08:00`–`22:00`)**, **Gold**, **Faith**, **Relics**, **Nights Survived**, daytime **Begin Night** trigger, **Keeper** button (Keeper Screen), and **Pause** button.
- **Bottom Vitals & Context-Sensitive Bar (Daytime Building Bar vs. Night Combat Skill Bar):** Centered at the bottom edge with safe clearance from mobile thumb-stick zones:
  - **HP (left) and Mana (right) bars** stacked directly above the action bar, matched to the exact total width of the bottom bar with centered numeric values (always visible during both Day and Night).
  - **During Day (`Building Bar`):** Combat Potion buttons and the 4 Combat Skill Slots are hidden; the bottom bar transforms into the **Daytime Building Bar** with selectable defense slots (**Iron Spikes**, **Lantern Post** with inventory counts).
  - **During Night (`Combat Skill Bar`):** Switches back to the full combat bar — **4 customizable skill slots** (cooldown + Mana indicators + hotkey badges on desktop) flanked by compact **HP / Mana Potion** buttons (`[HP Pot] [S1–S4] [MP Pot]`).
- **Contextual Action Dialogs:** Clean modal overlays (closed with a red X in the top right corner, no Cancel/Close buttons, no scrolling on phones, zero debug coordinate footers or internal tile type labels) for:
  - Grave Plot interaction (Funeral / Plot Upgrade / Consecrate)
  - Daytime Stations (Blacksmith, Weapons Master, Chapel Altar, Sacrificial Altar)
  - **Keeper Screen** (Equipment and Skills tabs): choose the one gun carried into the night, a rare spade, and the 4 skill slots. Changes only during the Day; view-only at Night
  - Pause / Game Over summary (displaying Nights Survived, graves buried, zombies slain, and Restart Run).

---

## 9. MVP Scope Boundaries

### Included in v1 (MVP)
- Full Day (`08:00–22:00`, funeral-driven clock) / Night (staggered burst spawns, dawn recovery & loot magnet) loop.
- 5 unlockable graveyard zones (`10 / 15 / 20 / 25 / 30` plots = 100 total) with themed walled burial sections, straight avenues, and projectile-blocking structures.
- 3 firearms (Revolver, Blunderbuss, Crossbow) + Shovel + rare modified weapon/tool drops.
- 4-slot customizable skill bar with Martial (Weapons Master) and Spirit (Chapel Altar) skills, including pause-to-aim AoE targeting.
- Gold / Faith / Relics / Potions economy + Healing Souls.
- 4 zombie archetypes (Shambler, Ghoul, Blight Spitter, Dread Brute).
- Free-placed Iron Spikes and Lantern Posts.
- 4 daytime Chapel Courtyard stations + Grave Plot & Chapel Bell interactions.
- Arcade scoring (Nights Survived) and local high-score persistence.

### Explicitly Deferred (See [IDEAS_TO_EXPLORE.md](file:///c:/Users/MichalPompa/Desktop/GraveKeeper/IDEAS_TO_EXPLORE.md))
- Chapel HP / Tower-Defense loss condition.
- Roguelite cross-run meta-progression & permanent unlocks.
- Zombie salvage/upgrade materials crafting system.

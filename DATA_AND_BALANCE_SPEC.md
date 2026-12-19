# Map, Data & Balance Specification — GraveKeeper

This document defines the hand-crafted graveyard topology, pathfinding rules, complete MVP content rosters, baseline numerical balance, and versioned save schemas. All numerical values are **v1 baseline targets** designed to live in data-driven TypeScript config modules (`src/data/`) for rapid playtest tuning.

---

## 1. Hand-Crafted Graveyard Map & Pathfinding

### 1.1 Radial Hub-and-Wings Topology
The graveyard is a single hand-crafted **square tilemap** (**`64×64` logical world units per square**, rendered with **`128×128 px` hi-res pixel-art textures** for rich 32-bit detail; suggested bounds **`96 × 96` squares** = `6144 × 6144` world units) anchored by a **large central Chapel building (`8×6` squares)** inside a spacious **Chapel Courtyard (`20×16` squares)**, with **5 gated Graveyard Zones** radiating outward around it.

- **Organic Environmental Framing:** Non-walkable `WALL` and perimeter areas are richly dressed with dark gothic cypress/orchard trees, mossy boulders, weathered stumps, overgrown mossy turf, and each Zone's cohesive perimeter walls & locked wrought-iron gates. **No static structure or prop renders a synthetic shadow underneath it** (only moving characters render a subtle ground shadow).
- **Viewport-to-Zone Scale:** At native `1.0×` camera zoom on a `1280×720` screen (~`20×11` visible squares), even **Zone 1** (`~28×19` squares spanning north of the Courtyard) extends comfortably beyond a single screen, encouraging active exploration and camera follow from Day 1.

```text
                    +----------------------------+
                    |      Zone 5 (30 plots)     |
                    |     [Outer Catacombs]      |
                    +-------------||-------------+
                                  ||
     +--------------------+  +----+----+  +--------------------+
     |       Zone 4       |  | Zone 1  |  |       Zone 2       |
     |    (25 plots)      |==|(10 plts)|==|    (15 plots)      |
     |   [West Ossuary]   |  +----+----+  |   [East Orchard]   |
     +---------+----------+       ||      +----------+---------+
               |          +-------+-------+          |
               +==========|   CHAPEL      |==========+
                          |  [8x6 Bldg]   |
                          |  + Courtyard  |
                          | (2x2/3x2 Stn) |
                          +-------+-------+
                                  ||
                    +-------------+--------------+
                    |      Zone 3 (20 plots)     |
                    |     [South Crypts]         |
                    +----------------------------+
```
*(Double bars `||` / `==` denote wrought-iron zone gates that open permanently once the preceding zone is 100% filled.)*

### 1.2 Tile Types, Multi-Square Landmarks & Layout Rules
Every **`64×64 px`** square has one primary `TileType`:
- `CHAPEL_FLOOR`: Walkable courtyard stone surrounding the central Chapel building.
- `CHAPEL_BUILDING`: Impassable footprint (`8×6` squares = `512×384 px`) of the grand central gothic Chapel landmark (slate roof, stained-glass rose window, buttresses, bell tower). Blocks movement and projectiles.
- `STATION`: Impassable **multi-square** interactive station footprints placed around the Chapel Courtyard (clicking/tapping *any* square of a station opens its Action Dialog; blocks movement and projectiles):
  - **Blacksmith Forge:** `3×2` squares (`192×128 px`) — furnace, anvil, bellows, canopy.
  - **Weapons Master Pavilion:** `3×2` squares (`192×128 px`) — weapon racks, archery target, training post.
  - **Chapel Altar Portico:** `2×2` squares (`128×128 px`) — ornate sanctuary altar integrated at the Chapel entrance terrace.
  - **Sacrificial Altar Shrine:** `2×2` squares (`128×128 px`) — dark obsidian shrine (dormant until unlocked).
  - **Chapel Bell Arch:** `2×2` squares (`128×128 px`) — tall stone belfry arch with hanging brass bell.
- `ALLEY`: Walkable interior tile inside unlocked zones; valid for free placement of **Iron Spikes** and **Lantern Posts**. Visually differentiated into:
  - **Main Paths:** Worn cobblestone / stone-flagstone avenues linking the Courtyard, Zone gates, and grave plot clusters.
  - **Mossy Dirt / Earth:** Overgrown dark earth and sparse mossy grass filling the walkable spaces between main paths.
  - **Walkable Floor Decals:** Flat, non-blocking gothic detail overlays (**skulls, bones, ferns/foliage, fallen leaves, weeds, pebbles, cracked stone**) placed across paths and dirt without obstructing movement or defense placement.
- `PLOT`: `1×1` (`64×64 px`) grave plot square belonging to a specific `zoneId` (`1–5`). Empty & occupied plots are solid low-ground obstacles for movement (preserving alley chokepoints) while allowing projectiles to pass over.
- `WALL`: Impassable zone-themed architectural wall or **1×1 small structure** (weathered statues, obelisks, broken pillars, shrines, sarcophagi, skull cairns, obsidian obelisks, and iron braziers) shaping the ~50% maze interior and Courtyard/Zone perimeters. **Blocks both movement and projectiles.** To eliminate sharp mid-wall material transitions, the central **Chapel Courtyard perimeter** uses weathered parish stone (`stone_wall`) and **each Zone uses one single consistent `wallVariant`** across its entire maze and perimeter (configured via `ZoneThemeConfig.wallVariant` in `src/data/zones.ts`; zero mid-zone wall mixing). Structural walls auto-tile only with adjacent structural walls sharing the **exact same `wallVariant`** or with `GATE` tiles for clean finished edges at Courtyard/Zone borders. Preloaded/archived 1-tile-thick iron barriers (`wall_iron_fence`, `wall_iron_grate`) remain available for standalone enclosures or gate framing if needed, rather than being spliced mid-wall into Zone masonry or filling `2×2+` solid masses (see [ART_DIRECTION_SPEC.md](ART_DIRECTION_SPEC.md)).
- `GATE`: Impassable until `zoneId` unlocks (blocks movement and projectiles while locked), then converts to walkable `ALLEY`. Multi-tile locked gateways must adapt to passage orientation (`horizontal` for N/S passages bordered by walls E/W; `vertical` for E/W passages bordered by walls N/S) and render as one continuous chained gateway rather than repeating horizontal mini-gates vertically.

#### ~50% Maze Density, Per-Zone Themes & Projectile Cover
- **Target Structural Density:** Interior Zone layouts target **~50% structural obstacle coverage** (combining `WALL`, `PLOT`, and 1×1 small structures), creating winding corridors, sightline breaks, **tactical alcoves, and dead-ends** while guaranteeing via BFS that every `PLOT` and `GATE` remains reachable from the Chapel Courtyard.
- **Main Avenues & Corridors:** Primary paths connecting the Chapel Courtyard to Zone gates remain **2–3 squares wide**; interior maze branches narrow to **1–2 squares** with branching pockets and dead-end alcoves.
- **Projectile Blocking:** All solid structures (`WALL`, `CHAPEL_BUILDING`, `STATION`, locked `GATE`, and 1×1 decorative structures) **block player firearms and Blight Spitter bile projectiles** on impact, making maze corners meaningful combat cover.
- **Per-Zone Visual Themes (Single Consistent `wallVariant` per Zone; Zero Mid-Zone Wall Mixing):**
  - **Chapel Courtyard Perimeter:** `stone_wall` — classic weathered parish stone framing the warm sandstone sanctuary hub and its Zone gates.
  - **Zone 1 (North — Old Parish Yard):** `wallVariant: 'hedge'` (`smallStructures`: `statue`, `obelisk`) — cohesive overgrown thorny hedges across the entire Zone 1 maze and perimeter, accented by weathered statues & parish obelisks.
  - **Zone 2 (East — East Orchard):** `wallVariant: 'garden_wall'` (`smallStructures`: `shrine`, `statue`) — cohesive ivy-draped estate garden walls, gnarled orchard trees & mossy boulders, wayside stone shrines & weathered statues.
  - **Zone 3 (South — South Crypts):** `wallVariant: 'crypt_wall'` (`smallStructures`: `sarcophagus`, `broken_pillar`, `brazier`) — cohesive heavy carved crypt masonry, carved stone sarcophagi, cracked fluted stone pillars & glowing iron braziers.
  - **Zone 4 (West — West Ossuary):** `wallVariant: 'ossuary_wall'` (`smallStructures`: `skull_cairn`, `broken_pillar`, `brazier`) — cohesive bone-lined ossuary walls with irregular 1–2 plain-bay skull spacing (`wall_ossuary_wall` + `wall_ossuary_wall_plain`), stacked skull cairns, broken pillars & iron braziers.
  - **Zone 5 (Far North — Outer Catacombs):** `wallVariant: 'catacomb_wall'` (`smallStructures`: `obsidian_obelisk`, `brazier`, `statue`) — cohesive skull-free dark sculpted basalt catacomb walls, rune-carved obsidian obelisks, ember braziers & grim weathered statues.
  - *(Note: `wall_iron_fence` and `wall_iron_grate` remain preloaded/archived 1-tile-thick barrier assets in `public/assets/tiles/` for standalone enclosures or gate framing if needed, rather than being spliced mid-wall into Zone masonry.)*

### 1.3 Grid Pathfinding (BFS Flow-Field)
- During the Night phase, the game maintains a single **BFS distance flow-field** computed outward from the Gravekeeper's current square across all currently walkable squares (`CHAPEL_FLOOR`, `ALLEY`, open `GATE`).
- **Update cadence:** Recomputed whenever the player moves to a new square (throttled to max ~5 Hz), costing `< 0.5 ms` on a `96×96` grid even on mobile.
- **Trap & Lantern Walkability:** `ALLEY` squares containing **Iron Spikes** or **Lantern Posts** remain fully walkable with **no extra pathfinding penalty**, guaranteeing zombies march directly through chokepoint defenses rather than routing around them.
- **Local Separation:** Zombies follow the flow-field gradient toward the player plus lightweight boid separation so swarms don't collapse onto one exact pixel.

---

## 2. Graveyard Zones & Difficulty Progression

Filling all plots in Zone `N` immediately opens Zone `N+1`, increments `unlockedZone`, unlocks new station inventory/skills, and raises the baseline zombie power for newly dug **un-upgraded** plots.

| Zone | Plots Added | Cumulative Plots | Base Zombie HP / DMG Mult (Un-upgraded Plot) | Archetype Spawn Weights (Shambler / Ghoul / Spitter / Brute) | Unlocks on Entry |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **1** | 10 | 10 | `1.00×` / `1.00×` | `65% / 25% / 10% / 0%` | Revolver; Shovel Sweep & Sanctuary Ward; Spikes & Lanterns Lv1; Funeral Speed Lv1; Plot Tier 1–2 |
| **2** | 15 | 25 | `1.20×` / `1.10×` | `45% / 30% / 18% / 7%` | **Blunderbuss**; Evade Roll & Hallowed Chains; Spikes/Lanterns Lv2; Funeral Speed Lv2; Plot Tier 3 |
| **3** | 20 | 45 | `1.45×` / `1.25×` | `30% / 28% / 25% / 17%` | **Crossbow**; Fan Volley & Consecrated Bolt; Spikes/Lanterns Lv3; Funeral Speed Lv3 |
| **4** | 25 | 70 | `1.75×` / `1.40×` | `20% / 25% / 30% / 25%` | Tier 4 Firearm & Defense upgrades; Gravebreaker Shot & Lantern Flare |
| **5** | 30 | 100 | `2.10×` / `1.60×` | `15% / 25% / 28% / 32%` | Tier 5 Max upgrades; Endgame skills (**Lead Tempest** & **Divine Judgment**) |

*(Existing graves retain the zone multiplier from when they were buried, rewarding players who upgraded early plots while making fresh outer-zone graves noticeably more dangerous.)*

---

## 3. Funerals, Clock, Plots & Economy

### 3.1 Daylight Clock & Funeral Speed Upgrades
- Day window: **`08:00` → `22:00`** (`14` available hours).
- Mandatory minimum: **`1` funeral/day** (waived only if all 100 plots are filled).

| Funeral Tool Level | Unlock Zone | Gold Cost | Time per Funeral | Max Funerals / Day |
| :---: | :---: | :---: | :---: | :---: |
| **Lv 0** (Rusty Spade — Start) | 1 | — | **4.0 h** | 3 (`12h` used) |
| **Lv 1** (Iron Spade) | 1 | 80 Gold | **3.5 h** | 4 (`14h` used) |
| **Lv 2** (Tempered Shovel) | 2 | 180 Gold | **3.0 h** | 4 (`12h` used) |
| **Lv 3** (Master Grave-Spade) | 3 | 340 Gold | **2.5 h** | 5 (`12.5h` used) |
| **Lv 4** (Undertaker's Reliquary Spade) | 4 | 550 Gold | **2.0 h** | 7 (`14h` used) |

### 3.2 Funeral Payouts & Plot Tiers
Base funeral payout scales slightly by zone (`Zone 1: 30 Gold / 15 Faith`, `+10 Gold / +5 Faith` per higher zone).

| Plot Tier | Unlock Zone | Extra Gold Cost | Zombie Weakening Effect | Notes |
| :--- | :---: | :---: | :--- | :--- |
| **Tier 1: Earth Grave** | 1 | `0 Gold` | `0%` (full zone scaling) | Default free burial |
| **Tier 2: Stone Tomb** | 1 | `25 Gold` | **-20% HP, -15% DMG** | Economical early mitigation |
| **Tier 3: Reinforced Crypt** | 2 | `60 Gold` | **-40% HP, -30% DMG** | High-value counter to Zone 3–5 scaling |

### 3.3 Grave Consecration & Sacrificial Altar
- **Consecrate During Funeral:** Spend **`1 Relic`** (0 Faith) → grave starts Consecrated (spawns **0 zombies** permanently).
- **Consecrate Existing Grave (Day):** Spend **`1 Relic`** OR **`35 Faith`** (`+10 Faith` per zone tier of the grave) → permanently disables spawning.
- **Sacrificial Altar:**
  - Unlock cost at Chapel Altar: **`40 Faith`** (available from Zone 1).
  - Conversion rate: **`1 Relic → 25 Faith`**.

---

## 4. Keeper Stats, Firearms & Rare Drops

### 4.1 Gravekeeper Base Stats & Mana Progression
- **Base HP:** `100` (restored to 100% at Dawn).
- **Move Speed:** `288 px/s` (`4.5 squares/s` on the `64×64 px` grid).
- **Base Max Mana:** `60` (restored to 100% at Dawn).
- **Max Mana Upgrades (Chapel Altar — Faith):** 5 levels (`+25 Max Mana` per level → up to `185 Max Mana`; costs `25 / 50 / 85 / 130 / 190 Faith`).

### 4.2 Gothic Firearms (Blacksmith — Gold)
All firearms feature **infinite continuous firing** (no reload lock). Each firearm can be upgraded across **5 levels** (`+15% damage` per level, max upgrade level capped by `unlockedZone`).

| Firearm | Unlock Zone | Buy Cost | Base DMG | Fire Rate | Projectiles / Behavior | Range |
| :--- | :---: | :---: | :---: | :---: | :--- | :---: |
| **Revolver** *(Starter)* | 1 | Free | `14` | `3.2 /s` | 1 accurate fast round | `640 px` (10 squares) |
| **Blunderbuss** | 2 | `160 Gold` | `9 × 5` | `1.3 /s` | 5-pellet `36°` cone + light knockback | `352 px` (5.5 squares) |
| **Crossbow** | 3 | `280 Gold` | `34` | `1.5 /s` | 1 high-velocity bolt, pierces up to `2` enemies | `832 px` (13 squares) |

### 4.3 Rare Zombie-Dropped Weapons & Tools (Unique Modifiers)
Dropped rarely by slain zombies (never sold for Gold; equippable via the Blacksmith loadout tab). Each rare item replaces/enhances its base weapon or funeral tool with a unique passive modifier:

| Rare Item | Slot | Unique Passive Modifier |
| :--- | :--- | :--- |
| **Blessed Spade** | Funeral Tool | `-0.5h` funeral duration **and** graves dug with it spawn zombies with `-15% HP` (stacks with Plot Tiers). |
| **Gilded Undertaker's Shovel** | Funeral Tool | `-0.5h` funeral duration **and** `+20%` Gold & Faith earned from funerals dug with it. |
| **Silver-Lined Revolver** | Firearm | `+25%` bonus damage vs. **Dread Brutes** and **Blight Spitters**. |
| **Hellfire Blunderbuss** | Firearm | Pellets apply a 2s burn (`6 DPS`) and `+30%` knockback. |
| **Sanctified Crossbow** | Firearm | Bolts pierce `+2` extra enemies and deal `+20%` holy bonus damage inside Lantern light. |

---

## 5. Complete MVP Skill Roster (5 Martial + 5 Spirit)

Players have **4 customizable skill slots**. **1 Martial** and **1 Spirit** skill unlock per zone (**10 total skills**), scaling significantly in power for higher zones. Each learned skill can also be upgraded (`Lv 1 → Lv 3`) at its respective station.

### 5.1 Martial Skills (Weapons Master — Gold)

| Unlock Zone | Skill Name | Targeting | Learn Cost | Cooldown | Mana | MVP Effect (Lv 1 Baseline) |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **1** | **Shovel Sweep** | Instant (Aim Cone) | `45 Gold` | `4.0 s` | `0` | `140°` melee arc (`128 px` reach); `24 DMG` + strong knockback. |
| **2** | **Evade Roll** | Instant (Move Dir) | `110 Gold` | `5.5 s` | `0` | Quick `224 px` dash with `0.35 s` invulnerability frames; passes through enemies. |
| **3** | **Fan Volley** | Instant (Aim Cone) | `210 Gold` | `7.0 s` | `10` | Fires a rapid 7-shot spread (`60°`) dealing `18 DMG` per shot with mild knockback. |
| **4** | **Gravebreaker Shot** | **Pause-to-Aim (Line)** | `340 Gold` | `9.5 s` | `15` | High-caliber piercing line (`896 px`); `95 DMG` to all zombies in line, breaks Brute armor. |
| **5** *(Endgame)* | **Lead Tempest** | **Pause-to-Aim (AoE Circle)** | `520 Gold` | `14.0 s` | `20` | Unleashes a `3.0 s` hail of silvered fire in a `224 px` radius (`220 total DMG` + heavy stagger/knockback). |

### 5.2 Spirit Skills (Chapel Altar — Faith)

| Unlock Zone | Skill Name | Targeting | Learn Cost | Cooldown | Mana | MVP Effect (Lv 1 Baseline) |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| **1** | **Sanctuary Ward** | Instant (Self Buff) | `25 Faith` | `10.0 s` | `20` | Grants a `35 HP` holy shield and `+20%` move speed for `5.0 s`. |
| **2** | **Hallowed Chains** | **Pause-to-Aim (AoE Circle)** | `55 Faith` | `9.0 s` | `25` | Roots undead in a `176 px` radius for `2.5 s`, then slows them by `40%` for `3.0 s`. |
| **3** | **Consecrated Bolt** | **Pause-to-Aim (Line)** | `105 Faith` | `8.0 s` | `30` | Fires a piercing radiant beam (`832 px`, `64 px` wide) dealing `80 Holy DMG` to all struck enemies. |
| **4** | **Lantern Flare** | **Pause-to-Aim (AoE Circle)** | `175 Faith` | `11.0 s` | `35` | Ignites a `192 px` zone for `4.5 s`, dealing `36 DPS` holy burn and weakening enemy damage by `25%`. |
| **5** *(Endgame)* | **Divine Judgment** | **Pause-to-Aim (AoE Circle)** | `280 Faith` | `16.0 s` | `50` | Calls a pillar of dawn (`256 px` radius): `180 instant Holy DMG`, `2.0 s` stun, plus `40 DPS` consecrated ground for `4.0 s`. |

---

## 6. Defenses & Consumables (Blacksmith — Gold)

### 6.1 Free-Placed Defenses (Non-Pickable, With Durability)
Once placed on an `ALLEY` square via the Tile Action Picker, defenses **cannot be picked up**. They wear down during Night combat and are destroyed when durability reaches `0` (freeing the square again). Blueprint upgrades unlock with graveyard zones and improve newly placed defenses (and scale damage/radius of active defenses).

| Defense | Buy Cost | Base Effect | Durability Model | Upgrade Tracks (Unlocked per Zone 1–5) |
| :--- | :---: | :--- | :--- | :--- |
| **Iron Spikes** | `35 Gold` | Deals `12 DMG` per trigger (`0.6 s` tick) & slows zombies by `35%` while on tile. | **20 hits** (loses `1` durability per damage tick; breaks at `0`). | **Durability** (`+8 hits/lv`) & **Spike Damage** (`+5 DMG/lv`). |
| **Lantern Post** | `50 Gold` | Illuminates `192 px` radius (`3 squares`); zombies inside take `+20%` damage and move `20%` slower. | **3 Nights** (burns `1` oil/durability per survived night; burns out at `0`). | **Durability** (`+1 Night/lv`) & **Light Radius** (`+48 px/lv`). |

### 6.2 Potions (Blacksmith — Gold)
- **HP Potion:** `25 Gold` — Restores **`45 HP`** immediately (`Q` on desktop / left potion tap button on mobile).
- **Mana Potion:** `25 Gold` — Restores **`45 Mana`** immediately (`E` on desktop / right potion tap button on mobile).

---

## 7. Enemy Archetypes, Staggered Spawning & Loot Tables

### 7.1 Zombie Archetype Base Stats (Zone 1, Un-upgraded Plot)

| Archetype | Base HP | Speed | Contact / Attack DMG | Behavior |
| :--- | :---: | :---: | :---: | :--- |
| **Shambler** | `36` | `145 px/s` | `10` (melee) | Standard pursuer; pressures in numbers. |
| **Ghoul** | `24` | `240 px/s` | `8` (fast melee) | Rapid alley flanker; punishes standing still. |
| **Blight Spitter** | `32` | `135 px/s` | `12` (ranged bile, `320 px/s` proj) | Stops at `~384 px` (`6 squares`) line-of-sight to fire telegraphed bile (`2.2 s` cooldown). |
| **Dread Brute** | `115` | `105 px/s` | `22` (heavy melee) | High-HP juggernaut; resists knockback by `50%`. |

#### Effective Zombie Stat Formula
$$\text{FinalHP} = \text{BaseHP} \times \text{ZoneMult}_{\text{HP}} \times (1 - \text{PlotWeakening}_{\text{HP}}) \times (1 - \text{ToolWeakening}_{\text{HP}})$$
*(Same multiplicative pattern applies to damage, clamped to a minimum floor of `0.35×` base stats so upgraded plots never produce zero-damage enemies.)*

### 7.2 Staggered Cluster Spawn Algorithm
At the start of Night (`22:00`):
1. Collect all occupied, unconsecrated graves (`activeGraves`). If `activeGraves.length === 0`, Night resolves immediately at Dawn.
2. Group `activeGraves` into spatial **nearby clusters** (3–6 graves per burst, prioritizing graves in adjacent pockets) so zombies emerge in cohesive local pockets instead of one chaotic instant flood.
3. Release bursts sequentially every **`4.5 s`** (or immediately when fewer than `3` living zombies remain on the field, keeping pacing snappy).
4. Each erupting grave plays a **`1.5 s` ground rumble + glowing crack telegraph** before spawning its assigned zombie.

### 7.3 Zombie Drop Tables (No Gold Drops)

| Archetype | Relic Drop Chance | Healing Soul Chance (`+15 HP`) | Rare Weapon / Tool Chance |
| :--- | :---: | :---: | :---: |
| **Shambler** | `10%` | `8%` | `0.5%` |
| **Ghoul** | `12%` | `10%` | `0.8%` |
| **Blight Spitter** | `18%` | `12%` | `1.5%` |
| **Dread Brute** | `40%` | `22%` | `5.0%` |

- Duplicate rare drops are automatically prevented (if a rolled rare item is already owned, it rerolls to an unowned rare item; if all rare items are owned, it converts to **`1 guaranteed Relic`**).

---

## 8. Persistence & Save Schemas (`localStorage`)

Three independent keys isolate run state, arcade records, and user preferences:
- `gravekeeper_run_v1` — Active run save (cleared on Game Over).
- `gravekeeper_records_v1` — High scores & run history stats.
- `gravekeeper_settings_v1` — Audio & UX preferences.

### 8.1 Save-on-Demand & Dawn Auto-Save Semantics
- **At Dawn:** Automatically writes `gravekeeper_run_v1` with `phase: "day"`, `clockHours: 8`, full HP/Mana.
- **Save on Demand (During Day):** Immediately writes the exact current Day state (clock, resources, graves, traps, skills, inventory).
- **Save on Demand (During Night — Option A):** Writes the immutable **Start-of-Night checkpoint** captured when the player triggered `BEGIN_NIGHT` (full pre-night HP/Mana/loadout, `phase: "night_start"`). Reloading cleanly restarts the current night from `22:00` without mid-wave serialization glitches.

### 8.2 Schema Definitions (Conceptual Data Contracts)

#### `RunSaveV1` (`gravekeeper_run_v1`)
- `schemaVersion`: `1`
- `savedAtIso`: string
- `phase`: `"day" | "night_start"`
- `dayNumber`: number (`1+`)
- `nightsSurvived`: number (`0+`)
- `clockHours`: number (`8.0` – `22.0`)
- `funeralsDoneToday`: number
- `unlockedZone`: `1 | 2 | 3 | 4 | 5`
- `sacrificialAltarUnlocked`: boolean
- `resources`: `{ gold: number, faith: number, relics: number }`
- `potions`: `{ hp: number, mana: number }`
- `defenseInventory`: `{ ironSpikes: number, lanternPosts: number }`
- `keeper`:
  - `equippedFirearmId`: string
  - `equippedToolId`: string
  - `ownedFirearms`: `Record<string, { level: number }>`
  - `ownedRareItems`: `string[]`
  - `funeralSpeedLevel`: number
  - `maxManaLevel`: number
  - `learnedSkills`: `Record<string, { level: number }>`
  - `skillLoadout`: `[string | null, string | null, string | null, string | null]`
- `defenseUpgrades`: `{ spikesDamageLv: number, spikesDurabilityLv: number, lanternRadiusLv: number, lanternDurabilityLv: number }`
- `graves`: Array of `{ plotId: string, zoneId: number, plotTier: 1 | 2 | 3, consecrated: boolean, archetypeId: string, toolWeakeningPct: number }`
- `placedDefenses`: Array of `{ tileX: number, tileY: number, type: "iron_spikes" | "lantern_post", remainingDurability: number }`
- `runStats`: `{ totalFunerals: number, gravesConsecrated: number, zombiesSlain: number }`

#### `RecordsV1` (`gravekeeper_records_v1`)
- `schemaVersion`: `1`
- `bestNightsSurvived`: number
- `totalRunsPlayed`: number

#### `SettingsV1` (`gravekeeper_settings_v1`)
- `schemaVersion`: `1`
- `masterVolume`: number (`0..1`)
- `sfxVolume`: number (`0..1`)
- `musicVolume`: number (`0..1`)
- `screenShakeEnabled`: boolean

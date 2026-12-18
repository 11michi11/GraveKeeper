# Game Design & Mechanics Specification — GraveKeeper

## 1. High-Level Concept

**GraveKeeper** is a single-player, top-down twin-stick gothic action shooter structured around an escalating **Day / Night loop**:
- **By Day:** Manage a growing graveyard. Perform funerals on grave plots to earn **Gold** and **Faith**, spend resources at daytime stations around the Chapel to upgrade your weapons, skills, and tools, consecrate graves, and place defensive traps and lanterns in graveyard alleys.
- **By Night:** Survive against undead rising from every unconsecrated grave you have buried. Fight with gothic firearms, a shovel, and customizable martial and spirit skills, collecting rare gear, relics, and healing souls.
- **Core Risk–Reward Tension:** Funerals are the **sole source of Gold** and a primary source of Faith, but every unconsecrated grave permanently adds to future nighttime zombie waves. Performing extra funerals accelerates your economy—at the cost of harder nights and faster progression into deadlier graveyard sections.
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
- **End-of-Daylight Behavior:** Once remaining daylight is less than the current funeral duration (or clock reaches `22:00`), no more funerals can be started that day, but the player may still finish shopping, equipping skills, and placing traps before ringing the **Chapel Bell** (or pressing **Begin Night**).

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

### 3.1 Structured Alleyway Layout (Simplified Maze)
- The graveyard is **not** an open flat field. At the exact center stands a **large landmark Chapel building** (`8×6` squares) surrounded by a spacious **Chapel Courtyard** housing multi-square daytime stations, with **5 gated Graveyard Sections** radiating outward around it.
- Even **Section 1** is spacious enough that it extends well beyond a single screen, encouraging real exploration and camera panning across winding alleys from Day 1.
- Each section features a simplified maze-like structure of **walls, hedges, iron fences, narrow alleys, and plot subsections**.
- This topology creates natural **chokepoints**, making free-placed traps (Iron Spikes) and Lantern Posts tactically impactful because zombies must navigate alleys instead of walking freely around defenses.

### 3.2 Five Expandable Sections
The graveyard scales across **5 sections**, starting at **10 plots** and growing by **+5 plots** per section (**100 total plots**):

| Section | New Plots | Cumulative Plots | Difficulty & Unlock Effect |
| :--- | :---: | :---: | :--- |
| **Section 1** | 10 | 10 | Starting area; allows initial upgrades and learning the loop. |
| **Section 2** | 15 | 25 | Unlocks upon filling Section 1; un-upgraded plots spawn stronger zombies; unlocks Tier 2 weapons, skills & upgrades. |
| **Section 3** | 20 | 45 | Unlocks upon filling Section 2; higher baseline zombie power & tougher archetypes; unlocks Tier 3 gear & skills. |
| **Section 4** | 25 | 70 | Unlocks upon filling Section 3; elevated threat scaling; unlocks Tier 4 upgrades. |
| **Section 5** | 30 | 100 | Final graveyard wing; maximum baseline difficulty & top-tier unlocks. |

- **Section Unlock Trigger:** Filling **all plots** in the currently active section automatically unlocks the gate to the next section.
- **Full-Graveyard Edge Case (All 100 Plots Filled):** Once all 5 sections (100 plots) are filled, the mandatory daily funeral requirement is lifted; players may continue preparing during Day and surviving consecutive Nights against all remaining unconsecrated graves to push their score.

### 3.3 Funerals, Plot Upgrades & Consecration
Funerals are initiated by walking up to any **empty plot** during the Day and interacting with it to open the **Funeral Action Dialog**:
1. **Plot Tier Upgrade (Gold):** Before burying, the player can choose a standard plot (free) or pay **Gold** for an upgraded plot tier (e.g., *Wooden Plot → Stone Plot → Reinforced Crypt*).
   - Higher plot tiers **weaken the zombie** spawned by that grave (reduced HP and/or damage, offsetting the difficulty scaling of later sections).
2. **Consecration (Disables Spawning):**
   - **During Funeral:** The player may spend a **Relic** (dropped by zombies) directly in the Funeral Action Dialog to **consecrate** the grave immediately.
   - **Post-Burial:** Interacting with an existing occupied, unconsecrated grave during the Day allows the player to consecrate it using **Faith** or a **Relic**.
   - A **consecrated grave** visually changes (holy glow/cross) and spawns **0 zombies** on all subsequent nights.
3. **Rewards & Assignment:**
   - Completing a funeral advances the clock by the current funeral duration, awards **Gold** and **Faith**, and permanently assigns a **random zombie archetype** (weighted by current section tier) to the grave.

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
  3. **Rare Weapons & Tools (Unique Modifiers):** Low-chance drops from defeated zombies (higher chance from tougher archetypes) that grant special variants with unique passive modifiers—for example:
     - *Blessed Spade:* Reduces funeral duration **and** weakens zombies emerging from graves dug with it.
     - *Silver-Lined Revolver / Sanctified Crossbow / Grave-Iron Blunderbuss:* Special firearm variants with unique combat perks (e.g., extra knockback, chance to slow, bonus damage vs. Brutes).

---

## 5. Daytime Interactive Stations

Located around the central **Chapel** inside the **Chapel Courtyard**, open **only during the Day**. Each station is a detailed **multi-square structure** (`2×2` or `3×2` squares); clicking/tapping any square within a station's footprint opens its **Action Dialog**:

| Station | Currency | Responsibilities |
| :--- | :--- | :--- |
| **Blacksmith** | Gold | Buy/equip/upgrade firearms (**Revolver**, **Blunderbuss**, **Crossbow**); buy **Funeral Speed** upgrades (tools); buy **HP & Mana Potions**; purchase **Lantern Posts** & **Iron Spikes** for placement. |
| **Weapons Master** | Gold | Learn, upgrade, and equip **Martial Skills** (melee & ranged combat techniques). |
| **Chapel Altar** | Faith | Learn, upgrade, and equip **Spirit Skills** (holy attacks, buffs, crowd control); upgrade **Max Mana**; unlock the **Sacrificial Altar**. |
| **Sacrificial Altar** *(Unlockable)* | Relics → Faith | Convert collected **Relics** into **Faith**. |
| **Grave Plots** *(In Sections)* | Gold / Faith / Relics | Empty plot: perform funeral (select plot tier & optional Relic consecration). Occupied plot: consecrate existing grave. |
| **Chapel Bell** *(or HUD button)* | — | Ends Day and starts Night (enabled once the mandatory daily funeral is complete). |

---

## 6. Combat, Weapons, Skills & Defenses

### 6.1 Primary Combat & Controls
- **Movement & Aim:** Twin-stick control (`WASD` + mouse cursor on desktop; left move stick + right aim/fire stick on mobile).
- **Primary Firearms:** Infinite continuous firing (no manual reload interruption). Players start with the **Revolver** and can unlock/swap firearms as they earn Gold and open sections:
  - **Revolver:** Balanced fire rate, medium range, reliable single-target damage.
  - **Blunderbuss:** Wide short-range pellet cone with knockback—ideal for narrow alleys and swarming Ghouls.
  - **Crossbow:** High-damage piercing bolts suited for lined-up alley corridors and armored Dread Brutes.
- **Health & Mana:**
  - Both restore to **100% at Dawn**.
  - During Night, HP is restored via **HP Potions** or dropped **Healing Souls**; Mana is restored via **Mana Potions**.
  - Base Max Mana starts small and scales via **Faith** upgrades at the Chapel Altar.

### 6.2 Customizable Skill System (4-Slot Bottom Bar)
- The player has **4 active skill slots** on the bottom HUD bar and may freely allocate any unlocked **Martial** or **Spirit** skills into those 4 slots during Day.
- **10 Total MVP Skills (5 Martial + 5 Spirit):** Only 1 Martial (*Shovel Sweep*) and 1 Spirit (*Sanctuary Ward*) skill are available to learn in Section 1; **1 new Martial and 1 new Spirit skill unlock with each new graveyard section**, scaling up to powerful endgame skills in Section 5 (see [DATA_AND_BALANCE_SPEC.md](file:///c:/Users/MichalPompa/Desktop/GraveKeeper/DATA_AND_BALANCE_SPEC.md)).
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
    - *Hallowed Chains / Turn Undead (Crowd Control):* Roots, slows, or pushes back zombies within a chosen target area.
- **Tactical Pause Targeting (Aimed Skills):**
  - Triggering an aimed/AoE skill **pauses the game** and overlays a targeting reticle/area preview.
  - The player selects the desired target area/direction (click on desktop, tap/drag on mobile) and confirms (or cancels without spending Mana/cooldown), at which point the skill fires and real-time combat resumes.
  - Instant self-centered or directional melee skills (e.g., *Shovel Sweep*, *Sanctuary Ward*) execute immediately without interrupting flow.

### 6.3 Free-Placed Graveyard Defenses
Purchased with **Gold** at the Blacksmith and placed **freely** on valid walkable alley/path squares during the Day via the Tile Action Picker. Placed defenses are **not pickable/relocatable** and have **durability** that wears out during Night combat. Both defenses have upgrade tracks unlocked across graveyard sections:
- **Iron Spikes:** Ground hazard placed in alleys/chokepoints; damages and slows zombies walking across them, losing durability per hit. Upgradeable for **Durability** and **Damage**.
- **Lantern Posts:** Illuminates a radius around the post; weakens and slows undead inside the light aura, burning down over nights. Upgradeable for **Durability** and **Light Radius**.

---

## 7. Enemy Archetypes

When a grave is created during a funeral, one of **4 MVP zombie archetypes** is assigned at random (with spawn weights shifting toward tougher types in later sections). Un-upgraded graves in higher sections apply a difficulty scaling multiplier to zombie stats; upgraded plots apply a weakening reduction.

| Archetype | Role | Core Behavior | Tactical Counterplay |
| :--- | :--- | :--- | :--- |
| **Shambler** | Baseline melee | Steady speed, moderate HP, swarms in numbers. | Funnel through alleys/spikes; clear with Blunderbuss or AoE skills. |
| **Ghoul** | Fast rusher | Low HP, high movement speed, closes distance rapidly. | Shovel Sweep knockback, Lantern slow zones, crowd-control skills. |
| **Blight Spitter** | Ranged threat | Stops at mid-range to fire slow telegraphed bile projectiles; forces movement. | Side-step using alley cover; prioritize with Crossbow or Consecrated Bolt. |
| **Dread Brute** | Heavy bruiser | High HP, slow movement, heavy melee hit; higher chance to drop Relics or rare gear. | Kite around loops, weaken with Lantern Posts/plot upgrades, focus with heavy skills. |

---

## 8. HUD & UI Overview (Design Requirements)

Consistent with `TECHNICAL_SPEC.md`, the HUD remains minimal and uncluttered across desktop and mobile:
- **Top Resources Section:** Displays **Day/Night indicator & Clock (`08:00`–`22:00`)**, **Gold**, **Faith**, **Relics**, and **Nights Survived** (plus current HP & Mana bars).
- **Bottom Skill Bar:** **4 customizable skill slots** (cooldown + Mana indicators + hotkey badges on desktop) flanked by compact **HP / Mana Potion** buttons, positioned safely between the mobile left/right virtual thumb-stick zones.
- **Contextual Action Dialogs:** Clean modal overlays for:
  - Grave Plot interaction (Funeral / Plot Upgrade / Consecrate)
  - Daytime Stations (Blacksmith, Weapons Master, Chapel Altar, Sacrificial Altar)
  - Skill Loadout assignment (slotting learned skills into the 4 bar slots)
  - Pause / Game Over summary (displaying Nights Survived, graves buried, zombies slain, and Restart Run).

---

## 9. MVP Scope Boundaries

### Included in v1 (MVP)
- Full Day (`08:00–22:00`, funeral-driven clock) / Night (staggered burst spawns, dawn recovery & loot magnet) loop.
- 5 unlockable graveyard sections (`10 / 15 / 20 / 25 / 30` plots = 100 total) with simplified alleyway/chokepoint architecture.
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

# UI, Controls & UX Specification — GraveKeeper

## 1. Visual Direction & Rendering Style

- **Art Style:** **High-Resolution 32-bit Dark Gothic Pixel Art (Stardew / Graveyard-Keeper Level of Detail, Dark Gothic Palette)**
  - **2× Hi-Res Texel Density:** Each logical `64×64` world square renders **`128×128 px`** of detailed pixel artwork (`0.5` world scale so every screen pixel is richly detailed even on high-DPI displays):
    - Central **Chapel Building (`8×6` squares):** up to `1024×768 px` artwork with pitched slate shingles, stone masonry, gothic buttresses, stained-glass rose window, arched oak double doors, and bell tower.
    - **Multi-Square Daytime Stations (`3×2` / `2×2` squares):** `384×256 px` and `256×256 px` richly illustrated structures (Blacksmith Forge, Weapons Master Pavilion, Chapel Altar, Sacrificial Altar, Chapel Bell Arch).
    - **Characters & Animation:** Detailed 3/4 top-down **4-way animated sprite sheets** (facing Down, Up, Left, Right; multi-frame walk cycle + idle) for **all moving characters** — the Gravekeeper (`~112×160 px`) and all 4 zombie archetypes (`~112×112 px`).
    - **Props & Small Structures:** `128×128 px` tombstones/crypts, gnarled cypress/orchard trees, mossy boulders, wrought-iron fences, flickering lanterns, and **1×1 impassable small structures** (weathered statues, obelisks, broken pillars, mini-shrines, iron braziers).
  - **Ground Shadows Rule:** **Static structures and props never have synthetic shadows drawn underneath them** (Chapel, stations, lanterns, trees, boulders, walls, and small structures sit directly grounded on the terrain so they never look like they are levitating). Only **moving characters** (Gravekeeper and zombies) render a subtle ground shadow beneath their feet.
  - **Organic Terrain & Floor Detail:** Walkable Zone interiors visually distinguish **main worn cobblestone/stone paths** (linking the Chapel Courtyard, Zone gates, and plot clusters) from **overgrown mossy dirt/earth** in between — both remain walkable and valid for trap/lantern placement. Floors are dressed with flat, non-blocking walkable decals (**skulls, bones, ferns/foliage, fallen leaves, weeds, cracked stones, pebbles**) while preserving clear `64×64` logical square boundaries for tile picking and collision.
  - **Asset Pipeline:** Real transparent PNG sprites and seamless ground textures stored in `public/assets/sprites/` and loaded by `PreloadScene`.
- **Atmosphere & Day/Night Mood:**
  - **Day:** Overcast muted slate-blues, desaturated mossy greens, weathered stone, warm torchlight near Chapel stations.
  - **Night:** Deep indigo/charcoal darkness overlay with soft radial warm glow around the Gravekeeper, **Lantern Posts**, muzzle flashes, and holy magic effects (enhancing readability of enemies, traps, and projectiles).
- **UI Aesthetic:** Minimal dark gothic parchment/iron framing (high-contrast cream/gold/pale-blue typography, crisp borders, icon-driven resource pills) implemented with **Preact + CSS**.

---

## 2. Viewport, Mobile Orientation & HUD Layout

### 2.1 Landscape Enforcement (Mobile)
- Mobile play **enforces Landscape orientation**.
- If a touch/mobile viewport is detected in Portrait (`height > width`), the UI overlay renders a full-screen **"Rotate Device to Landscape"** modal:
  - During Night combat, entering Portrait immediately **pauses** the simulation until the device returns to Landscape.
  - Safe-area insets (`env(safe-area-inset-left/right/top/bottom)`) are applied to all edge-anchored HUD panels so notches and OS gesture bars never obscure controls.

### 2.2 Screen Zones (Desktop & Mobile Landscape)

```text
+-------------------------------------------------------------------------+
| [Day 3 | 12:00]  [Gold] [Faith] [Relics]    [Nights: 2] [Begin Night] [=]|
|                                                                         |
|                                                                         |
|            ( Full-Viewport Phaser 3 Tile-Grid Graveyard )               |
|                                                                         |
|                    [HP ██████████] [MP ██████████]                      |
|   [Left Stick]                                         [Right Stick]    |
|   (Mobile Only)   [HP] [S1] [S2] [S3] [S4] [MP]        (Mobile Only)    |
+-------------------------------------------------------------------------+
```

- **Canvas Layer (`z-index: 0`):** Occupies `100vw × 100dvh` with `touch-action: none` and `user-select: none`.
- **UI Overlay Root (`z-index: 10`):** `pointer-events: none` by default; only interactive HUD elements and open dialogs enable `pointer-events: auto`.
- **HUD Elements:**
  - **Top-Left:** Phase & Clock badge (`Day N — 08:00` or `Night N — X Remaining`) and current area/Zone badge.
  - **Top-Center / Top-Right:** Resource counters (**Gold**, **Faith**, **Relics**), **Nights Survived** score, daytime **"Begin Night"** button (enabled once ≥ 1 funeral is complete; visually highlights/pulses once Dusk is reached and no further funerals fit before `22:00`; hidden at night), and **Pause / Save (`=`)** button.
  - **Bottom-Center Vitals & Action Bar Stack:**
    - **HP & Mana Bar Row (directly above the action bar):** Centered horizontally and **matched to the exact total width of the entire bottom action bar** (`[HP Pot] [S1–S4] [MP Pot]`) — never stretched across the full screen. **HP Bar on the left**, **Mana Bar on the right** (equal 50/50 split with a small center gap), standard left-to-right fill with crisp centered numeric labels (`HP 100/100`, `MP 60/60`). Sized prominently for combat readability (**`26 px` baseline**, scaling smoothly with desktop `--u` up to ~`35 px` at 1080p and ~`44 px` at 1440p; compact **`19 px`** tall on mobile landscape so they don't crowd the vertical playfield).
    - **4 customizable Skill Slots (`S1–S4`)** displaying icon, cooldown radial/fill overlay, Mana cost badge (dimmed if insufficient Mana), and keyboard hotkey label (`1–4`, shown on desktop only).
    - **2 compact Potion Buttons** flanking the skill bar: **HP Potion** (left, `Q` on desktop) and **Mana Potion** (right, `E` on desktop) showing remaining inventory count.
    - On mobile, the bottom stack stays compact and centered with guaranteed horizontal clearance from the left and right virtual analog stick zones.
  - **Desktop Responsive Scaling (`--u`):** Desktop viewports (`@media (min-width: 901px) and (min-height: 501px)`) scale all HUD, action bar, vital bar, title screen, dialog, and toast dimensions via a shared CSS unit `--u: clamp(1px, min(calc(0.055vw + 0.33px), calc(0.095dvh + 0.33px)), 2.15px)` (`1×` at 720p, `~1.36×` at 1080p 16:9, `~1.70×` at both 1440p 16:9 and `3440×1440` 21:9 ultrawide so ultrawide never stretches UI, clamped at `2.15×` on 4K). Compact and mobile landscape viewports remain fixed at `--u: 1px` with mobile media rules untouched.
  - **Touch Hit Targets:** Every interactive button on mobile meets at least **`44×44 px`** (`48×48 px` preferred for primary skill slots).

---

## 3. Input & Control Modes

The **Input Manager** automatically switches between **Desktop** and **Mobile Touch** display hints based on the latest pointer event (virtual sticks remain hidden until touch input is detected).

### 3.1 Master Control Matrix

| Action | Desktop (Keyboard + Mouse) | Mobile (Landscape Touch) | Optional Gamepad |
| :--- | :--- | :--- | :--- |
| **Move** | `W A S D` (or Arrow keys) | Left Virtual Analog Stick (left screen zone) | Left Stick |
| **Aim** | Mouse cursor (world space) | Right Virtual Analog Stick (right screen zone) | Right Stick |
| **Primary Fire (Night)** | Hold Left Mouse Button | Push Right Stick past outer fire threshold (`> 0.65`) | Right Trigger (`RT`) |
| **Use Skill (`1–4`)** | Keys `1`, `2`, `3`, `4` (or click slot) | Tap Skill Slot `S1–S4` | `LB`, `RB`, `X`, `Y` |
| **Use HP / Mana Potion** | `Q` (HP) / `E` (Mana) or click button | Tap HP / MP Potion button | D-Pad Left / Right |
| **Daytime Square Action** | Hover square + Left-click square | Tap square directly on the map | Focus cursor / `A` |
| **Cancel / Pause / Close Dialog** | `Esc` or Right-click (targeting) | Tap **Cancel** / **Pause (`=`)** / Close (`×`) | `Start` / `B` |

### 3.2 Dual Virtual Analog Sticks (Mobile Night Combat)
- **Floating Origin:** Touching anywhere inside the lower-left zone spawns the **Move Stick** centered on the thumb touchdown point (clamped within safe bounds); lifting releases it cleanly.
- **Right Aim & Fire Stick:** Touching the lower-right zone spawns the **Aim Stick**.
  - Inner deadzone (`0.0 – 0.15`): no rotation change.
  - Mid ring (`0.15 – 0.65`): aims weapon without firing (optional precision positioning).
  - Outer ring (`> 0.65`): aims **and** fires continuously.
- **Multi-Touch Isolation:** Each stick locks to its own `pointerId`; tapping a skill or potion button uses a separate pointer and never drops active stick movement.
- **Daytime Simplification:** During Day, the Right Aim/Fire stick is disabled so tapping anywhere on the map cleanly selects squares without accidental firing. The Left Move stick remains available for walking around the graveyard (or players can tap squares directly).

---

## 4. Unified Daytime Square Interaction & Action Picker

The entire graveyard map is partitioned into discrete **square tiles (64×64 px)**. During the **Day Phase**, interacting with a plot, occupied grave, alley, station, or locked gate requires the Gravekeeper to be within **`2.5` tiles** (measured from the Gravekeeper's position to the closest edge/square of the target tile or multi-square station footprint):
- **Out-of-Range Click/Tap (`> 2.5` tiles):** Displays a non-blocking **`"Move closer to interact"`** toast instead of opening a dialog.
- **In-Range Empty Grave Plot (`<= 2.5` tiles):** Opens the **Funeral Dialog directly (1-step)** rather than an intermediate 1-button picker.
- **Other In-Range Interactive Squares (`<= 2.5` tiles):** Opens the contextual **Tile Action Picker Dialog** (or the dedicated station dialog for multi-square Chapel Courtyard stations).

### 4.1 Visual Selection Feedback (Day Phase)
- **Desktop:** Hovering over tiles renders a crisp pixel selection border (highlighting the full multi-square footprint when hovering a **Chapel Courtyard Station**, or a single `64×64` square for plots, alleys, and gates) that visually differentiates in-range vs. out-of-range targets:
  - **Soft Gold/White outline (In Range, `<= 2.5` tiles):** Interactive square or multi-square station within reach (empty plot, occupied grave, station, valid alley placement tile, locked gate).
  - **Dimmed / Muted outline (Out of Range, `> 2.5` tiles):** Interactive target beyond `2.5` tiles; clicking it displays the non-blocking `"Move closer to interact"` toast.
  - **No highlight:** Non-interactive obstacle (walls, fences, Chapel structure body).
- **Mobile:** Tapping an in-range square briefly highlights that square (or full station footprint) and opens the direct **Funeral Dialog** (for empty plots), dedicated station dialog, or contextual **Tile Action Picker Dialog** (showing the selected tile's or station's name/type so the player always knows exactly what they tapped). Tapping an out-of-range interactive target shows the `"Move closer to interact"` toast.

### 4.2 Contextual Tile Action Matrix

| Square Type | Available Actions (Within `2.5` Tiles) |
| :--- | :--- |
| **Empty Grave Plot** *(Unlocked Zone)* | **1-Step Direct Funeral Dialog** — opens the Funeral Dialog immediately (no intermediate 1-button picker): select Plot Tier (`1–3`: Standard `0 Gold`, Stone `25 Gold`, Reinforced Crypt `60 Gold` — upgraded tiers must be paid **upfront** with `gold >= tier.goldCost` before burial rewards are credited), toggle **Consecrate with Relic** (if player has `≥ 1` Relic), and preview clock advance (`08:00 → 12:00`) plus Gold/Faith payout. Disabled if insufficient daylight remains (`clockHours + duration > 22`). |
| **Occupied Grave (Unconsecrated)** | Shows grave status (Plot Tier, spawned archetype). Actions: **Consecrate with Faith** (shows cost), **Consecrate with Relic** (if `≥ 1` Relic). |
| **Occupied Grave (Consecrated)** | Shows status (*"Consecrated — Peaceful"*). No combat threat. |
| **Walkable Alley / Path Square** *(Empty)* | **Place Iron Spikes** (shows count in inventory; disabled with *"Buy at Blacksmith"* hint if `0`), **Place Lantern Post** (shows count in inventory). |
| **Walkable Alley / Path Square** *(Has Defense)* | Inspect defense (*Iron Spikes* / *Lantern Post*) and remaining durability (defenses are **not pickable/relocatable** once placed; square frees automatically when durability expires). |
| **Chapel Courtyard Station** *(Multi-Square `2×2` or `3×2`)* | Clicking/tapping **any square** of the station within `2.5` tiles of its footprint opens its dedicated dialog (**Blacksmith**, **Weapons Master**, **Chapel Altar**, **Sacrificial Altar**, or **Chapel Bell**). |
| **Locked Zone Gate / Plot** | Shows requirement tooltip (*"Fill all plots in Zone N to unlock"*). |

- **Dusk Signposting (`clockHours + duration > 22`):** Once remaining daylight is less than the current funeral duration, no further funerals can be started that day, a subtle **Dusk toast** notifies the player (*"Dusk reached — ring the Chapel Bell or press Begin Night when ready"*), and the HUD **Begin Night** button visually highlights/pulses.

> **Design Note:** Using direct 1-step burial on empty plots alongside the contextual square Action Picker for consecration and free defense placement eliminates separate "build modes", keeps controls identical across desktop and mobile, and ensures traps/lanterns snap cleanly inside alley chokepoints.

---

## 5. Pause-to-Aim Skill Targeting Flow

Skills are categorized as either **Instant** (e.g., *Shovel Sweep*, *Sanctuary Ward*) or **Aimed / AoE** (e.g., *Consecrated Bolt*, *Lantern Flare*, *Hallowed Chains*).

```mermaid
stateDiagram-v2
    [*] --> CombatActive
    CombatActive --> TargetingPaused: Player triggers Aimed Skill\n(ready & enough Mana)
    TargetingPaused --> CombatActive: Cancel (no Mana/CD spent)
    TargetingPaused --> SkillResolved: Confirm Cast
    SkillResolved --> CombatActive: Spend Mana, start CD,\nspawn effect & resume simulation
```

### 5.1 Targeting Preview
- Entering `TargetingPaused` freezes enemy movement, projectiles, timers, and animations, dims non-target areas slightly, and renders a clear pixel-styled AoE circle or directional beam preview on the canvas (clamped to the skill's max range).

### 5.2 Platform Confirmation Rules
- **Desktop:**
  - Move mouse cursor to position the AoE circle or aim line.
  - **Left-click** anywhere on the valid target area → **Cast immediately** and resume.
  - **Right-click** or **`Esc`** (or pressing the same skill key again) → **Cancel** cleanly without spending Mana or triggering cooldown.
- **Mobile (Deliberate Confirm — Option B):**
  - Tap or drag anywhere on the arena to position/reposition the targeting preview (drag lets the thumb inspect exact placement without obscuring the final tile).
  - Two large thumb-friendly buttons appear at the bottom-right: **Cast** (green/gold) and **Cancel** (muted red/gray).
  - Tapping **Cast** executes the skill and resumes combat; tapping **Cancel** aborts with zero cost.

---

## 6. Action Dialogs & Screen Flows

All dialogs are rendered as lightweight **Preact** overlays centered on screen (or anchored cleanly so they never overflow short mobile landscape screens, using internal scroll containers when needed). Opening any dialog suspends world movement/input.

1. **Title / Start Screen:**
   - **New Run**
   - **Continue Run** *(shown only when a valid saved run exists in `localStorage`)*
   - **Best Record:** Displays personal High Score (`Nights Survived`).
   - **Settings** (Master/SFX/Music volume, Screen Shake toggle).
2. **Tile Action Picker & 1-Step Direct Funeral Dialog:**
   - Clicking/tapping an in-range (`<= 2.5` tiles) **Empty Grave Plot** opens the **Funeral Dialog directly (1-step)**; other interactive squares open the compact contextual Tile Action Picker (see Section 4.2).
   - Funeral Dialog clearly previews: **Time Cost** (e.g., `08:00 → 12:00`), **Plot Tier (`1–3`) Upfront Gold Cost (`0 / 25 / 60 Gold`, requiring `gold >= tier.goldCost` upfront before burial rewards are credited) & Zombie Weakening Bonus**, **Optional Relic Consecration toggle**, and **Gold / Faith Earned**.
3. **Blacksmith Dialog (Gold):**
   - Tabs/sections: **Firearms** (buy, upgrade, equip Revolver / Blunderbuss / Crossbow + equip any rare zombie-dropped weapon/tool variants), **Funeral Tools** (upgrade funeral speed), **Supplies & Defenses** (HP Potions, Mana Potions, Iron Spikes, Lantern Posts).
4. **Weapons Master Dialog (Gold):**
   - View, unlock, and upgrade **Martial Skills** (melee & ranged) + quick **Equip to Slot 1–4** picker.
5. **Chapel Altar Dialog (Faith):**
   - View, unlock, and upgrade **Spirit Skills** (holy attacks, buffs, crowd control) + quick **Equip to Slot 1–4** picker.
   - Upgrade **Max Mana**.
   - One-time unlock button for the **Sacrificial Altar** (once unlocked, activates the Sacrificial Altar square in the Chapel Courtyard).
6. **Sacrificial Altar Dialog (Relics → Faith):**
   - Displays current Relic count and conversion rate; buttons to **Sacrifice 1** or **Sacrifice All** for immediate Faith gain.
7. **Skill Loadout Assignment:**
   - Accessible directly inside both the **Weapons Master** and **Chapel Altar** dialogs (and via a quick **Loadout** button during Day) so players can freely assign any learned Martial or Spirit skill into **Slots 1–4**.
8. **Pause & Save Menu (`=` / `Esc`):**
   - **Resume**
   - **Save Game** *(Save on Demand — writes current run state immediately to `localStorage` with brief "Saved" toast confirmation; disabled during mid-skill targeting)*
   - **Settings** (Audio volumes, Screen Shake toggle)
   - **Abandon Run / Main Menu** (with confirmation prompt).
9. **Game Over Summary:**
   - Displays **Nights Survived** (and "New Best!" badge if high score beaten), Total Funerals Performed, Graves Consecrated, Zombies Slain, Zones Unlocked.
   - Clears the active mid-run save while preserving High Score and Settings.
   - **Play Again** and **Main Menu** buttons.

---

## 7. Persistence & Save-on-Demand UX

- **Auto-Save at Dawn:** Every time Dawn resolves (after loot magnetization and HP/Mana refill), `SaveManager` automatically persists the complete run state (day/night counter, resources, inventory, graveyard tile/plot/defense states, unlocked zones, learned skills & 4-slot loadout, equipped rare gear) to `localStorage`.
- **Save on Demand:** Players can manually trigger **Save Game** from the Pause Menu at any time. During **Day**, it writes exact daytime progress; during **Night**, it writes the **Start-of-Night checkpoint** (reloading replays the active night cleanly from `22:00` with pre-night HP/Mana/loadout, per [DATA_AND_BALANCE_SPEC.md](file:///c:/Users/MichalPompa/Desktop/GraveKeeper/DATA_AND_BALANCE_SPEC.md)).
- **High Score & Settings:** Stored under separate `localStorage` keys so abandoning a run or dying never erases settings or high scores.

---

## 8. Preact ↔ Phaser Bridge Contract (Conceptual)

To keep UI responsive without coupling Preact renders to the 60 FPS Phaser loop:
- **Phaser → Preact (Read-Only Snapshots):**
  - `hudSnapshot`: HP/MaxHP, Mana/MaxMana, Gold, Faith, Relics, Potions (`hp`, `mp`), Phase (`day` | `night` | `targeting`), Clock (`08:00–22:00`), Day/Night number, Zombies Remaining, `canStartNight` flag, 4-slot skill states (id, icon, cooldown progress, Mana cost, ready flag).
  - `activeDialog`: `null` or typed payload (`tilePicker`, `blacksmith`, `weaponsMaster`, `chapelAltar`, `sacrificialAltar`, `pause`, `gameOver`, `rotateWarning`).
  - `toastEvents`: Short non-blocking notifications (e.g., *"Move closer to interact"*, *"Dusk reached — ring the Chapel Bell or press Begin Night when ready"*, *"Zone 2 Unlocked!"*, *"Rare Drop: Blessed Spade!"*, *"Game Saved"*).
- **Preact → Phaser (Command Intents):**
  - `USE_SKILL(slotIndex)`, `CONFIRM_SKILL_TARGET`, `CANCEL_SKILL_TARGET`
  - `USE_POTION(type)`
  - `PERFORM_FUNERAL(tileId, plotTier, useRelic)`
  - `CONSECRATE_GRAVE(tileId, method)`
  - `PLACE_DEFENSE(tileId, defenseType)`
  - `BUY_ITEM(...)`, `LEARN_SKILL(...)`, `EQUIP_SKILL(slotIndex, skillId)`, `SACRIFICE_RELICS(count)`
  - `BEGIN_NIGHT`, `SET_PAUSED(bool)`, `SAVE_RUN_NOW`, `START_NEW_RUN`, `CONTINUE_RUN`.

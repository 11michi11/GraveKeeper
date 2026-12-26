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
- **Atmosphere & Day/Dusk/Night Mood (3 Animated Lighting Moods):**
  - **Day (`08:00–19:59`):** Crisp overcast daylight with muted slate-blues, desaturated mossy greens, and weathered stone.
  - **Dusk (`>= 20:00` during Day):** Smooth crossfade into warm amber-violet gothic twilight as lanterns, Chapel windows, braziers, and consecrated grave candles smoothly ignite and glow.
  - **Night:** Moody moonlit blue-black darkness (unlit alleys remain faintly readable for twin-stick combat) with soft warm glowing light pools around the Gravekeeper's belt lantern, Chapel windows, Courtyard lanterns, player-placed **Lantern Posts**, consecrated grave candles, glowing braziers, muzzle flashes, and holy magic effects.
- **UI Aesthetic:** Minimal dark gothic parchment/iron framing (high-contrast cream/gold/pale-blue typography, crisp borders, icon-driven resource pills) implemented with **Preact + CSS**.

---

## 2. Viewport, Mobile Orientation & HUD Layout

### 2.1 Landscape Enforcement (Mobile)
- Mobile play **enforces Landscape orientation**.
- If a touch/mobile viewport is detected in Portrait (`height > width`), the UI overlay renders a full-screen **"Rotate Device to Landscape"** modal:
  - During Night combat, entering Portrait immediately **pauses** the simulation until the device returns to Landscape.
  - Safe-area insets (`env(safe-area-inset-left/right/top/bottom)`) and dynamic viewport sizing (`100dvh`) are applied to all edge-anchored HUD panels and the canvas container so notches, camera cutouts, and OS gesture bars never obscure controls—including in mobile landscape fullscreen mode.

### 2.2 Screen Zones (Desktop & Mobile Landscape)

```text
+-------------------------------------------------------------------------+
| [Day 3 | 12:00]  [Gold] [Faith] [Relics] [Nights: 2] [Begin Night] [FS] [Keeper] [☰]|
|                                                                         |
|                                                                         |
|            ( Full-Viewport Phaser 3 Tile-Grid Graveyard )               |
|                                                                         |
|                    [HP ██████████] [MP ██████████]                      |
|   [Left Stick]                                         [Right Stick]    |
|   (Mobile Only)   [HP] [S1] [S2] [S3] [S4] [MP]        (Mobile Only)    |
+-------------------------------------------------------------------------+
```

The picture shows desktop at Night. On touch the bottom edge is split (left: Night, right: while aiming):

```text
| [HP Pot]                                                   [Cancel][Cast] |
| [S1][S2]          [HP ████████] [MP ████████]                  [S3][S4] |
```

- **Canvas Layer (`z-index: 0`):** Occupies `100vw × 100dvh` with `touch-action: none` and `user-select: none`.
- **UI Overlay Root (`z-index: 10`):** `pointer-events: none` by default; only interactive HUD elements and open dialogs enable `pointer-events: auto`.
- **HUD Elements:**
  - **Top-Left:** Small, unobtrusive **FPS readout** (throttled ~4 Hz from `game.loop.actualFps` for performance visibility across desktop and mobile), followed by the Phase & Clock badge (`Day N — 08:00` or `Night N — X Remaining`) and current area/Zone badge.
  - **Top-Center / Top-Right:** Resource counters (**Gold**, **Faith**, **Relics**), **Nights Survived** score, daytime **"Begin Night"** button (enabled once ≥ 1 funeral is complete; visually highlights/pulses once Dusk is reached and no further funerals fit before `22:00`; hidden at night), **Fullscreen toggle icon button**, and **Pause / Save (`☰`)** button.
    - **Keeper Button (left of Pause `☰`, key `I`):** Opens the Keeper Screen (Equipment & Skills, see §6.7); a gold dot marks new gear or skills. On narrow phones the top-right buttons wrap into a second row, keeping **Keeper** and **☰** in the corner.
    - **Fullscreen Toggle Button (immediately next to Pause `☰`):** Uses the standard Fullscreen API (`requestFullscreen()` / `exitFullscreen()`) with a best-effort landscape orientation lock on mobile, updates its icon and active state on `fullscreenchange`, and is hidden automatically when unsupported (e.g., iPhone Safari browser tabs). Safe-area insets (`env(safe-area-inset-*)`) and dynamic viewport height (`100dvh`) keep the HUD and playfield properly framed in landscape fullscreen on mobile devices.
  - **Bottom-Center Vitals & Action Bar Stack:**
    - **HP & Mana Bar Row (directly above the action bar):** Centered horizontally and **matched to the exact total width of the bottom bar** — never stretched across the full screen. **HP Bar on the left**, **Mana Bar on the right** (equal 50/50 split with a small center gap), standard left-to-right fill with crisp centered numeric labels (`HP 100/100`, `MP 60/60`). Sized prominently for combat readability (**`26 px` baseline**, scaling smoothly with desktop `--u` up to ~`35 px` at 1080p and ~`44 px` at 1440p; compact **`19 px`** tall on mobile landscape so they don't crowd the vertical playfield). Remains visible during both Day and Night.
    - **Daytime Building Bar (Day Phase):** Hides the combat **Potion buttons** and **4 Combat Skill Slots**, transforming the bottom bar into selectable defense slots (**Iron Spikes**, **Lantern Post** with inventory counts). Selecting a structure enters reach-gated Build Mode (`<= 2.5` tiles) on empty `ALLEY` squares with a translucent ghost preview; placing **one** structure immediately **exits Build Mode** (ergonomic on mobile so the player can immediately pick their next action). Clicking empty `ALLEY` tiles outside Build Mode does not open a dialog.
    - **Combat Skill Bar (Night Phase):** Switches back to the full combat bar (`[HP Pot] [S1–S4] [MP Pot]`):
      - **4 customizable Skill Slots (`S1–S4`)** displaying icon, cooldown radial/fill overlay, Mana cost badge (dimmed if insufficient Mana), and keyboard hotkey label (`1–4`, shown on desktop only).
      - **2 compact Potion Buttons** flanking the skill bar: **HP Potion** (left, `Q` on desktop) and **Mana Potion** (right, `E` on desktop) showing remaining inventory count.
  - **Bottom Edge on Touch (phones and tablets):** The bars and buttons above are arranged differently; what they do is the same.
    - **Bottom centre:** only the HP and Mana bars, at the very bottom.
    - **Day corners:** **Iron Spikes** bottom left, **Lantern Post** bottom right. While placing, **Cancel** stands above the Lantern Post; tapping the selected structure again also cancels. The hint `Tap a nearby alley square` appears at the top centre, below the messages.
    - **Night corners:** `S1 S2` bottom left, `S3 S4` bottom right, in one row per side. **HP Potion** above `S1` and **Mana Potion** above `S4`, at the outer edges.
    - **While aiming:** the skills stay where they are, so another skill can be chosen. **Cancel** and **Cast** (outer edge) replace the Mana Potion above `S3 S4`, so a double tap on a skill never casts.
    - **Empty skill slots are hidden.** The other slots keep their places, and the free space belongs to the thumb stick.
    - **Sticks and buttons:** A button reacts only to a new touch; a thumb that slides over it from a stick does nothing. A touch in the small gap between two buttons of a corner does nothing and starts no stick.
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
| **Primary Fire (Night)** | Hold Left Mouse Button (fires continuously toward cursor; no auto-aim) | Drag Right Stick past outer fire threshold (`> 0.65`, auto-fires continuously in stick direction; no auto-aim) | Right Trigger (`RT`) |
| **Use Skill (`1–4`)** | Keys `1`, `2`, `3`, `4` (or click slot) | Tap Skill Slot `S1–S4` | `LB`, `RB`, `X`, `Y` |
| **Use HP / Mana Potion** | `Q` (HP) / `E` (Mana) or click button | Tap HP / MP Potion button | D-Pad Left / Right |
| **Daytime Square Action** | Hover square + Left-click square | Tap square directly on the map | Focus cursor / `A` |
| **Cancel / Pause / Close Dialog** | `Esc` or Right-click (targeting) | Tap **Cancel** (targeting) / **Pause (`=`)** / red **X** (dialogs) | `Start` / `B` |

### 3.1b Camera Zoom
- **Desktop:** The mouse wheel zooms, centred on the Keeper: up is closer, down is farther. The zoom level is remembered on this device. It works by Day and Night and while aiming, but not on the title screen, in a dialog, or while paused; there the wheel only scrolls lists. `Ctrl` + wheel stays the zoom of the browser.
- **Mobile:** No zoom control. Every phone shows about the same number of squares (numbers: `DATA_AND_BALANCE_SPEC.md`, Viewport-to-Zone Scale).

### 3.2 Dual Virtual Analog Sticks (Mobile Night Combat)
- **Floating Origin:** Touching anywhere inside the lower-left zone spawns the **Move Stick** centered on the thumb touchdown point (clamped within safe bounds); lifting releases it cleanly.
- **Right Aim & Fire Stick:** Touching the lower-right zone spawns the **Aim Stick**.
  - Inner deadzone (`0.0 – 0.15`): no rotation change.
  - Mid ring (`0.15 – 0.65`): aims weapon without firing (optional precision positioning).
  - The aim line and all shots start at the Keeper's chest, where the weapon is held, on every input device, and bullets follow the aim line exactly.
  - Outer ring (`> 0.65`): aims **and** auto-fires continuously in the stick's aim direction (**no auto-aim**).
- **Multi-Touch Isolation:** Each stick locks to its own `pointerId`; tapping a skill or potion button uses a separate pointer and never drops active stick movement. These buttons react to the touch itself (`pointerdown`), because phones send no click for an extra finger.
- **Shooting by Day:** The gun works at all times, Day and Night. By Day a press can also select a square, so a short press and a held press differ:
  - **Desktop:** a short left-click (under `0.18 s`) selects the square, as before. Holding the button longer fires until it is released, and that press selects nothing. At Night the gun fires at once.
  - **Mobile:** the Right Aim/Fire stick works like at Night. A tap that does not move the stick selects the square, like a tap with the left stick.
  - In Build Mode the gun stays silent, so a press only places the structure.
  - Skills and potions stay Night-only.
- **Combat Readability Overlays (Night):**
  - **Always-visible crisp pixel HP bars** rendered above all living zombies.
  - **Floating damage numbers** rising smoothly upward and fading out over **`1.0 s`**.
  - **Off-Screen Last-Zombie Directional Indicator:** When all scheduled spawn bursts have erupted and only **1 living zombie** remains outside the visible camera view, a crisp screen-edge directional arrow/pip points toward that zombie.
  - **Keeper Hit Feedback:** Brief hit flash, subtle screen shake, and **`0.6 s` post-hit invulnerability frames**.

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
| **Empty Grave Plot** *(Unlocked Zone)* | **1-Step Direct `Perform Funeral` Dialog** — shows **only currently unlocked Plot Tiers (`1–5`, 1 unlocked per Zone)** with a single subtle note (*"Unlock more zones to see better options."*) when `unlockedZone < 5`. Displays clean tier prices (`0 Gold`, `25 Gold`, `55 Gold`, `95 Gold`, `150 Gold`) without redundant `"Need X gold upfront"` text, **hides raw weakening percentages**, and shows only qualitative strength wording (`Standard` / `Slightly` / `Considerably` / `Significantly` / `Massively`). Includes a **3-way consecration choice (None / Faith / Relic)** paid upfront (Global Upfront Resource Rule: player must already possess all required Gold, Faith, and/or Relics before performing any action), plus clock advance (`08:00 → 12:00`) and Gold/Faith payout preview. Clicking/tapping a grave performs the funeral at once, with no confirm button. Disabled if insufficient daylight remains (`clockHours + duration > 22`). |
| **Occupied Grave (Unconsecrated)** | Shows grave status (Plot Tier, spawned archetype). Actions: **Consecrate with Faith** (shows cost, upfront), **Consecrate with Relic** (if `≥ 1` Relic, upfront). |
| **Occupied Grave (Consecrated)** | Shows status (*"Consecrated — Peaceful"*). No combat threat. |
| **Walkable Alley / Path Square** *(Empty)* | **Outside Build Mode:** Clicking/tapping does **not** open a dialog. **Inside Daytime Building Bar Build Mode:** Shows a translucent ghost preview within reach (`<= 2.5` tiles); clicking/tapping places **one** structure and immediately **exits Build Mode**. |
| **Walkable Alley / Path Square** *(Has Defense)* | Inspect defense (*Iron Spikes* / *Lantern Post*) and remaining durability (defenses are **not pickable/relocatable** once placed; square frees automatically when durability expires). |
| **Chapel Courtyard Station** *(Multi-Square `2×2` or `3×2`)* | Clicking/tapping **any square** of the station within `2.5` tiles of its footprint opens its dedicated dialog (**Blacksmith**, **Weapons Master**, **Chapel Altar**, **Sacrificial Altar**, or **Chapel Bell**). |
| **Locked Zone Gate / Plot** | Shows requirement tooltip (*"Fill all plots in Zone N to unlock"*). |

- **Dusk Signposting (`>= 20:00` or `clockHours + duration > 22`):** Night **never starts automatically**; once the clock reaches **`20:00` or later** (Dusk), nightfall is enabled and triggered manually via the **Chapel Bell** (or HUD **Begin Night**). Once remaining daylight is less than the current funeral duration, no further funerals can be started that day, a subtle **Dusk toast** notifies the player (*"Dusk reached — ring the Chapel Bell or press Begin Night when ready"*), and the HUD **Begin Night** button visually highlights/pulses.
- **No Debug Coordinate Footers:** Never display raw tile coordinates or internal tile type labels (such as `"Square (55, 52) · STATION"`) in any player-facing dialog.

> **Design Note:** Using direct 1-step burial on empty plots alongside the **Daytime Building Bar** (with single-placement auto-exit for mobile ergonomics) keeps controls fast, clean, and identical across desktop and mobile while ensuring traps and lanterns snap accurately inside alley chokepoints.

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
- **Zoom while aiming:** The mouse wheel works here too. The target and its preview follow the new view.
- Entering `TargetingPaused` freezes enemy movement, projectiles, timers, and animations, dims non-target areas slightly, and renders a clear pixel-styled AoE circle or directional beam preview on the canvas (clamped to the skill's max range: aiming too far keeps the target at the maximum, and confirming casts there).
- **Freeze:** Everything on the field stops: zombies, the Keeper, bullets, cooldowns, floating numbers, sprite animations, tweens, mist and lantern flicker. This is true for every pause and dialog, not only for targeting. Messages keep running.
- **Preview shape:** Always the exact hit area. *Gravebreaker Shot* ends at the first wall. *Lead Tempest* darkens the parts of the circle that are behind walls. A circle has the stone rune ring of Order 14 as its border, scaled so that its outer edge is exactly the radius. Lines are drawn by code, because their length changes: thin, with small worn tick marks, never a thick blocky border.
- **Start position:** Desktop at the mouse cursor; mobile `240 px` from the Keeper in the direction last aimed or faced.
- **Other controls while targeting:** Pressing another ready aimed skill switches to it. Instant skills, potions, movement and the gun do nothing. The menu and Keeper buttons cancel the targeting first, then open. Turning the phone to portrait keeps it. The targeted slot is highlighted, and instant skills and potions are dimmed.

### 5.2 Platform Confirmation Rules
- **Desktop:**
  - Move mouse cursor to position the AoE circle or aim line.
  - **Left-click** anywhere on the valid target area → **Cast immediately** and resume. The casting click never fires the gun as well, and the click on a skill slot never casts by itself. A one-line hint above the vital bars names both mouse buttons.
  - **Right-click** or **`Esc`** (or pressing the same skill key again) → **Cancel** cleanly without spending Mana or triggering cooldown.
- **Mobile (Deliberate Confirm — Option B):**
  - **Tap** anywhere on the arena to put the target there. **Drag** from anywhere to move the target by the same distance as the thumb, like a touchpad, so the thumb never covers it. The target stays on the visible screen. The thumb sticks are off while targeting, and a finger already on a stick does not move the target.
  - Two large thumb-friendly buttons appear at the bottom-right, above the skills: **Cast** (green/gold) and **Cancel** (muted red/gray).
  - Tapping **Cast** executes the skill and resumes combat; tapping **Cancel** aborts with zero cost.

---

## 6. Action Dialogs & Screen Flows

All dialogs are rendered as lightweight **Preact** overlays centered on screen . Opening any dialog suspends world movement/input.

**Dialog Design Rules (desktop and mobile, all current and future dialogs):**
- **Red X, No Cancel/Close Buttons:** Every dialog that can be dismissed has a red **X** button in the top right corner (at least `44×44 px`, always visible). Dialogs never have a separate Cancel or Close button. `Esc` does the same as the X. Exception: Game Over has no X, because the player must pick an option.
- **One Tap Confirms:** *(Only exception: a gun or spade **dragged** to the shop must be confirmed, because a drop happens easily by mistake: the item dialog opens with `Sell for 140 Gold?`. The **Sell** button in the item dialog sells everything at once.)* Picking the main option performs the action at once, without a separate confirm button. Settings that affect it (such as consecration) come first, and each option shows its full cost.
- **No Scrolling on Phones:** *(Only exception: the inventory grid scrolls inside its own box once it is longer than the box.)* Every dialog fits a landscape phone screen (down to `568×320`) without scrolling. Dialogs stay compact and never stretch across a phone screen (at most `440 px` wide; the Blacksmith and the Equipment tab may use the full safe width, up to about `900 px` on large screens); options stand in a small grid instead of a list (graves: 1–3 in one row, 4 as 2+2, 5 as 3+2). The dark backdrop covers the whole screen, including beside a camera cutout. Content that cannot fit (such as large station shops) is split into tabs.
- **No Accidental Picks:** The tap or double tap that opens a dialog never presses anything inside it.
- **Shops:** Stations show their goods as a row of small tiles. Tapping a tile shows its description and stats; the button below, with the price on it, buys or upgrades in one tap and the shop stays open. Shops never equip anything; that is done on the Keeper Screen. A button that cannot be used says why (`Opens in Zone 3`, `Max level`) or shows its price in red. The player's money is shown under the title.
- **Beside a Camera Cutout (phones):** The HUD keeps clear of the cutout once, never twice: its left group starts right beside it. Dialogs keep the same distance on both sides, so they stay centred and clear of rounded screen corners.
- **Where Messages Appear:** On phones, in the free space at the top between the left group and the buttons; if that is too narrow, right below them. On desktop, centred under the top row. A message never covers the HUD.
- **Messages, One at a Time:** Only one message is on the screen at any time, for `1.5 s`. Others wait in a queue and follow one by one, in order. A message that is showing or waiting is not added again. Waiting Relic messages become one (`+3 Relics`). Every message has at most 45 characters. There is no message where the screen already shows the result (placed defense, consecrated grave).
- **Skill and Money Icons:** Skill slots at night show the skill's icon without its name (tooltip and screen reader label carry the name); an unused slot says `Empty`. The Weapons Master, the Chapel Altar and the Keeper Screen show icon and name. The resource bar shows icons for Gold, Faith and Relics instead of words. Prices keep the word.
- **Item Icons:** Guns, spades, potions, spikes, and lanterns show their icon in every slot, in the Building Bar, and on the potion buttons. Every item box shows a **short name** at the top (`Gilded Shovel`, at most 2 lines), the icon below it, and level, count or price at the bottom. The item dialog, the tooltip (mouse), and the label for screen readers use the full name. Rare items have a violet slot background. **Skills show their names until their icons are approved** (see `ART_DIRECTION_SPEC.md`).
- All dialogs use the shared `DialogFrame` component (`src/ui/components/DialogFrame.tsx`).

1. **Title / Start Screen:**
   - **New Run**
   - **Continue Run** *(shown only when a valid saved run exists in `localStorage`)*
   - **Best Record:** Displays personal High Score (`Nights Survived`).
   - **Settings** (Master/SFX/Music volume, Screen Shake toggle).
2. **Tile Action Picker & 1-Step Direct `Perform Funeral` Dialog:**
   - Clicking/tapping an in-range (`<= 2.5` tiles) **Empty Grave Plot** opens the **`Perform Funeral` Dialog directly (1-step)**; other interactive squares (occupied graves, placed defenses, locked gates) open a compact contextual dialog with **zero debug coordinate footers** or internal tile type labels (never e.g. `"Square (55, 52) · STATION"`).
   - `Perform Funeral` shows **only currently unlocked Plot Tiers (`1–5`)**, with a single subtle note (*"Unlock more zones to see better options."*) when `unlockedZone < 5`. It clearly previews: **Time Cost** (e.g., `08:00 → 12:00`), clean **Plot Tier price** (`0 Gold`, `25 Gold`, `55 Gold`, `95 Gold`, `150 Gold` — no redundant `"Need X gold upfront"` text), **qualitative weakening wording** (`Standard` / `Slightly` / `Considerably` / `Significantly` / `Massively` — raw percentages hidden), **3-way Consecration choice (None / Faith / Relic, paid upfront)**, and **Gold / Faith Earned**. The consecration choice comes first; **clicking/tapping a grave then performs the funeral immediately** (each grave shows its total cost, e.g. `0 Gold + 35 Faith`). Global Upfront Resource Rule applies across all actions.
3. **Blacksmith Dialog (Gold):**
   - **Layout:** classic RPG screen. **Right:** the player's inventory grid, always visible. **Left:** the tabs **Shop** and **Upgrade**. Gold is shown under the title.
   - **Inventory grid:** order as in `DATA_AND_BALANCE_SPEC.md` 4.4; items in use come first and have a **blue border**. Each slot shows the item's icon, its level, and a count for stacks. Slots are at least `44×44 px` on touch.
   - **Item dialog:** tapping an item in any grid opens a small dialog on top with description, stats, price, and one button. It closes with its red X, `Esc` (closes only this dialog), or a tap beside it. For supplies it stays open, so several can be bought or sold in a row. A blocked button says why.
   - **Shop tab:** grid of guns, potions, spikes, and lanterns; no spades. Items of locked Zones are greyed out (`Opens in Zone 3`). Shop item → **Buy**. Inventory item → **Sell**; starting items and items in use cannot be sold.
   - **Upgrade tab:** one slot, empty at first. Inventory item → **Upgrade**, which puts it in the slot; if the slot is taken, the two items swap. An item in the slot leaves the grid but still belongs to the player; closing the screen or leaving the tab puts it back. The slot stands in the exact middle of the tab. Above it: description, level, and stats, with the values after the upgrade beside them in another colour (`Damage 14 → 16`). At the bottom one **Upgrade** button with the price, active only if the player can pay and the next level is open. After an upgrade the item stays in the slot and shows its next level. From a stack, one piece goes into the slot. Items in use can be upgraded. Potions and rare spades cannot and are greyed out here.
   - **Drag and drop (mouse only):** shop item → anywhere in the inventory buys one; inventory item → anywhere in the shop sells one (guns and spades ask first, see One Tap Confirms); inventory item → upgrade slot puts it there. A drop that is not possible snaps back and says why. Touch uses taps only.
   - Nothing is equipped here; that is done on the Keeper Screen.
4. **Weapons Master Dialog (Gold):**
   - View, unlock, and upgrade **Martial Skills** (melee & ranged).
5. **Chapel Altar Dialog (Faith):**
   - Tabs: **Spirit Skills** and **Sanctum** (Max Mana).
   - View, unlock, and upgrade **Spirit Skills** (holy attacks, buffs, crowd control).
   - Upgrade **Max Mana**.
6. **Sacrificial Altar Dialog (Relics → Faith):**
   - While closed: explains the altar and has one button **Open** (`40 Faith`). After opening, the same dialog changes to the conversion at once.
   - Displays current Relic count and conversion rate; buttons to **Sacrifice 1** or **Sacrifice All** for immediate Faith gain.
7. **Keeper Screen (Equipment & Skills):**
   - The only place where gear and skill slots are managed. Opened with the **Keeper** button beside the menu button or `I`; closed with the red X, `I`, or `Esc`.
   - **Day:** everything can be changed, anywhere on the map. **Night:** opening it pauses the fight and it is view-only.
   - **Equipment tab:** the Keeper's portrait between the **Gun** and **Spade** slots, Max HP, and Max Mana on the left; the same inventory grid as at the Blacksmith on the right. Tapping an item opens the item dialog with **Equip**. A rare spade is used instead of the own spade. View-only at Night. **Drag and drop (mouse only):** a gun or spade from the inventory → anywhere on the Keeper's side equips it; an equipped item → another gun or spade in the inventory swaps the two. A drop that is not possible snaps back and says why.
   - **Skills tab:** all 10 skills, learned ones highlighted, with the 4 slots at the bottom. No skill is selected when the tab opens; until then the slots only show what is in them. Tap a skill, then a slot. If the skill is already in another slot, the two slots swap. Tapping the slot that holds the selected skill empties it.
   - A new gun is never equipped automatically. A dot on the **Keeper** button marks a new gun, rare spade, or skill until the screen is opened. A newly learned skill still goes into the first free slot.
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
  - `activeDialog`: `null` or typed payload (`tilePicker`, `station` for all four shops, `player` for the Keeper Screen, `pause`, `gameOver`, `rotateWarning`).
  - `toastEvents`: Short non-blocking notifications (e.g., *"Move closer to interact"*, *"Dusk: ring the Chapel Bell when ready"*, *"Zone 2 unlocked: East Orchard!"*, *"Rare Drop: Blessed Spade!"*, *"Game Saved"*).
- **Preact → Phaser (Command Intents):**
  - `USE_SKILL(slotIndex)`, `CONFIRM_SKILL_TARGET`, `CANCEL_SKILL_TARGET`
  - `USE_POTION(type)`
  - `PERFORM_FUNERAL(tileId, plotTier, useRelic)`
  - `CONSECRATE_GRAVE(tileId, method)`
  - `PLACE_DEFENSE(tileId, defenseType)`
  - `SHOP_ACTION(action)` — every station purchase, upgrade, sale, and Relic sacrifice (`ShopAction` in `src/data/types.ts`)
  - `OPEN_PLAYER_SCREEN`, `GEAR_ACTION(action)` — equipping a gun, rare spade, or skill slot (`GearAction`)
  - `BEGIN_NIGHT`, `SET_PAUSED(bool)`, `SAVE_RUN_NOW`, `START_NEW_RUN`, `CONTINUE_RUN`.

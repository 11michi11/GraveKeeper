# Ideas to Explore (Post-MVP / Future Iterations)

Captured during Game Design brainstorming. These features are intentionally deferred from the initial MVP so we can validate the core Day/Night loop first, while keeping them in mind in architecture decisions.

---

## 1. Chapel Defense Objective (Tower-Defense Hybrid)
- **Concept:** Introduce a physical **Chapel** (or Sanctuary Gate) in the graveyard with its own HP pool. During the Night phase, some or all zombies prioritize attacking the Chapel alongside or instead of chasing the Gravekeeper.
- **Win/Loss Impact:** Run ends if either the Gravekeeper's HP reaches `0` **or** the Chapel is destroyed.
- **Design Synergy:** Gives high tactical value to static graveyard upgrades (barricades, choke-point fences, traps, turrets, sacred braziers) and makes **where** you bury graves during the day even more consequential (keeping dangerous graves farther from the Chapel or funneling them into kill zones).

## 2. Roguelite Meta-Progression
- **Concept:** Transition from a pure arcade single-run high-score loop into a roguelite structure where surviving nights (or spending leftover/meta currencies) unlocks persistent progression between runs.
- **Potential Meta Systems:**
  - Permanent unlocks for starting weapons (e.g., Revolver, Blunderbuss, Crossbow), skills, or Gravekeeper perks.
  - Persistent graveyard blueprints/structures unlocked across runs.
  - Run modifiers, relics, or higher difficulty tiers / ascension curses after reaching milestone nights.
- **Technical Note:** Keep run state and persistent meta-save cleanly separated in `SaveManager` (`TECHNICAL_SPEC.md`) so adding roguelite progression later is non-destructive.

## 3. Zombie Upgrade Materials & Salvage Crafting
- **Concept:** In addition to Relics and rare modified weapons/tools, zombies drop reusable **Upgrade Materials / Scrap Parts** (e.g., Cursed Iron, Bone Shards, Gravewood) that can be spent at the Blacksmith to craft or enhance weapons, tools, and traps without spending Gold.
- **Design Synergy:** Deepens the combat-driven progression loop for players who want to scale their loadout by fighting harder nights rather than relying solely on funeral Gold.
- **Why Deferred from MVP:** Keeps the initial drop table clean and legible (Relics, Healing Souls, and rare unique Weapons/Tools) while preserving a clear separation between funeral Gold and combat loot.


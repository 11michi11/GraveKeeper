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

## 4. More Weapon Levels
- **Concept:** Let guns grow beyond level 5, so Gold keeps a use late in the run.
- **To decide:** only higher numbers, or a new trait at certain levels (for example one more pellet at level 7). Spikes, lanterns, and spades may need the same.

## 5. More Diversity in the Filled Graves
- **Concept:** Occupied graves of the same tier look alike. Vary headstones, crosses, flowers, candles, and names, so the graveyard feels grown.
- **Technical Note:** Needs new art (Sample-and-Approve). The variant must stay fixed per grave, also after saving. Orders 7 and 8 define the base graves first.

## 6. Collisions at Wall Ends
- **Problem:** Every wall square blocks its full `64 px`, but many walls are drawn much thinner. At wall ends and beside vertical walls the Keeper, zombies, and shots stop in empty air.
- **To decide:** collision shapes that follow the drawn wall. This also affects pathfinding, shots, and spawn places, and must not open diagonal gaps.

## 7. Tutorial NPC
- **Concept:** A character in the Courtyard who explains the first funeral, the shops, and the first night, step by step.
- **To decide:** who it is, whether it can be skipped, and whether it stays for tips when a Zone opens.

## 8. A Purpose for the Chapel
- **Concept:** The Chapel is the largest building but only scenery. Give it a function, by day or by night.
- **Possible Directions:** the objective to defend (idea 1), a daily blessing for Faith, a place to heal, or the home of the tutorial NPC (idea 7).

## 9. Hide Walls Outside the View
- **Concept:** Every wall square is its own picture (1,101 in total). Hiding those outside the view saves most of their cost (measured in Entry 46 of the development log).
- **When:** only if the frame rate drops, for example on a phone or when zoomed far out. No problem has been seen so far.

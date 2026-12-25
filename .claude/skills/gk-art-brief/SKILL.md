---
name: gk-art-brief
description: Prepares a ready-to-paste Nano Banana (Gemini) order for a GraveKeeper graphic, then checks and integrates the image that comes back. Use when a new or corrected tile, sprite, icon, portrait or UI graphic is needed, or when the user delivers a generated image.
---

# Nano Banana Brief and Integration

Claude cannot create the image. Claude writes structured orders into `docs/art-samples/ORDERS.md`, Antigravity fulfills them in small batches with `gk-art-fulfill` (or the user pastes the brief into Gemini), and Claude checks and integrates the approved image. The aim is to need as few attempts as possible and to put only approved art into the game.

## Part 1: Write the brief
1. **Is a new image needed?** Look for one to reuse. State how many images are needed and where each is used.
2. **Collect facts, do not guess:** the asset's row in `ART_DIRECTION_SPEC.md` section 6 (size, frames, layout), section 1 (style), section 2 (contrast), section 4 (characters) or 5 (walls and zones), and the approved picture in `docs/art-references/`.
3. **Prepare attachments (2–3 positive references max):** the approved reference, the current game file, or real neighbours. Enlarge small sources 4x with nearest-neighbour. For a correction, provide the exact image to paint on. Never attach negative ("don't look like this") references, because image models leak their colours and shapes; describe contrasts in text instead.
4. **Add order metadata** in `docs/art-samples/ORDERS.md`:
   - **Aspect ratio:** must be a Nano Banana native ratio (`1:1`, `4:5`, `3:4`, `2:3`, `3:2`, `4:3`, `16:9`, `9:16` — never `1:4` or `5:2` unpadded; pad into a native canvas via `prepare_order.ps1`).
   - **Chroma key:** `#00FFFF` cyan when the art contains violet, red or crimson; `#FF00FF` magenta otherwise; or `opaque` for ground tiles / full-bleed icons.
   - **Depends on:** `none`, or `Order #X Approved`.
5. **Write the prompt** with these parts:
   - **What:** one sentence, naming each attachment by number.
   - **Style:** dark-fantasy Victorian gothic hi-bit pixel art, dark outlines `#14151a` to `#1d2028`, 3/4 top-down view, light from the upper left, hard edges, no blur or half-transparent pixels, no new bright colours.
   - **Layout:** canvas size, grid, cell size, content of each cell, anchor point, enlargement.
   - **Joining rules:** which edges must continue into which, and what must be identical.
   - **Do not change / do not add:** text, borders, ground, shadows outside the asset. No characters, unless the asset is one.
   - **Background:** matching the chosen chroma key (`#00FFFF` cyan or `#FF00FF` magenta), or opaque for ground tiles.
6. **Write the import recipe** (`json` block after the prompt, see `scripts/art/README.md`), so candidates can be shown as they will look in the game.
7. **Give the user** the order number in `docs/art-samples/ORDERS.md`, full paths of the attachments, and what to look for in the result.

## Part 2: Integrate an approved image
Antigravity (`gk-art-fulfill`) has the image checked and approved. If the user brings an image directly instead, run step 2 with `--try <picture>`, show both pictures with a plain list of flaws, and wait for approval. If it is rejected, change the prompt at the point that failed; never repair the image yourself. For `1–2` bad cells use the `## Patch Sheet` in `ORDERS.md`.

1. **Read** the order's section in `docs/art-samples/ORDERS.md`: status `Approved`, integration notes, and **Import recipe**. Move every note into the recipe; the fields are in `scripts/art/README.md`. An order without a recipe gets one now.
2. **Import:** `npm run art:import -- <N>`. Never write a converter by hand: if a picture needs something new, extend `scripts/art/` and import Orders 1 and 4 again to see that they do not change.
3. **Look** at `compare.png` (and `walk.gif` frame by frame) in `docs/art-samples/work/order-<N>/import/`. The script cannot judge poses, mirrored rows, thin parts that vanished, or art close to the background colour.
4. **Wire it in** (table below) and remove the placeholder it replaces, with its comment.
5. **Verify in the game:** a headless picture beside its real neighbours, all checks from `AGENTS.md`, and a check that fails if the new file is missing.
6. **Close:** status `Integrated`, the asset rows in `ART_DIRECTION_SPEC.md`, Open Items in `DEV_LOG.md`. Commit the reference picture with the game files. Anything assembled beyond cutting, scaling and the requested clean-up is a placeholder and is labelled so.

| Art | Where it is wired |
| :--- | :--- |
| Zombie sheet | `CHARACTER_SHEET_MANIFEST` in `PreloadScene.ts`; `sheet`, `scale`, `tint` in `systems/combat/zombieView.ts`. The drawn height must match `ZOMBIE_HITBOX_BOUNDS` in `core/combat.ts`. Extend `sim/scenarios/zombie-sheets.ts`. |
| Item icon | `public/assets/ui/icon_<id>.png`, `ItemIconId` in `src/ui/itemInfo.ts`, shown by `ItemIcon`. |
| Skill icon | Same folder and component, id = skill id; places: `HudOverlay`, `ItemPicker` (stations, Keeper Screen). |
| Tile, grave, prop | Lists at the top of `PreloadScene.ts`. |

## Lessons so far
- Check a wall set in every direction. The Zone 1 vertical walls lost their vines although the approved picture had them.
- A tile repeated ten times shows every special shape as a stamp. Ask for calm middle pieces.
- Locked gates must not show wall under the bars, and pillars must match their wall type.
- Put several related pieces into one image when they must match each other.
- Read exact file names, target size and in-game scale from the code before writing the order, and put them into the recipe.
- Dark iron disappears on a dark slot: judge icons on the real slot background at 44 px.

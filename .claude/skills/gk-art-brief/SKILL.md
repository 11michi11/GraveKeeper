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
6. **Give the user** the order number in `docs/art-samples/ORDERS.md`, full paths of the attachments, and what to look for in the result.

## Part 2: When the image comes back
1. **Check before showing praise:** size and grid, stray or half-transparent pixels, cut-off parts, seams, whether anything drifted that should have stayed.
2. **Compare** it side by side with the approved reference and place it among its real neighbours at game size. Give the user the full path of this preview and a plain list of flaws.
3. **Wait for approval.** If rejected, change the prompt at the point that failed and say what changed (do not repair the image yourself). **Partial / Patch Sheet rule:** if only `1–2` cells of a multi-cell sheet miss, approve the good cells, set status `Partial`, and queue only the misses in `## Patch Sheet` of `docs/art-samples/ORDERS.md` instead of regenerating the whole sheet.
4. **After approval:** archive the reference in `docs/art-references/`, convert only by cutting, exact scaling and removing the background, replace the file, and update the order's `Status` in `docs/art-samples/ORDERS.md` (`Approved` → `Integrated`). Anything assembled beyond that is a placeholder and is labelled so.
5. **Verify in the game** with a headless picture, and update the asset row in `ART_DIRECTION_SPEC.md` and Open Items in `DEV_LOG.md`.

## Lessons so far
- Check a wall set in every direction. The Zone 1 vertical walls lost their vines although the approved picture had them.
- A tile repeated ten times shows every special shape as a stamp. Ask for calm middle pieces.
- Locked gates must not show wall under the bars, and pillars must match their wall type.
- Put several related pieces into one image when they must match each other.

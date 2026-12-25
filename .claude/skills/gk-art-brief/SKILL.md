---
name: gk-art-brief
description: Prepares a ready-to-paste Nano Banana (Gemini) order for a GraveKeeper graphic, then checks and integrates the image that comes back. Use when a new or corrected tile, sprite, icon, portrait or UI graphic is needed, or when the user delivers a generated image.
---

# Nano Banana Brief and Integration

Claude cannot create the image. The user pastes the brief into Gemini and brings the result back. The aim is to need as few attempts as possible and to put only approved art into the game.

## Part 1: Write the brief
1. **Is a new image needed?** Look for one to reuse. State how many images are needed and where each is used.
2. **Collect facts, do not guess:** the asset's row in `ART_DIRECTION_SPEC.md` section 6 (size, frames, layout), section 1 (style), section 2 (contrast), section 4 (characters) or 5 (walls and zones), and the approved picture in `docs/art-references/`.
3. **Prepare attachments** in the session's scratch folder: the approved reference, the current game file, and its real neighbours. Enlarge small sources 4x with nearest-neighbour. For a correction, provide the exact image to paint on.
4. **Write the prompt** with these parts:
   - **What:** one sentence, naming each attachment by number.
   - **Style:** dark-fantasy Victorian gothic hi-bit pixel art, dark outlines `#14151a` to `#1d2028`, 3/4 top-down view, light from the upper left, hard edges, no blur or half-transparent pixels, no new bright colours.
   - **Layout:** canvas size, grid, cell size, content of each cell, anchor point, enlargement.
   - **Joining rules:** which edges must continue into which, and what must be identical.
   - **Do not change / do not add:** text, borders, ground, shadows outside the asset. No characters, unless the asset is one.
   - **Background:** flat magenta `#FF00FF`, or opaque for ground tiles.
5. **Give the user** the prompt, the full paths of the attachments, and what to look for in the result.

## Part 2: When the image comes back
1. **Check before showing praise:** size and grid, stray or half-transparent pixels, cut-off parts, seams, whether anything drifted that should have stayed.
2. **Compare** it side by side with the approved reference and place it among its real neighbours at game size. Give the user the full path of this preview and a plain list of flaws.
3. **Wait for approval.** If it is rejected, change the prompt at the point that failed and say what changed. Do not repair the image yourself.
4. **After approval:** archive the reference in `docs/art-references/`, convert only by cutting, exact scaling and removing the background, and replace the file. Anything assembled beyond that is a placeholder and is labelled so.
5. **Verify in the game** with a headless picture, and update the asset row in `ART_DIRECTION_SPEC.md` and Open Items in `DEV_LOG.md`.

## Lessons so far
- Check a wall set in every direction. The Zone 1 vertical walls lost their vines although the approved picture had them.
- A tile repeated ten times shows every special shape as a stamp. Ask for calm middle pieces.
- Locked gates must not show wall under the bars, and pillars must match their wall type.
- Put several related pieces into one image when they must match each other.

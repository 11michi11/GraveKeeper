# Nano Banana brief: ivy on the vertical wall tops (Zone 1, wall_hedge)

## Attach
1. `docs/art-references/ref_z1_vine_stone_wall.jpg` (approved style; see the ivy on the right-hand vertical wall)
2. `public/assets/tiles/wall_hedge.png` (the in-game sheet)
3. `source_strip.png` from this folder: bare frames 5, 6, 6, 1 stacked top to bottom (512x2048, 4x enlarged). This is the image to paint on.
4. `preview.png` from this folder (placement and density guide only; it is a rough assembly, not the art to copy)

## Prompt (paste as is)

Paint ivy onto the top of the vertical stone wall in image 3. Image 3 is one continuous north-south wall seen from the game's top-down 3/4 view, built from four 128x128 px tiles shown at 4x: from top to bottom a wall end, two identical middle tiles, and the near end with its stone front face.

Add only creeping dark-green ivy, exactly like the ivy on the horizontal walls in image 2 and on the right-hand vertical wall in image 1:
- same small pointed leaves (about 8-12 px at native tile size), same thin woody stem, same limited muted green palette, same 1 px dark outline, crisp hi-bit pixel art with hard edges;
- no blur, no anti-aliased haze, no semi-transparent pixels, no new colours brighter than the existing leaves;
- light from the upper left, matching the stone;
- one winding vine running along the wall with side sprigs, wandering from one edge of the coping to the other; cover about 40-50% of the top, leaving clear patches of stone so the flagstones and joints stay readable;
- a few leaves may overhang the left and right edges of the wall by at most 6 px at native size;
- on the near end (bottom), a short tail of ivy drapes over the coping edge onto the front face;
- on the far end (top), the vine tapers out with a whole leaf cluster inside the wall, nothing cut off or floating.

Tiling rules (most important): the two middle tiles must be pixel-identical and must tile with themselves vertically. The vine leaving the bottom edge of a middle tile must enter the top edge at the same x position, width and angle. The top end must join the top edge of a middle tile, and the near end must join its bottom edge, the same way. Avoid any single conspicuous shape (big cluster, moss blob) that would read as a repeating stamp when the middle tile is repeated ten times.

Do not change: the stone, its colours, joints, cracks and moss, the wall outline, width and position, the front face masonry, the canvas size or the background. No characters, no creatures, no ground, no text, no borders, no drop shadows outside the wall.

Output: the same 4-tile strip, same proportions, on the same flat magenta (#FF00FF) background.

## How we integrate it (after the sample is approved)
1. Archive the approved image in `docs/art-references/`.
2. Downscale 4x with nearest-neighbour to 128x512 and key out magenta. Gemini rarely keeps an exact pixel grid, so check the grid, seams and that the stone did not drift.
3. Frames 6, 5 and 1 come straight from the strip. For corners, T and + frames, only the ivy pixels of the middle tile are transferred onto the arm areas of the other frames (same coordinates, so seams match by construction). Frames 7/10/18/26 keep their own corner ivy and get only the bottom join.
4. Per AGENTS.md, anything we cut and composite is a placeholder. If the corner and junction transfer is not acceptable as final, ask Nano Banana for those frames too (priority: 14, 8, 3; attach each bare frame plus the approved strip).
5. Verify with computeWallBlobIndex on the real map before replacing `public/assets/tiles/wall_hedge.png`.

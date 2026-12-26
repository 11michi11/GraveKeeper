/** Measurements of the ground mark pictures in `assets/fx/`, in picture pixels. */

/** The marks are drawn around the middle of their 512x512 picture. */
export const MARK_CENTER = 256;

/** How far each loose mark reaches from the middle; scaled to the radius of its skill. */
export const MARK_RADIUS = { mark_chains: 227, mark_flare: 218, mark_judgment: 236 } as const;

/** The outer edge of the rune ring; it shows the exact hit area. */
export const RUNE_RING = { centerX: 256.5, centerY: 256, outerRadius: 224.75 } as const;

/** The single bullet holes in `fx_mark_tempest.png`: left, top, width, height. */
export const TEMPEST_HOLES: readonly (readonly [number, number, number, number])[] = [
  [292, 65, 19, 19], [145, 85, 33, 33], [264, 134, 34, 35], [355, 140, 36, 32], [91, 153, 21, 19],
  [201, 192, 21, 26], [436, 202, 19, 21], [130, 219, 15, 17], [320, 228, 20, 21], [50, 260, 34, 34],
  [187, 282, 16, 18], [418, 287, 15, 16], [126, 313, 35, 41], [256, 325, 17, 18], [383, 351, 33, 40],
  [300, 363, 30, 23], [158, 405, 35, 38], [308, 437, 16, 15],
];

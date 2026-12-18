import { getTileAt, type GraveyardMapData, type MapTile } from '../../data';

export const WALL_BIT_N = 1;
export const WALL_BIT_NE = 2;
export const WALL_BIT_E = 4;
export const WALL_BIT_SE = 8;
export const WALL_BIT_S = 16;
export const WALL_BIT_SW = 32;
export const WALL_BIT_W = 64;
export const WALL_BIT_NW = 128;

function isCanonicalBlobMask(mask: number): boolean {
  const neValid =
    (mask & WALL_BIT_NE) === 0 ||
    ((mask & WALL_BIT_N) !== 0 && (mask & WALL_BIT_E) !== 0);
  const seValid =
    (mask & WALL_BIT_SE) === 0 ||
    ((mask & WALL_BIT_S) !== 0 && (mask & WALL_BIT_E) !== 0);
  const swValid =
    (mask & WALL_BIT_SW) === 0 ||
    ((mask & WALL_BIT_S) !== 0 && (mask & WALL_BIT_W) !== 0);
  const nwValid =
    (mask & WALL_BIT_NW) === 0 ||
    ((mask & WALL_BIT_N) !== 0 && (mask & WALL_BIT_W) !== 0);

  return neValid && seValid && swValid && nwValid;
}

function buildCanonicalBlobMasks(): readonly number[] {
  const masks: number[] = [];
  for (let m = 0; m <= 255; m++) {
    if (isCanonicalBlobMask(m)) {
      masks.push(m);
    }
  }
  return masks;
}

/**
 * Deterministic ascending list of the 47 canonical 8-neighbor Blob Auto-Tile bitmasks.
 * Frame index `0..46` in every `1024x768` (8x6 grid of 128x128 frames) wall spritesheet
 * corresponds 1:1 to `WALL_BLOB_MASKS[frameIndex]`.
 */
export const WALL_BLOB_MASKS: readonly number[] = buildCanonicalBlobMasks();

/**
 * Lookup from canonical 8-neighbor blob mask to spritesheet frame index (`0..46`).
 */
export const WALL_BLOB_MASK_TO_INDEX: ReadonlyMap<number, number> = new Map(
  WALL_BLOB_MASKS.map((mask, index) => [mask, index]),
);

/**
 * Returns true if the given tile participates in structural wall auto-tiling connectivity.
 * Structural walls (`type === 'WALL'` without a `smallStructure`) and `GATE` tiles connect;
 * free-standing 1x1 `smallStructure` monuments do not merge into adjacent walls.
 */
export function isWallConnectableTile(tile: MapTile | null): boolean {
  return (
    tile !== null &&
    ((tile.type === 'WALL' && !tile.smallStructure) || tile.type === 'GATE')
  );
}

/**
 * Computes the canonical 8-bit neighbor blob mask for a tile at `(x, y)`.
 * Diagonal bits are masked out unless both flanking cardinal neighbors are also connectable.
 */
export function computeWallBlobMask(
  map: GraveyardMapData,
  x: number,
  y: number,
): number {
  const n = isWallConnectableTile(getTileAt(map, x, y - 1));
  const e = isWallConnectableTile(getTileAt(map, x + 1, y));
  const s = isWallConnectableTile(getTileAt(map, x, y + 1));
  const w = isWallConnectableTile(getTileAt(map, x - 1, y));

  let mask = 0;
  if (n) mask |= WALL_BIT_N;
  if (e) mask |= WALL_BIT_E;
  if (s) mask |= WALL_BIT_S;
  if (w) mask |= WALL_BIT_W;

  if (n && e && isWallConnectableTile(getTileAt(map, x + 1, y - 1))) {
    mask |= WALL_BIT_NE;
  }
  if (s && e && isWallConnectableTile(getTileAt(map, x + 1, y + 1))) {
    mask |= WALL_BIT_SE;
  }
  if (s && w && isWallConnectableTile(getTileAt(map, x - 1, y + 1))) {
    mask |= WALL_BIT_SW;
  }
  if (n && w && isWallConnectableTile(getTileAt(map, x - 1, y - 1))) {
    mask |= WALL_BIT_NW;
  }

  return mask;
}

/**
 * Computes the 47-tile spritesheet frame index (`0..46`) for a wall tile at `(x, y)`.
 */
export function computeWallBlobIndex(
  map: GraveyardMapData,
  x: number,
  y: number,
): number {
  return WALL_BLOB_MASK_TO_INDEX.get(computeWallBlobMask(map, x, y)) ?? 0;
}

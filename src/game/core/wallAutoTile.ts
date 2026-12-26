import {
  getTileAt,
  type GraveyardMapData,
  type MapTile,
  type WallVariant,
} from '../../data';
import { ZONE_1_ARCHWAY } from './gateLayout';

export const WALL_BIT_N = 1;
export const WALL_BIT_NE = 2;
export const WALL_BIT_E = 4;
export const WALL_BIT_SE = 8;
export const WALL_BIT_S = 16;
export const WALL_BIT_SW = 32;
export const WALL_BIT_W = 64;
export const WALL_BIT_NW = 128;

/**
 * 13-tile deterministic ossuary skull rhythm:
 * Skull indices: 0, 2, 5, 8, 10 -> plain-bay gaps between consecutive skulls are strictly
 * 1, 2, 2, 1, 2 (irregular 1- and 2-tile plain spacing, never two skulls adjacent).
 */
const OSSUARY_SKULL_CYCLE: readonly (0 | 1)[] = [1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0];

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
 * Returns true if the given tile takes part in structural wall auto-tiling. Structural walls
 * (`type === 'WALL'` without a `smallStructure`) connect to every adjacent structural wall and to
 * `GATE` tiles. Different `wallVariant`s only ever touch on the outer Zone borders, where they must
 * read as one closed wall: an open wall end there would look like a passage the player cannot use.
 * Free-standing 1x1 `smallStructure` monuments never merge into walls.
 */
export function isWallConnectableTile(tile: MapTile | null): boolean {
  if (!tile) return false;
  return tile.type === 'GATE' || (tile.type === 'WALL' && tile.smallStructure === undefined);
}

/**
 * Returns true when a Courtyard perimeter `stone_wall` tile directly flanks the always-open
 * Zone 1 North Archway (`(45, 39)` looking East into `(46, 39)` or `(50, 39)` looking West into
 * `(49, 39)`), allowing the wall cap to extend flush into the archway pillar just like a `GATE`.
 */
function isArchwayAbutment(
  map: GraveyardMapData,
  x: number,
  y: number,
  nx: number,
  ny: number,
  selfVariant: WallVariant,
): boolean {
  if (selfVariant !== 'stone_wall') return false;
  if (y !== ZONE_1_ARCHWAY.y || ny !== ZONE_1_ARCHWAY.y) return false;

  const isWestWallLookingEast =
    x === ZONE_1_ARCHWAY.x - 1 && nx === ZONE_1_ARCHWAY.x;
  const archwayEastWallX = ZONE_1_ARCHWAY.x + ZONE_1_ARCHWAY.widthTiles;
  const isEastWallLookingWest =
    x === archwayEastWallX && nx === archwayEastWallX - 1;
  if (!isWestWallLookingEast && !isEastWallLookingWest) return false;

  const archwayTile = getTileAt(map, nx, ny);
  const southTile = getTileAt(map, nx, ny + 1);
  return archwayTile?.type === 'ALLEY' && southTile?.type === 'CHAPEL_FLOOR';
}

/**
 * Computes the canonical 8-bit neighbor blob mask for a tile at `(x, y)`.
 * Walls connect to neighboring structural walls, to `GATE` tiles, and into the Zone 1 North
 * Archway pillars. Diagonal bits are masked out unless both flanking cardinal neighbors are
 * also connectable.
 */
export function computeWallBlobMask(
  map: GraveyardMapData,
  x: number,
  y: number,
): number {
  const { n, e, s, w } = getWallSides(map, x, y);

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

/** Which of the 4 sides of a structural wall continue into another wall, a gate or the archway. */
export interface WallSides {
  readonly n: boolean;
  readonly e: boolean;
  readonly s: boolean;
  readonly w: boolean;
}

export function getWallSides(map: GraveyardMapData, x: number, y: number): WallSides {
  const variant = getTileAt(map, x, y)?.wallVariant ?? 'stone_wall';
  return {
    n: isWallConnectableTile(getTileAt(map, x, y - 1)),
    e:
      isWallConnectableTile(getTileAt(map, x + 1, y)) ||
      isArchwayAbutment(map, x, y, x + 1, y, variant),
    s: isWallConnectableTile(getTileAt(map, x, y + 1)),
    w:
      isWallConnectableTile(getTileAt(map, x - 1, y)) ||
      isArchwayAbutment(map, x, y, x - 1, y, variant),
  };
}

/** Wall families drawn as 128x160 frames; the archived iron barriers have 128x128 blob sheets. */
const TALL_WALL_VARIANTS: ReadonlySet<WallVariant> = new Set<WallVariant>([
  'stone_wall',
  'hedge',
  'garden_wall',
  'crypt_wall',
  'ossuary_wall',
  'catacomb_wall',
]);

export function isTallWallVariant(variant: WallVariant): boolean {
  return TALL_WALL_VARIANTS.has(variant);
}

/** Fixed pseudo-random number of a square, for picking between drawings of the same thing. */
export function hash2D(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return (n ^ (n >> 16)) >>> 0;
}

/** Second drawing of a straight wall. Frames 0..15 are the sides: N = 1, E = 2, S = 4, W = 8. */
export const TALL_WALL_FRAME_H_B = 16;
export const TALL_WALL_FRAME_V_B = 17;
const SIDES_HORIZONTAL = 2 + 8;
const SIDES_VERTICAL = 1 + 4;

/** Spritesheet frame of a structural wall, in the layout its family uses. */
export function resolveWallFrame(
  map: GraveyardMapData,
  variant: WallVariant,
  x: number,
  y: number,
): number {
  if (!isTallWallVariant(variant)) {
    return computeWallBlobIndex(map, x, y);
  }
  const { n, e, s, w } = getWallSides(map, x, y);
  const sides = (n ? 1 : 0) + (e ? 2 : 0) + (s ? 4 : 0) + (w ? 8 : 0);
  const isSecond = (hash2D(x, y) & 1) === 1;
  if (isSecond && sides === SIDES_HORIZONTAL) return TALL_WALL_FRAME_H_B;
  if (isSecond && sides === SIDES_VERTICAL) return TALL_WALL_FRAME_V_B;
  return sides;
}

/**
 * Deterministic ossuary skull-niche selector with irregular 1-tile and 2-tile plain-bay spacing.
 * Shifts by +4 per row (coprime to 13 with 0 vertical overlap between adjacent rows) so rows
 * do not stack skulls into vertical columns.
 */
export function shouldUseOssuarySkullVariant(x: number, y: number): boolean {
  const len = OSSUARY_SKULL_CYCLE.length;
  const rowOffset = ((y * 4) % len + len) % len;
  const cycleIndex = ((x + rowOffset) % len + len) % len;
  return OSSUARY_SKULL_CYCLE[cycleIndex] === 1;
}

/**
 * Resolves the Phaser spritesheet texture key for a structural wall tile at `(x, y)`.
 * Ossuary walls alternate irregularly between skull-niche (`wall_ossuary_wall`) and plain
 * ashlar (`wall_ossuary_wall_plain`) bays; all other variants map directly to `wall_<variant>`.
 */
export function resolveWallTextureKey(
  variant: WallVariant,
  x: number,
  y: number,
): string {
  if (variant === 'ossuary_wall') {
    return shouldUseOssuarySkullVariant(x, y)
      ? 'wall_ossuary_wall'
      : 'wall_ossuary_wall_plain';
  }
  return `wall_${variant}`;
}

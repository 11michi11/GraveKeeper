import { COURTYARD_RECT, getTileAt, type GraveyardMapData, type MapTile } from '../../data';
import {
  WALL_BIT_E,
  WALL_BIT_N,
  WALL_BIT_NE,
  WALL_BIT_NW,
  WALL_BIT_S,
  WALL_BIT_SE,
  WALL_BIT_SW,
  WALL_BIT_W,
  WALL_BLOB_MASK_TO_INDEX,
} from './wallAutoTile';

export const WALKWAY_BIT_N = 1;
export const WALKWAY_BIT_E = 2;
export const WALKWAY_BIT_S = 4;
export const WALKWAY_BIT_W = 8;

/**
 * Flush `3x3` gothic plaza medallion centered dead-on the Chapel Courtyard true centerline
 * (`x = 48.0`, `y = 51.5`). Top-left `(46.5, 50)` resolves to exact integer pixel `(2976, 3200)`
 * at `TILE_SIZE = 64`.
 */
export const COURTYARD_MEDALLION = {
  x: 46.5,
  y: 50,
  sizeTiles: 3,
  centerX: 48,
  centerY: 51.5,
} as const;

export type CourtyardCosmeticKind = 'drain' | 'leaves';
export type CardinalDirection = 0 | 1 | 2 | 3;
export type WallUnderlayKind = 'chapel' | 'path' | 'dirt' | 'turf';

export interface WallSplitUnderlay {
  readonly topLeft: WallUnderlayKind;
  readonly topRight: WallUnderlayKind;
  readonly bottomLeft: WallUnderlayKind;
  readonly bottomRight: WallUnderlayKind;
}

function coordKey(x: number, y: number): string {
  return `${x},${y}`;
}

function buildCourtyardWalkwaySet(): ReadonlySet<string> {
  const tiles = new Set<string>();

  const addRect = (x0: number, y0: number, x1: number, y1: number): void => {
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        tiles.add(coordKey(x, y));
      }
    }
  };

  // Chapel Entrance Grand Apron (46..49, 48..49 — 4x2 centered on x = 48.0, flanked by lanterns 45 & 50)
  addRect(46, 48, 49, 49);

  // South Grand Boulevard (47..48, 53..55 — 2x3 centered on x = 48.0, flush with 2-tile South Zone 3 Gate)
  addRect(47, 53, 48, 55);

  // Main East-West Courtyard Avenue (y = 51) + symmetric drops serving Sacrificial Altar, Chapel Altar & Chapel Bell
  addRect(41, 51, 46, 51);
  addRect(41, 51, 41, 53);
  addRect(49, 51, 54, 51);
  addRect(54, 51, 54, 53);

  // West & East Ring Lanes framing the Chapel & serving Blacksmith (39..41, 42..43) & Weapons Master (54..56, 42..43)
  addRect(42, 41, 42, 51);
  addRect(53, 41, 53, 51);

  // West Gate branch & full 3-tile flare aligned with West Zone 4 Gate (37, 47..49)
  addRect(38, 48, 42, 48);
  addRect(38, 47, 38, 49);

  // East Gate branch & full 3-tile flare aligned with East Zone 2 Gate (58, 47..49)
  addRect(53, 48, 57, 48);
  addRect(57, 47, 57, 49);

  // North Promenade & full 4-tile connector aligned with Zone 1 North Archway (46..49, 39)
  addRect(42, 41, 53, 41);
  addRect(46, 40, 49, 40);

  return tiles;
}

const COURTYARD_WALKWAY_TILES: ReadonlySet<string> = buildCourtyardWalkwaySet();

const COURTYARD_COSMETICS: ReadonlyMap<string, CourtyardCosmeticKind> = new Map<
  string,
  CourtyardCosmeticKind
>([
  // 4 flush iron rainwater drain grates symmetrically framing the Chapel & central plaza
  ['43,42', 'drain'],
  ['52,42', 'drain'],
  ['43,50', 'drain'],
  ['52,50', 'drain'],

  // 16 autumn oak leaf clusters scattered strictly on open non-walkway, non-medallion, non-lantern CHAPEL_FLOOR tiles
  ['38,40', 'leaves'],
  ['43,40', 'leaves'],
  ['52,40', 'leaves'],
  ['57,41', 'leaves'],
  ['39,45', 'leaves'],
  ['40,46', 'leaves'],
  ['56,45', 'leaves'],
  ['55,46', 'leaves'],
  ['39,50', 'leaves'],
  ['45,49', 'leaves'],
  ['51,49', 'leaves'],
  ['56,50', 'leaves'],
  ['39,55', 'leaves'],
  ['44,54', 'leaves'],
  ['52,53', 'leaves'],
  ['57,54', 'leaves'],
]);

/**
 * Returns true if the given tile counts as paved stone path for 47-tile path-to-dirt blob
 * auto-tiling. Includes the Sanctuary courtyard (`CHAPEL_FLOOR`, `CHAPEL_BUILDING`, `STATION`)
 * and any tile whose underlying `floorKind` is `'path'`.
 */
export function isStonePathTile(tile: MapTile | null): boolean {
  if (!tile) {
    return false;
  }
  return (
    tile.type === 'CHAPEL_FLOOR' ||
    tile.type === 'CHAPEL_BUILDING' ||
    tile.type === 'STATION' ||
    tile.floorKind === 'path'
  );
}

/**
 * A structural wall is a `WALL` tile without a `smallStructure`. A 1x1 monument (a `WALL` with a
 * `smallStructure`) is ordinary open ground with a statue on top of it, never a flush wall.
 */
function isStructuralWall(tile: MapTile | null): boolean {
  return tile !== null && tile.type === 'WALL' && tile.smallStructure === undefined;
}

function isPathBlobConnectedNeighbor(tile: MapTile | null): boolean {
  return isStructuralWall(tile) || isStonePathTile(tile);
}

/** Walkable or monument ground that is not paved (mossy dirt). */
function isOpenDirt(tile: MapTile | null): boolean {
  return (
    tile !== null && tile.type !== 'VOID' && !isStructuralWall(tile) && !isStonePathTile(tile)
  );
}

/**
 * Cardinal blob connection from a path tile to its neighbor at `(nx, ny)`. A path runs flush into
 * the long side of a wall, but the tip of a wall with dirt on both sides does not separate the two
 * floors, so the path feathers there and the dirt continues around the tip.
 */
function isPathBlobConnectedCardinal(
  map: GraveyardMapData,
  nx: number,
  ny: number,
  horizontal: boolean,
): boolean {
  const neighbor = getTileAt(map, nx, ny);
  if (!isStructuralWall(neighbor)) {
    return isStonePathTile(neighbor);
  }
  const [lx, ly] = horizontal ? [0, 1] : [1, 0];
  return !(
    isOpenDirt(getTileAt(map, nx - lx, ny - ly)) && isOpenDirt(getTileAt(map, nx + lx, ny + ly))
  );
}

/**
 * Computes the canonical 8-bit neighbor blob mask for a stone path tile at `(x, y)` using
 * the exact same bit layout and diagonal masking as 47-tile wall auto-tiling.
 * Adjacent structural `WALL` tiles count as connected so cobblestone paths run 100% flush into
 * walls while still feathering organically wherever they meet walkable `dirt`, `VOID`, or a 1x1
 * monument (a monument only counts as connected when its own `floorKind` is `'path'`).
 */
export function computePathBlobMask(
  map: GraveyardMapData,
  x: number,
  y: number,
): number {
  const n = isPathBlobConnectedCardinal(map, x, y - 1, false);
  const e = isPathBlobConnectedCardinal(map, x + 1, y, true);
  const s = isPathBlobConnectedCardinal(map, x, y + 1, false);
  const w = isPathBlobConnectedCardinal(map, x - 1, y, true);

  let mask = 0;
  if (n) mask |= WALL_BIT_N;
  if (e) mask |= WALL_BIT_E;
  if (s) mask |= WALL_BIT_S;
  if (w) mask |= WALL_BIT_W;

  if (n && e && isPathBlobConnectedNeighbor(getTileAt(map, x + 1, y - 1))) {
    mask |= WALL_BIT_NE;
  }
  if (s && e && isPathBlobConnectedNeighbor(getTileAt(map, x + 1, y + 1))) {
    mask |= WALL_BIT_SE;
  }
  if (s && w && isPathBlobConnectedNeighbor(getTileAt(map, x - 1, y + 1))) {
    mask |= WALL_BIT_SW;
  }
  if (n && w && isPathBlobConnectedNeighbor(getTileAt(map, x - 1, y - 1))) {
    mask |= WALL_BIT_NW;
  }

  return mask;
}

/**
 * Computes the 47-tile spritesheet frame index (`0..46`) for a stone path tile at `(x, y)`.
 */
export function computePathBlobIndex(
  map: GraveyardMapData,
  x: number,
  y: number,
): number {
  return WALL_BLOB_MASK_TO_INDEX.get(computePathBlobMask(map, x, y)) ?? 0;
}

/**
 * For any non-Courtyard walkable/gate tile (`ALLEY` or `GATE`) orthogonally bordering
 * `CHAPEL_FLOOR`, returns the outward gateway direction index (`0 = N, 1 = E, 2 = S, 3 = W`)
 * so a threshold stone overlay can seamlessly bridge the Sanctuary border.
 */
export function getCourtyardThresholdDirection(
  map: GraveyardMapData,
  x: number,
  y: number,
): CardinalDirection | null {
  const tile = getTileAt(map, x, y);
  if (!tile || (tile.type !== 'ALLEY' && tile.type !== 'GATE')) {
    return null;
  }

  if (getTileAt(map, x, y + 1)?.type === 'CHAPEL_FLOOR') {
    return 0;
  }
  if (getTileAt(map, x - 1, y)?.type === 'CHAPEL_FLOOR') {
    return 1;
  }
  if (getTileAt(map, x, y - 1)?.type === 'CHAPEL_FLOOR') {
    return 2;
  }
  if (getTileAt(map, x + 1, y)?.type === 'CHAPEL_FLOOR') {
    return 3;
  }
  return null;
}

function isNonCourtyardPassableNeighbor(tile: MapTile | null): boolean {
  return tile !== null && (tile.type === 'ALLEY' || tile.type === 'GATE');
}

/**
 * For any `CHAPEL_FLOOR` tile `(x, y)`, returns the cardinal directions (`0 = N, 1 = E,
 * 2 = S, 3 = W`) where the orthogonal neighbor is a non-Courtyard `ALLEY` or `GATE` tile.
 */
export function getCourtyardEdgeDirections(
  map: GraveyardMapData,
  x: number,
  y: number,
): readonly CardinalDirection[] {
  const tile = getTileAt(map, x, y);
  if (!tile || tile.type !== 'CHAPEL_FLOOR') {
    return [];
  }

  const dirs: CardinalDirection[] = [];
  if (isNonCourtyardPassableNeighbor(getTileAt(map, x, y - 1))) {
    dirs.push(0);
  }
  if (isNonCourtyardPassableNeighbor(getTileAt(map, x + 1, y))) {
    dirs.push(1);
  }
  if (isNonCourtyardPassableNeighbor(getTileAt(map, x, y + 1))) {
    dirs.push(2);
  }
  if (isNonCourtyardPassableNeighbor(getTileAt(map, x - 1, y))) {
    dirs.push(3);
  }
  return dirs;
}

function classifyFloorTile(tile: MapTile | null, allowChapel = true): WallUnderlayKind | null {
  if (!tile || isStructuralWall(tile)) {
    return null;
  }
  if (
    tile.type === 'CHAPEL_FLOOR' ||
    tile.type === 'CHAPEL_BUILDING' ||
    tile.type === 'STATION'
  ) {
    return allowChapel ? 'chapel' : null;
  }
  if (tile.type === 'VOID') {
    return 'turf';
  }
  // Open ground (ALLEY / GATE / PLOT) and 1x1 monuments classify by their real floor
  return tile.floorKind === 'path' ? 'path' : 'dirt';
}

function resolveQuadrant(
  v: WallUnderlayKind | null,
  h: WallUnderlayKind | null,
  d: WallUnderlayKind | null,
  fallback: WallUnderlayKind,
): WallUnderlayKind {
  if (h !== null && v === null) {
    return h;
  }
  if (v !== null && h === null) {
    return v;
  }
  if (h !== null && v !== null) {
    // Dirt and path meeting around a wall corner: keep dirt, so no square cobble patch shows beside it
    if ((h === 'dirt' && v === 'path') || (h === 'path' && v === 'dirt')) {
      return 'dirt';
    }
    return d ?? (h === 'chapel' || v === 'chapel' ? 'chapel' : h);
  }
  return d ?? fallback;
}

/**
 * Returns true if `(x, y)` is one of the Courtyard perimeter wall tiles
 * (`x = 37 | 58`, `y = 39 | 56`, including the four corners).
 */
function isCourtyardPerimeterTile(x: number, y: number): boolean {
  const { x0, y0, x1, y1 } = COURTYARD_RECT;
  if (x < x0 - 1 || x > x1 + 1 || y < y0 - 1 || y > y1 + 1) {
    return false;
  }
  return x === x0 - 1 || x === x1 + 1 || y === y0 - 1 || y === y1 + 1;
}

/**
 * Resolves a neighbor-floor underlay for the 3x3 neighborhood of `(x, y)`, optionally treating
 * Courtyard floor as absent so only the real zone-side ground is returned.
 */
function resolveNeighborhoodUnderlay(
  map: GraveyardMapData,
  x: number,
  y: number,
  allowChapel: boolean,
): WallSplitUnderlay {
  const center = getTileAt(map, x, y);
  const at = (dx: number, dy: number): WallUnderlayKind | null =>
    classifyFloorTile(getTileAt(map, x + dx, y + dy), allowChapel);

  const nG = at(0, -1);
  const eG = at(1, 0);
  const sG = at(0, 1);
  const wG = at(-1, 0);

  const nwG = at(-1, -1);
  const neG = at(1, -1);
  const swG = at(-1, 1);
  const seG = at(1, 1);

  const fallback: WallUnderlayKind =
    wG ??
    eG ??
    nG ??
    sG ??
    nwG ??
    neG ??
    swG ??
    seG ??
    (center?.zoneId !== undefined ? 'dirt' : 'turf');

  return {
    topLeft: resolveQuadrant(nG, wG, nwG, fallback),
    topRight: resolveQuadrant(nG, eG, neG, fallback),
    bottomLeft: resolveQuadrant(sG, wG, swG, fallback),
    bottomRight: resolveQuadrant(sG, eG, seG, fallback),
  };
}

/**
 * Resolves per-quadrant ground underlay kinds (`topLeft`, `topRight`, `bottomLeft`, `bottomRight`)
 * beneath a transparent structural `WALL` tile at `(x, y)` so opposite sides of any separating
 * wall carry their own neighbor's exact floor type right up to the wall midline.
 *
 * Courtyard perimeter walls follow strict side ownership: `'chapel'` floor appears only in the
 * quadrants on the inward (Courtyard) side of the wall midline; outward quadrants always carry the
 * real zone-side ground (`path` / `dirt` / `turf`), never `'chapel'`.
 */
export function resolveWallSplitUnderlay(
  map: GraveyardMapData,
  x: number,
  y: number,
): WallSplitUnderlay {
  const full = resolveNeighborhoodUnderlay(map, x, y, true);
  if (!isCourtyardPerimeterTile(x, y)) {
    return full;
  }

  const outward = resolveNeighborhoodUnderlay(map, x, y, false);
  const { x0, y0, x1, y1 } = COURTYARD_RECT;
  // The inward half of a perimeter wall is the half on the Courtyard side of its midline:
  // right half for x = x0 - 1, left half for x = x1 + 1, bottom half for y = y0 - 1, top half for
  // y = y1 + 1. Along the wall the other axis is unconstrained, so only corners keep one quadrant.
  const isInward = (right: boolean, bottom: boolean): boolean => {
    const columnOk = x === x0 - 1 ? right : x === x1 + 1 ? !right : true;
    const rowOk = y === y0 - 1 ? bottom : y === y1 + 1 ? !bottom : true;
    return columnOk && rowOk;
  };

  return {
    topLeft: isInward(false, false) ? 'chapel' : outward.topLeft,
    topRight: isInward(true, false) ? 'chapel' : outward.topRight,
    bottomLeft: isInward(false, true) ? 'chapel' : outward.bottomLeft,
    bottomRight: isInward(true, true) ? 'chapel' : outward.bottomRight,
  };
}

/**
 * Returns true if `(x, y)` lies inside the `2x3` integer tile core (`47..48, 50..52`) owned by
 * the centered `3x3` Chapel Courtyard medallion (`x = 46.5..49.5, y = 50..53`).
 * Keeps `(46, 51)` and `(49, 51)` as walkway tiles merging seamlessly into the medallion's E/W arms.
 */
export function isCourtyardMedallionTile(x: number, y: number): boolean {
  return x >= 47 && x <= 48 && y >= 50 && y <= 52;
}

/**
 * Returns true if `(x, y)` is one of the 4 Chapel Courtyard zone gateway exit tiles
 * (North archway into Zone 1, East gate into Zone 2, South gate into Zone 3, West gate into Zone 4).
 */
function isCourtyardExitTile(x: number, y: number): boolean {
  const isNorthArch = y === 39 && x >= 46 && x <= 49;
  const isEastGate = x === 58 && y >= 47 && y <= 49;
  const isSouthGate = y === 56 && x >= 47 && x <= 48;
  const isWestGate = x === 37 && y >= 47 && y <= 49;
  return isNorthArch || isEastGate || isSouthGate || isWestGate;
}

/**
 * Returns true if `(x, y)` is one of the Chapel front entrance door tiles along its south edge
 * (`y = 47, x = 47..48`, centered on `x = 48.0`).
 */
function isCourtyardChapelDoorTile(x: number, y: number): boolean {
  return y === 47 && x >= 47 && x <= 48;
}

/**
 * Returns true if `(x, y)` is a Chapel Courtyard paved walkway lane tile.
 * Excludes the `2x3` central medallion core, Chapel building, and station footprints.
 */
export function isCourtyardWalkwayTile(x: number, y: number): boolean {
  return COURTYARD_WALKWAY_TILES.has(coordKey(x, y));
}

/**
 * Vertical (`N`/`S`) walkway connector check.
 * Excludes `isCourtyardMedallionTile` so the south curb on `(47..48, 49)` and north curb on
 * `(47..48, 53)` stay cleanly closed (avoiding half-tile un-curbed overhang beside the medallion's
 * 1-tile-wide `47.5..48.5` N/S arms).
 */
function isVerticalWalkwayConnector(x: number, y: number): boolean {
  return (
    isCourtyardWalkwayTile(x, y) ||
    isCourtyardChapelDoorTile(x, y) ||
    isCourtyardExitTile(x, y)
  );
}

/**
 * Horizontal (`E`/`W`) walkway connector check.
 * Includes `isCourtyardMedallionTile` so `(46, 51)` connects East and `(49, 51)` connects West,
 * merging invisibly into the medallion's 1-tile-tall East & West arms along `y = 51`.
 */
function isHorizontalWalkwayConnector(x: number, y: number): boolean {
  return (
    isCourtyardWalkwayTile(x, y) ||
    isCourtyardMedallionTile(x, y) ||
    isCourtyardExitTile(x, y)
  );
}

/**
 * Computes the 4-bit cardinal mask (`N=1, E=2, S=4, W=8`, frame index `0..15` in
 * `tile_chapel_walkway.png`) for a Chapel Courtyard walkway tile at `(x, y)`,
 * or `null` if `(x, y)` is not a walkway tile.
 * Connects smoothly into adjacent walkway tiles, horizontally into the centered medallion arms
 * (`y = 51`), Chapel front doors (`y = 47, x = 47..48`), and all 4 zone exits.
 */
export function getCourtyardWalkwayMask(x: number, y: number): number | null {
  if (!isCourtyardWalkwayTile(x, y)) {
    return null;
  }

  let mask = 0;
  if (isVerticalWalkwayConnector(x, y - 1)) mask |= WALKWAY_BIT_N;
  if (isHorizontalWalkwayConnector(x + 1, y)) mask |= WALKWAY_BIT_E;
  if (isVerticalWalkwayConnector(x, y + 1)) mask |= WALKWAY_BIT_S;
  if (isHorizontalWalkwayConnector(x - 1, y)) mask |= WALKWAY_BIT_W;
  return mask;
}

/**
 * Returns the deterministic Chapel Courtyard cosmetic overlay (`'drain'` or `'leaves'`)
 * placed on open non-walkway, non-medallion `CHAPEL_FLOOR` tiles, or `null`.
 */
export function getCourtyardCosmetic(x: number, y: number): CourtyardCosmeticKind | null {
  return COURTYARD_COSMETICS.get(coordKey(x, y)) ?? null;
}

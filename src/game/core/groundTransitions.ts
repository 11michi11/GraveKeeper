import { getTileAt, type GraveyardMapData, type MapTile } from '../../data';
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

export const COURTYARD_MEDALLION = { x: 47, y: 50, sizeTiles: 3 } as const;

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

  // Chapel Entrance Grand Apron (47..49, 48..49) connecting Chapel doors (47..49, 47) to Medallion (47..49, 50..52)
  addRect(47, 48, 49, 49);

  // South Grand Boulevard (47..49, 53..55) aligned flush with the 3-tile South Zone 3 Gate (47..49, 56)
  addRect(47, 53, 49, 55);

  // Main East-West Courtyard Avenue (y = 51) with symmetric drops serving Sacrificial Altar, Chapel Altar & Chapel Bell
  addRect(41, 51, 46, 51);
  addRect(41, 51, 41, 53);
  addRect(50, 51, 54, 51);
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

function isPathBlobConnectedNeighbor(tile: MapTile | null): boolean {
  return isStonePathTile(tile) || tile?.type === 'WALL';
}

/**
 * Computes the canonical 8-bit neighbor blob mask for a stone path tile at `(x, y)` using
 * the exact same bit layout and diagonal masking as 47-tile wall auto-tiling.
 * Adjacent `WALL` tiles count as connected so cobblestone paths run 100% flush into walls
 * while still feathering organically wherever they meet walkable `dirt` or `VOID`.
 */
export function computePathBlobMask(
  map: GraveyardMapData,
  x: number,
  y: number,
): number {
  const n = isPathBlobConnectedNeighbor(getTileAt(map, x, y - 1));
  const e = isPathBlobConnectedNeighbor(getTileAt(map, x + 1, y));
  const s = isPathBlobConnectedNeighbor(getTileAt(map, x, y + 1));
  const w = isPathBlobConnectedNeighbor(getTileAt(map, x - 1, y));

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

function classifyFloorTile(tile: MapTile | null): WallUnderlayKind | null {
  if (!tile || tile.type === 'WALL') {
    return null;
  }
  if (
    tile.type === 'CHAPEL_FLOOR' ||
    tile.type === 'CHAPEL_BUILDING' ||
    tile.type === 'STATION'
  ) {
    return 'chapel';
  }
  if (tile.type === 'VOID') {
    return 'turf';
  }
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
    return d ?? (h === 'chapel' || v === 'chapel' ? 'chapel' : h);
  }
  return d ?? fallback;
}

/**
 * Resolves per-quadrant ground underlay kinds (`topLeft`, `topRight`, `bottomLeft`, `bottomRight`)
 * beneath a transparent `WALL` tile at `(x, y)` so opposite sides of any separating wall
 * carry their own neighbor's exact floor type right up to the wall midline.
 */
export function resolveWallSplitUnderlay(
  map: GraveyardMapData,
  x: number,
  y: number,
): WallSplitUnderlay {
  const center = getTileAt(map, x, y);

  const nG = classifyFloorTile(getTileAt(map, x, y - 1));
  const eG = classifyFloorTile(getTileAt(map, x + 1, y));
  const sG = classifyFloorTile(getTileAt(map, x, y + 1));
  const wG = classifyFloorTile(getTileAt(map, x - 1, y));

  const nwG = classifyFloorTile(getTileAt(map, x - 1, y - 1));
  const neG = classifyFloorTile(getTileAt(map, x + 1, y - 1));
  const swG = classifyFloorTile(getTileAt(map, x - 1, y + 1));
  const seG = classifyFloorTile(getTileAt(map, x + 1, y + 1));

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
 * Returns true if `(x, y)` lies inside the central `3x3` Chapel Courtyard medallion plaza.
 */
export function isCourtyardMedallionTile(x: number, y: number): boolean {
  return (
    x >= COURTYARD_MEDALLION.x &&
    x < COURTYARD_MEDALLION.x + COURTYARD_MEDALLION.sizeTiles &&
    y >= COURTYARD_MEDALLION.y &&
    y < COURTYARD_MEDALLION.y + COURTYARD_MEDALLION.sizeTiles
  );
}

/**
 * Returns true if `(x, y)` is one of the 4 Chapel Courtyard zone gateway exit tiles
 * (North archway into Zone 1, East gate into Zone 2, South gate into Zone 3, West gate into Zone 4).
 */
function isCourtyardExitTile(x: number, y: number): boolean {
  const isNorthArch = y === 39 && x >= 46 && x <= 49;
  const isEastGate = x === 58 && y >= 47 && y <= 49;
  const isSouthGate = y === 56 && x >= 47 && x <= 49;
  const isWestGate = x === 37 && y >= 47 && y <= 49;
  return isNorthArch || isEastGate || isSouthGate || isWestGate;
}

/**
 * Returns true if `(x, y)` is one of the Chapel front entrance door tiles along its south edge.
 */
function isCourtyardChapelDoorTile(x: number, y: number): boolean {
  return y === 47 && x >= 47 && x <= 49;
}

/**
 * Returns true if `(x, y)` is a Chapel Courtyard paved walkway lane tile.
 * Excludes the `3x3` central medallion plaza, Chapel building, and station footprints.
 */
export function isCourtyardWalkwayTile(x: number, y: number): boolean {
  return COURTYARD_WALKWAY_TILES.has(coordKey(x, y));
}

function isWalkwayConnector(x: number, y: number): boolean {
  return (
    isCourtyardWalkwayTile(x, y) ||
    isCourtyardMedallionTile(x, y) ||
    isCourtyardChapelDoorTile(x, y) ||
    isCourtyardExitTile(x, y)
  );
}

/**
 * Computes the 4-bit cardinal mask (`N=1, E=2, S=4, W=8`, frame index `0..15` in
 * `tile_chapel_walkway.png`) for a Chapel Courtyard walkway tile at `(x, y)`,
 * or `null` if `(x, y)` is not a walkway tile.
 * Connects smoothly into adjacent walkway tiles, the `3x3` medallion plaza,
 * Chapel front doors (`y=47, x=47..49`), and all 4 zone exits.
 */
export function getCourtyardWalkwayMask(x: number, y: number): number | null {
  if (!isCourtyardWalkwayTile(x, y)) {
    return null;
  }

  let mask = 0;
  if (isWalkwayConnector(x, y - 1)) mask |= WALKWAY_BIT_N;
  if (isWalkwayConnector(x + 1, y)) mask |= WALKWAY_BIT_E;
  if (isWalkwayConnector(x, y + 1)) mask |= WALKWAY_BIT_S;
  if (isWalkwayConnector(x - 1, y)) mask |= WALKWAY_BIT_W;
  return mask;
}

/**
 * Returns the deterministic Chapel Courtyard cosmetic overlay (`'drain'` or `'leaves'`)
 * placed on open non-walkway, non-medallion `CHAPEL_FLOOR` tiles, or `null`.
 */
export function getCourtyardCosmetic(x: number, y: number): CourtyardCosmeticKind | null {
  return COURTYARD_COSMETICS.get(coordKey(x, y)) ?? null;
}

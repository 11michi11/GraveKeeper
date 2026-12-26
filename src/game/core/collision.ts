import {
  getTileAt,
  isTileWalkable,
  doesTileBlockProjectiles,
  TILE_SIZE,
  type GraveyardMapData,
  type MapTile,
  type Vec2,
  type ZoneId,
} from '../../data';
import { getWallSides, isTallWallVariant, isWallConnectableTile } from './wallAutoTile';

/** Half extents of the box the Keeper collides with walls with. */
export const KEEPER_HALF_W = 18;
export const KEEPER_HALF_H = 16;

/** Moving bodies stop this far from an edge, so rounding never puts them inside. */
const EDGE_GAP_PX = 0.01;

/** A solid area in world pixels. */
export interface SolidRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Where walls are solid inside their 64x64 square, matching the drawn wall. */
const SPINE_LEFT = 23;
const SPINE_RIGHT = 41;
const PILLAR_LEFT = 20;
const PILLAR_RIGHT = 44;
const WALL_TOP = 16;
const WALL_BOTTOM = 62;
/** Free space beside the end pillar of an open wall end (only drawn in the 128x160 families). */
const OPEN_END_INSET = 12;
/** The wall's front face rises above its square; only bullets at chest height meet it. */
const FACADE_TOP = -14;

function isTileWalkableWithOverrides(
  tile: MapTile | null,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  if (unlockedZones !== undefined && tile?.type === 'GATE' && tile.zoneId !== undefined) {
    return !tile.gatePillar && unlockedZones.has(tile.zoneId);
  }
  return isTileWalkable(tile, unlockedZone);
}

function doesTileBlockProjectilesWithOverrides(
  tile: MapTile | null,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  if (unlockedZones !== undefined && tile?.type === 'GATE' && tile.zoneId !== undefined) {
    return tile.gatePillar === true || !unlockedZones.has(tile.zoneId);
  }
  return doesTileBlockProjectiles(tile, unlockedZone);
}

/** Structural walls and gate pillars fill only a part of their square. */
function isThinSolid(tile: MapTile | null): tile is MapTile {
  return tile !== null && (tile.gatePillar === true || (tile.type === 'WALL' && !tile.smallStructure));
}

function getWallRects(map: GraveyardMapData, tile: MapTile, top: number): readonly SolidRect[] {
  const originX = tile.x * TILE_SIZE;
  const originY = tile.y * TILE_SIZE;
  const rect = (x0: number, y0: number, x1: number, y1: number): SolidRect => ({
    left: originX + x0,
    top: originY + y0,
    right: originX + x1,
    bottom: originY + y1,
  });

  if (tile.gatePillar) {
    const joinsNorth = isStructuralWall(getTileAt(map, tile.x, tile.y - 1));
    const joinsSouth = isStructuralWall(getTileAt(map, tile.x, tile.y + 1));
    return [
      rect(PILLAR_LEFT, joinsNorth ? 0 : top, PILLAR_RIGHT, joinsSouth ? TILE_SIZE : WALL_BOTTOM),
    ];
  }

  const { n, e, s, w } = getWallSides(map, tile.x, tile.y);
  const rects: SolidRect[] = [];
  if (n || s || (!e && !w)) {
    rects.push(rect(SPINE_LEFT, n ? 0 : top, SPINE_RIGHT, s ? TILE_SIZE : WALL_BOTTOM));
  }
  if (e || w) {
    // A corner ends at its vertical part, an open end at its end pillar.
    const inset =
      n || s ? SPINE_LEFT : isTallWallVariant(tile.wallVariant ?? 'stone_wall') ? OPEN_END_INSET : 0;
    rects.push(rect(w ? 0 : inset, top, e ? TILE_SIZE : TILE_SIZE - inset, WALL_BOTTOM));
  }
  return rects;
}

function isStructuralWall(tile: MapTile | null): boolean {
  return tile?.type === 'WALL' && isWallConnectableTile(tile);
}

/** What bodies on the floor bump into: 1 or 2 areas of a structural wall or gate pillar. */
export function getWallMovementRects(map: GraveyardMapData, tile: MapTile): readonly SolidRect[] {
  return getWallRects(map, tile, WALL_TOP);
}

/** What a bullet drawn at chest height meets: as above, with the full front face. */
export function getWallProjectileRects(map: GraveyardMapData, tile: MapTile): readonly SolidRect[] {
  return getWallRects(map, tile, FACADE_TOP);
}

function getTileRect(tx: number, ty: number): SolidRect {
  return {
    left: tx * TILE_SIZE,
    top: ty * TILE_SIZE,
    right: (tx + 1) * TILE_SIZE,
    bottom: (ty + 1) * TILE_SIZE,
  };
}

/** Everything solid that overlaps an area. Touching edges do not overlap. */
function findSolids(
  map: GraveyardMapData,
  left: number,
  top: number,
  right: number,
  bottom: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): readonly SolidRect[] {
  const found: SolidRect[] = [];
  for (let ty = Math.floor(top / TILE_SIZE); ty <= Math.floor(bottom / TILE_SIZE); ty++) {
    for (let tx = Math.floor(left / TILE_SIZE); tx <= Math.floor(right / TILE_SIZE); tx++) {
      const tile = getTileAt(map, tx, ty);
      if (isTileWalkableWithOverrides(tile, unlockedZone, unlockedZones)) {
        continue;
      }
      const rects = isThinSolid(tile) ? getWallMovementRects(map, tile) : [getTileRect(tx, ty)];
      for (const rect of rects) {
        if (rect.left < right && rect.right > left && rect.top < bottom && rect.bottom > top) {
          found.push(rect);
        }
      }
    }
  }
  return found;
}

export function isBoxWalkable(
  map: GraveyardMapData,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  return (
    findSolids(map, cx - halfW, cy - halfH, cx + halfW, cy + halfH, unlockedZone, unlockedZones)
      .length === 0
  );
}

const contains = (rects: readonly SolidRect[], x: number, y: number): boolean =>
  rects.some((r) => x > r.left && x < r.right && y > r.top && y < r.bottom);

/** Whether something travelling along the floor (bile, a line of sight, a swing) is stopped here. */
export function isPointBlockedForProjectile(
  map: GraveyardMapData,
  worldX: number,
  worldY: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  const tile = getTileAt(map, Math.floor(worldX / TILE_SIZE), Math.floor(worldY / TILE_SIZE));
  return isThinSolid(tile)
    ? contains(getWallMovementRects(map, tile), worldX, worldY)
    : doesTileBlockProjectilesWithOverrides(tile, unlockedZone, unlockedZones);
}

/** Whether a bullet drawn here is in front of something solid. Walls reach into the square above. */
export function isPointOnFacade(
  map: GraveyardMapData,
  worldX: number,
  worldY: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  const tx = Math.floor(worldX / TILE_SIZE);
  const ty = Math.floor(worldY / TILE_SIZE);
  for (const tile of [getTileAt(map, tx, ty), getTileAt(map, tx, ty + 1)]) {
    if (isThinSolid(tile) && contains(getWallProjectileRects(map, tile), worldX, worldY)) {
      return true;
    }
  }
  const tile = getTileAt(map, tx, ty);
  return (
    !isThinSolid(tile) && doesTileBlockProjectilesWithOverrides(tile, unlockedZone, unlockedZones)
  );
}

/**
 * The square a body belongs to. Beside a thin wall its centre can be inside the wall's square;
 * then it stands on the open square at its own side of the wall.
 */
export function resolveStandTile(
  map: GraveyardMapData,
  worldX: number,
  worldY: number,
): { readonly x: number; readonly y: number } {
  const x = Math.floor(worldX / TILE_SIZE);
  const y = Math.floor(worldY / TILE_SIZE);
  if (!isThinSolid(getTileAt(map, x, y))) {
    return { x, y };
  }
  const { e, w } = getWallSides(map, x, y);
  const isWestHalf = worldX - x * TILE_SIZE < TILE_SIZE / 2;
  if (isWestHalf ? w : e) {
    return { x, y };
  }
  return { x: isWestHalf ? x - 1 : x + 1, y };
}

/** Moves along one axis up to the first solid edge on the way, so no step can jump a thin wall. */
function sweep(
  map: GraveyardMapData,
  x: number,
  y: number,
  delta: number,
  isHorizontal: boolean,
  halfW: number,
  halfH: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): number {
  const start = isHorizontal ? x : y;
  const half = isHorizontal ? halfW : halfH;
  const target = start + delta;
  const [x0, x1] = isHorizontal ? [Math.min(x, target), Math.max(x, target)] : [x, x];
  const [y0, y1] = isHorizontal ? [y, y] : [Math.min(y, target), Math.max(y, target)];
  const solids = findSolids(
    map,
    x0 - halfW,
    y0 - halfH,
    x1 + halfW,
    y1 + halfH,
    unlockedZone,
    unlockedZones,
  );
  const isFree = (at: number): boolean =>
    isBoxWalkable(map, isHorizontal ? at : x, isHorizontal ? y : at, halfW, halfH, unlockedZone, unlockedZones);

  let limit = target;
  const waysOut: number[] = [];
  for (const solid of solids) {
    const near = isHorizontal ? solid.left : solid.top;
    const far = isHorizontal ? solid.right : solid.bottom;
    const isInside = near < start + half && far > start - half;
    const before = near - half - EDGE_GAP_PX;
    const after = far + half + EDGE_GAP_PX;
    if (isInside) {
      waysOut.push(before, after);
      continue;
    }
    const edge = delta > 0 ? before : after;
    limit = delta > 0 ? Math.min(limit, edge) : Math.max(limit, edge);
  }
  if (waysOut.length > 0) {
    // Already overlapping, e.g. placed there: out by the nearest side, never through the wall.
    if (isFree(target)) return target;
    const nearest = waysOut.sort((a, b) => Math.abs(a - start) - Math.abs(b - start))[0]!;
    return isFree(nearest) ? nearest : start;
  }
  return delta > 0 ? Math.max(start, limit) : Math.min(start, limit);
}

export function moveWithTileCollision(
  map: GraveyardMapData,
  x: number,
  y: number,
  dx: number,
  dy: number,
  halfW: number,
  halfH: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): Vec2 {
  const nextX =
    dx === 0 ? x : sweep(map, x, y, dx, true, halfW, halfH, unlockedZone, unlockedZones);
  const nextY =
    dy === 0 ? y : sweep(map, nextX, y, dy, false, halfW, halfH, unlockedZone, unlockedZones);
  return { x: nextX, y: nextY };
}

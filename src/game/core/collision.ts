import {
  doesTileBlockProjectiles,
  getTileAt,
  isTileWalkable,
  TILE_SIZE,
  type GraveyardMapData,
  type MapTile,
  type Vec2,
  type ZoneId,
} from '../../data';

/** Half extents of the box the Keeper collides with walls with. */
export const KEEPER_HALF_W = 18;
export const KEEPER_HALF_H = 16;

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

export function isBoxWalkable(
  map: GraveyardMapData,
  cx: number,
  cy: number,
  halfW: number,
  halfH: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  const minTx = Math.floor((cx - halfW) / TILE_SIZE);
  const maxTx = Math.floor((cx + halfW) / TILE_SIZE);
  const minTy = Math.floor((cy - halfH) / TILE_SIZE);
  const maxTy = Math.floor((cy + halfH) / TILE_SIZE);

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      const tile = getTileAt(map, tx, ty);
      if (!isTileWalkableWithOverrides(tile, unlockedZone, unlockedZones)) {
        return false;
      }
    }
  }
  return true;
}

export function isPointBlockedForProjectile(
  map: GraveyardMapData,
  worldX: number,
  worldY: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  const tx = Math.floor(worldX / TILE_SIZE);
  const ty = Math.floor(worldY / TILE_SIZE);
  const tile = getTileAt(map, tx, ty);
  return doesTileBlockProjectilesWithOverrides(tile, unlockedZone, unlockedZones);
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
  let nextX = x;
  let nextY = y;

  if (dx !== 0) {
    const tryX = nextX + dx;
    if (isBoxWalkable(map, tryX, nextY, halfW, halfH, unlockedZone, unlockedZones)) {
      nextX = tryX;
    } else {
      const tileEdge =
        dx > 0
          ? Math.floor((tryX + halfW) / TILE_SIZE) * TILE_SIZE - halfW - 0.01
          : (Math.floor((tryX - halfW) / TILE_SIZE) + 1) * TILE_SIZE + halfW + 0.01;
      if (isBoxWalkable(map, tileEdge, nextY, halfW, halfH, unlockedZone, unlockedZones)) {
        nextX = tileEdge;
      }
    }
  }

  if (dy !== 0) {
    const tryY = nextY + dy;
    if (isBoxWalkable(map, nextX, tryY, halfW, halfH, unlockedZone, unlockedZones)) {
      nextY = tryY;
    } else {
      const tileEdge =
        dy > 0
          ? Math.floor((tryY + halfH) / TILE_SIZE) * TILE_SIZE - halfH - 0.01
          : (Math.floor((tryY - halfH) / TILE_SIZE) + 1) * TILE_SIZE + halfH + 0.01;
      if (isBoxWalkable(map, nextX, tileEdge, halfW, halfH, unlockedZone, unlockedZones)) {
        nextY = tileEdge;
      }
    }
  }

  return { x: nextX, y: nextY };
}

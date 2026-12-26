import { describe, expect, it } from 'vitest';
import { createGraveyardMap, getTileAt, TILE_SIZE, type MapTile } from '../src/data';
import {
  getWallMovementRects,
  getWallProjectileRects,
  isBoxWalkable,
  isPointBlockedForProjectile,
  moveWithTileCollision,
  resolveStandTile,
} from '../src/game/core/collision';

function tileCenter(tx: number, ty: number): { x: number; y: number } {
  return {
    x: tx * TILE_SIZE + TILE_SIZE / 2,
    y: ty * TILE_SIZE + TILE_SIZE / 2,
  };
}

describe('tile-grid movement and projectile collision', () => {
  const map = createGraveyardMap();

  it('allows walking smoothly in the Chapel Courtyard', () => {
    const startX = map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
    const startY = map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
    expect(isBoxWalkable(map, startX, startY, 18, 16, 1)).toBe(true);

    const moved = moveWithTileCollision(map, startX, startY, 32, 0, 18, 16, 1);
    expect(moved.x).toBeCloseTo(startX + 32, 2);
    expect(moved.y).toBeCloseTo(startY, 2);
  });

  it('blocks entry through Zone 2 gate until unlockedZone >= 2', () => {
    const beforeGateX = 57 * TILE_SIZE + TILE_SIZE / 2;
    const gateY = 48 * TILE_SIZE + TILE_SIZE / 2;

    const blocked = moveWithTileCollision(map, beforeGateX, gateY, 64, 0, 18, 16, 1);
    expect(blocked.x).toBeLessThan(58 * TILE_SIZE);

    const passed = moveWithTileCollision(map, beforeGateX, gateY, 64, 0, 18, 16, 2);
    expect(passed.x).toBeGreaterThan(58 * TILE_SIZE);
  });

  it('lets the Keeper walk all the way behind every station but never into its base', () => {
    for (const st of map.stations) {
      const baseTopY = (st.y + st.height - 1) * TILE_SIZE;
      const backY = st.y * TILE_SIZE + TILE_SIZE / 2;
      const startX = (st.x - 0.5) * TILE_SIZE;
      const endX = (st.x + st.width + 0.5) * TILE_SIZE;

      let x = startX;
      for (let step = 0; step < 100 && x < endX; step++) {
        x = moveWithTileCollision(map, x, backY, 8, 0, 18, 16, 1).x;
      }
      expect(x, `${st.id}: crosses behind`).toBeGreaterThanOrEqual(endX);

      const middleX = (st.x + st.width / 2) * TILE_SIZE;
      let y = backY;
      for (let step = 0; step < 40; step++) {
        y = moveWithTileCollision(map, middleX, y, 0, 8, 18, 16, 1).y;
      }
      expect(y, `${st.id}: stops at the base`).toBeLessThanOrEqual(baseTopY - 16);
      expect(y, `${st.id}: reaches the base`).toBeGreaterThan(baseTopY - 17);
    }
  });

  it('slides cleanly along walls when moving diagonally', () => {
    const altar = map.stations.find((s) => s.id === 'chapel_altar');
    expect(altar).toBeDefined();

    const bottomEdgeY = (altar!.y + altar!.height) * TILE_SIZE;
    const x = altar!.x * TILE_SIZE + TILE_SIZE / 2;
    const y = bottomEdgeY + 20;
    const moved = moveWithTileCollision(map, x, y, 24, -40, 18, 16, 1);

    expect(moved.x).toBeGreaterThan(x);
    expect(moved.y).toBeGreaterThanOrEqual(bottomEdgeY + 16);
  });

  it('blocks projectiles on tall obstacles and locked gates while allowing passage over alleys, courtyard floor, plots, and unlocked gates', () => {
    const plainWall = map.tiles.find(
      (t) => t.type === 'WALL' && t.smallStructure === undefined,
    );
    const structureWall = map.tiles.find(
      (t) => t.type === 'WALL' && t.smallStructure !== undefined,
    );
    const alley = map.tiles.find((t) => t.type === 'ALLEY' && t.zoneId === 1);
    const station = map.stations[0];
    const plot = map.plots[0];

    expect(plainWall).toBeDefined();
    expect(structureWall).toBeDefined();
    expect(alley).toBeDefined();
    expect(station).toBeDefined();
    expect(plot).toBeDefined();

    const plainWallPt = tileCenter(plainWall!.x, plainWall!.y);
    const structureWallPt = tileCenter(structureWall!.x, structureWall!.y);
    const chapelBuildingPt = tileCenter(map.chapelBuilding.x, map.chapelBuilding.y);
    const stationPt = tileCenter(station!.x, station!.y + station!.height - 1);
    const gateZ2Pt = tileCenter(58, 48);
    const alleyPt = tileCenter(alley!.x, alley!.y);
    const spawnPt = tileCenter(map.spawnTile.x, map.spawnTile.y);
    const plotPt = tileCenter(plot!.x, plot!.y);

    // Blocked (true)
    expect(isPointBlockedForProjectile(map, plainWallPt.x, plainWallPt.y, 1)).toBe(true);
    expect(isPointBlockedForProjectile(map, structureWallPt.x, structureWallPt.y, 1)).toBe(true);
    expect(isPointBlockedForProjectile(map, chapelBuildingPt.x, chapelBuildingPt.y, 1)).toBe(true);
    expect(isPointBlockedForProjectile(map, stationPt.x, stationPt.y, 1)).toBe(true);
    expect(isPointBlockedForProjectile(map, gateZ2Pt.x, gateZ2Pt.y, 1)).toBe(true);

    // Allowed (false)
    expect(isPointBlockedForProjectile(map, alleyPt.x, alleyPt.y, 1)).toBe(false);
    expect(isPointBlockedForProjectile(map, spawnPt.x, spawnPt.y, 1)).toBe(false);
    expect(isPointBlockedForProjectile(map, plotPt.x, plotPt.y, 1)).toBe(false);
    expect(isPointBlockedForProjectile(map, gateZ2Pt.x, gateZ2Pt.y, 2)).toBe(false);
  });
});

describe('walls are solid where they are drawn', () => {
  const map = createGraveyardMap();
  const local = (tile: MapTile, rects: ReturnType<typeof getWallMovementRects>) =>
    rects.map((r) => [
      r.left - tile.x * TILE_SIZE,
      r.top - tile.y * TILE_SIZE,
      r.right - tile.x * TILE_SIZE,
      r.bottom - tile.y * TILE_SIZE,
    ]);
  const at = (x: number, y: number) => getTileAt(map, x, y)!;

  it('uses the slim spine, the low base, both at a corner, and the pillar', () => {
    const move = (x: number, y: number) => local(at(x, y), getWallMovementRects(map, at(x, y)));
    expect(move(37, 44)).toEqual([[23, 0, 41, 64]]); // north-south
    expect(move(42, 39)).toEqual([[0, 16, 64, 62]]); // east-west
    expect(move(37, 56)).toEqual([[23, 0, 41, 64], [23, 16, 64, 62]]); // north, east and south
    expect(move(37, 47)).toEqual([[20, 0, 44, 62]]); // upper pillar of the west gate
    expect(move(37, 49)).toEqual([[20, 16, 44, 64]]); // lower pillar
    expect(local(at(42, 39), getWallProjectileRects(map, at(42, 39)))).toEqual([[0, -14, 64, 62]]);
  });

  it('is never solid outside the square of a wall', () => {
    for (const tile of map.tiles) {
      if (tile.type !== 'WALL' || tile.smallStructure) continue;
      for (const [left, top, right, bottom] of local(tile, getWallMovementRects(map, tile))) {
        expect(Math.min(left!, top!)).toBeGreaterThanOrEqual(0);
        expect(Math.max(right!, bottom!)).toBeLessThanOrEqual(TILE_SIZE);
      }
    }
  });

  it('cannot be jumped by one very long step, also diagonally', () => {
    const y = 44.5 * TILE_SIZE;
    const wallX = 37 * TILE_SIZE;
    for (const dy of [-150, 0, 150]) {
      expect(moveWithTileCollision(map, wallX + 90, y, -300, dy, 16, 16, 1).x).toBeGreaterThan(wallX + 41 + 15);
      expect(moveWithTileCollision(map, wallX - 40, y, 300, dy, 16, 16, 1).x).toBeLessThan(wallX + 23 - 15);
    }
  });

  it('lets a body that starts inside a wall out by the nearest side only', () => {
    const x = 42.5 * TILE_SIZE;
    const wallY = 39 * TILE_SIZE;
    expect(moveWithTileCollision(map, x, wallY + 14, 0, -1, 16, 16, 1).y).toBeCloseTo(wallY, 1);
    expect(moveWithTileCollision(map, x, wallY + 14, 0, 1, 16, 16, 1).y).toBeCloseTo(wallY, 1);
    expect(moveWithTileCollision(map, x, wallY + 60, 0, -1, 16, 16, 1).y).toBeCloseTo(wallY + 78, 1);
  });

  it('counts a body beside a thin wall as standing on its own side', () => {
    const y = 44.5 * TILE_SIZE;
    expect(resolveStandTile(map, 37 * TILE_SIZE + 6, y)).toEqual({ x: 36, y: 44 });
    expect(resolveStandTile(map, 37 * TILE_SIZE + 59, y)).toEqual({ x: 38, y: 44 });
    expect(resolveStandTile(map, 38 * TILE_SIZE + 5, y)).toEqual({ x: 38, y: 44 });
  });

  it('has no gap into a locked Zone, even for a body smaller than any real one', () => {
    const STEP = 8;
    const HALF = 12;
    const size = (map.width * TILE_SIZE) / STEP;
    const seen = new Uint8Array(size * size);
    const start = (Math.floor((map.spawnTile.y + 0.5) * TILE_SIZE / STEP)) * size +
      Math.floor(((map.spawnTile.x + 0.5) * TILE_SIZE) / STEP);
    const queue = [start];
    seen[start] = 1;
    const wrong = new Set<string>();
    for (let head = 0; head < queue.length; head++) {
      const gx = queue[head]! % size;
      const gy = Math.floor(queue[head]! / size);
      const stand = resolveStandTile(map, gx * STEP, gy * STEP);
      const tile = getTileAt(map, stand.x, stand.y);
      const isOpen = tile?.type === 'ALLEY' || tile?.type === 'GATE' || tile?.type === 'VOID';
      if (tile === null || (isOpen && tile.zoneId !== 1)) wrong.add(`${stand.x},${stand.y}`);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const next = (gy + dy) * size + gx + dx;
        if (seen[next] || !isBoxWalkable(map, (gx + dx) * STEP, (gy + dy) * STEP, HALF, HALF, 1)) continue;
        seen[next] = 1;
        queue.push(next);
      }
    }
    expect(queue.length).toBeGreaterThan(10_000);
    expect([...wrong]).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { createGraveyardMap, TILE_SIZE } from '../src/data';
import {
  isBoxWalkable,
  isPointBlockedForProjectile,
  moveWithTileCollision,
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

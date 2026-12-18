import { describe, expect, it } from 'vitest';
import { createGraveyardMap, TILE_SIZE } from '../src/data';
import { isBoxWalkable, moveWithTileCollision } from '../src/game/core/collision';

describe('tile-grid movement collision', () => {
  const map = createGraveyardMap();

  it('allows walking smoothly in the Chapel Courtyard', () => {
    const startX = map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
    const startY = map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
    expect(isBoxWalkable(map, startX, startY, 18, 16, 1)).toBe(true);

    const moved = moveWithTileCollision(map, startX, startY, 32, 0, 18, 16, 1);
    expect(moved.x).toBeCloseTo(startX + 32, 2);
    expect(moved.y).toBeCloseTo(startY, 2);
  });

  it('blocks entry through Section 2 gate until unlockedSection >= 2', () => {
    const beforeGateX = 57 * TILE_SIZE + TILE_SIZE / 2;
    const gateY = 48 * TILE_SIZE + TILE_SIZE / 2;

    const blocked = moveWithTileCollision(map, beforeGateX, gateY, 64, 0, 18, 16, 1);
    expect(blocked.x).toBeLessThan(58 * TILE_SIZE);

    const passed = moveWithTileCollision(map, beforeGateX, gateY, 64, 0, 18, 16, 2);
    expect(passed.x).toBeGreaterThan(58 * TILE_SIZE);
  });

  it('slides cleanly along walls when moving diagonally', () => {
    const x = 47 * TILE_SIZE + TILE_SIZE / 2;
    const y = 52 * TILE_SIZE + 20;
    const moved = moveWithTileCollision(map, x, y, 24, -40, 18, 16, 1);

    expect(moved.x).toBeGreaterThan(x);
    expect(moved.y).toBeGreaterThanOrEqual(52 * TILE_SIZE + 16);
  });
});

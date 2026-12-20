import { describe, expect, it } from 'vitest';
import { createGraveyardMap, getTileAt, TILE_SIZE, type ZoneId } from '../src/data';
import {
  computeFlowField,
  computeSeparationVector,
  findSpawnStandTile,
  FLOW_FIELD_UNREACHABLE,
  sampleFlowDirection,
} from '../src/game/core/flowField';

function tileCenter(tx: number, ty: number): { x: number; y: number } {
  return {
    x: (tx + 0.5) * TILE_SIZE,
    y: (ty + 0.5) * TILE_SIZE,
  };
}

describe('BFS flow-field pathfinding & separation', () => {
  const map = createGraveyardMap();

  it('computes shortest paths around Chapel walls and Zone 1 maze walls', () => {
    const field = computeFlowField(map, map.spawnTile.x, map.spawnTile.y, 1);

    const spawnIdx = map.spawnTile.y * map.width + map.spawnTile.x;
    expect(field.distances[spawnIdx]).toBe(0);

    // Behind the north edge of the Chapel building (row 41) must still be reachable around the building
    const behindChapelIdx = 41 * map.width + 48;
    expect(field.distances[behindChapelIdx]).toBeGreaterThan(0);

    // Solid chapel building tile itself stays unreachable
    const chapelIdx = map.chapelBuilding.y * map.width + map.chapelBuilding.x;
    expect(field.distances[chapelIdx]).toBe(FLOW_FIELD_UNREACHABLE);

    // Zone 1 alley tiles reach the courtyard spawn
    const zone1Alley = map.tiles.find((t) => t.type === 'ALLEY' && t.zoneId === 1);
    expect(zone1Alley).toBeDefined();
    const alleyIdx = zone1Alley!.y * map.width + zone1Alley!.x;
    expect(field.distances[alleyIdx]).toBeGreaterThan(0);
  });

  it('blocks BFS through locked Zone 2 gates and allows unlocked Zone 2 gates while keeping gate pillars solid', () => {
    const zone2Alley = map.tiles.find((t) => t.type === 'ALLEY' && t.zoneId === 2);
    expect(zone2Alley).toBeDefined();
    const z2Idx = zone2Alley!.y * map.width + zone2Alley!.x;

    // Locked (only Zone 1)
    const lockedField = computeFlowField(map, map.spawnTile.x, map.spawnTile.y, 1);
    expect(lockedField.distances[z2Idx]).toBe(FLOW_FIELD_UNREACHABLE);
    expect(lockedField.distances[48 * map.width + 58]).toBe(FLOW_FIELD_UNREACHABLE);

    // Unlocked via unlockedZone = 2
    const unlockedField = computeFlowField(map, map.spawnTile.x, map.spawnTile.y, 2);
    expect(unlockedField.distances[48 * map.width + 58]).toBeGreaterThan(0);
    expect(unlockedField.distances[z2Idx]).toBeGreaterThan(0);

    // Vertical gate pillars (58,47) and (58,49) remain permanently blocked
    expect(unlockedField.distances[47 * map.width + 58]).toBe(FLOW_FIELD_UNREACHABLE);
    expect(unlockedField.distances[49 * map.width + 58]).toBe(FLOW_FIELD_UNREACHABLE);

    // Unlocked via explicit unlockedZones override set
    const customUnlocked = new Set<ZoneId>([1, 2]);
    const overrideField = computeFlowField(
      map,
      map.spawnTile.x,
      map.spawnTile.y,
      1,
      customUnlocked,
    );
    expect(overrideField.distances[48 * map.width + 58]).toBeGreaterThan(0);
    expect(overrideField.distances[z2Idx]).toBeGreaterThan(0);
    expect(overrideField.distances[47 * map.width + 58]).toBe(FLOW_FIELD_UNREACHABLE);
  });

  it('finds a walkable nearest seed when target tile is non-walkable', () => {
    // Chapel building interior/corner adjacent to walkable floor
    const field = computeFlowField(map, map.chapelBuilding.x, map.chapelBuilding.y, 1);
    const seedIdx = field.targetTileY * map.width + field.targetTileX;
    expect(field.distances[seedIdx]).toBe(0);
    expect(getTileAt(map, field.targetTileX, field.targetTileY)?.type).toBe('CHAPEL_FLOOR');
  });

  it('steers smoothly toward lower-distance corridors, never cuts wall corners, and steps off PLOT tiles', () => {
    const target = tileCenter(map.spawnTile.x, map.spawnTile.y);
    const field = computeFlowField(map, map.spawnTile.x, map.spawnTile.y, 1);

    // Check from a real Zone 1 grave plot (distances[idx] === -1)
    const plot = map.plots.find((p) => p.zoneId === 1);
    expect(plot).toBeDefined();
    const plotPos = tileCenter(plot!.x, plot!.y);
    const offPlotDir = sampleFlowDirection(
      field,
      map,
      plotPos.x,
      plotPos.y,
      target.x,
      target.y,
      1,
    );
    expect(Math.hypot(offPlotDir.x, offPlotDir.y)).toBeCloseTo(1, 3);

    // Verify no diagonal corner cutting: sample every walkable tile next to a wall
    for (const tile of map.tiles) {
      if (tile.type !== 'ALLEY' && tile.type !== 'CHAPEL_FLOOR') {
        continue;
      }
      const dist = field.distances[tile.y * map.width + tile.x]!;
      if (dist <= 0) {
        continue;
      }
      const pos = tileCenter(tile.x, tile.y);
      const dir = sampleFlowDirection(field, map, pos.x, pos.y, target.x, target.y, 1);
      expect(Math.hypot(dir.x, dir.y)).toBeCloseTo(1, 3);

      // Step one half-tile along dominant axes; if moving diagonally, both adjacent cardinals must be walkable
      if (Math.abs(dir.x) > 0.2 && Math.abs(dir.y) > 0.2) {
        const sx = dir.x > 0 ? 1 : -1;
        const sy = dir.y > 0 ? 1 : -1;
        const adjX = getTileAt(map, tile.x + sx, tile.y);
        const adjY = getTileAt(map, tile.x, tile.y + sy);
        const adjXOk = adjX !== null && (adjX.type === 'ALLEY' || adjX.type === 'CHAPEL_FLOOR' || (adjX.type === 'GATE' && !adjX.gatePillar && adjX.zoneId === 1));
        const adjYOk = adjY !== null && (adjY.type === 'ALLEY' || adjY.type === 'CHAPEL_FLOOR' || (adjY.type === 'GATE' && !adjY.gatePillar && adjY.zoneId === 1));
        expect(adjXOk && adjYOk).toBe(true);
      }
    }
  });

  it('findSpawnStandTile returns a valid walkable neighbor for Zone 1 plots', () => {
    const z1Plots = map.plots.filter((p) => p.zoneId === 1);
    expect(z1Plots.length).toBeGreaterThan(0);

    for (const plot of z1Plots) {
      const stand = findSpawnStandTile(map, plot.x, plot.y, 1);
      const standTile = getTileAt(map, stand.x, stand.y);
      expect(standTile).not.toBeNull();
      expect(standTile!.type === 'ALLEY' || standTile!.type === 'CHAPEL_FLOOR').toBe(true);
      const manhattan = Math.abs(stand.x - plot.x) + Math.abs(stand.y - plot.y);
      expect(manhattan).toBe(1);
    }
  });

  it('computeSeparationVector pushes overlapping bodies apart and returns zero when separated', () => {
    const body = { id: 1, x: 100, y: 100, radius: 16 };
    const closeOther = { id: 2, x: 112, y: 100, radius: 16 };
    const farOther = { id: 3, x: 200, y: 200, radius: 16 };

    const push = computeSeparationVector(body, [body, closeOther, farOther]);
    expect(push.x).toBeLessThan(0);
    expect(push.y).toBeCloseTo(0, 5);

    const noPush = computeSeparationVector(body, [body, farOther]);
    expect(noPush.x).toBe(0);
    expect(noPush.y).toBe(0);

    // Exact overlap still resolves deterministically
    const exactOverlap = { id: 4, x: 100, y: 100, radius: 16 };
    const splitPush = computeSeparationVector(body, [exactOverlap]);
    expect(Math.hypot(splitPush.x, splitPush.y)).toBeGreaterThan(0);
  });

  it('computes the full 96x96 flow field in under 50ms', () => {
    const start = performance.now();
    const field = computeFlowField(map, map.spawnTile.x, map.spawnTile.y, 5);
    const elapsedMs = performance.now() - start;

    expect(field.distances.length).toBe(map.width * map.height);
    expect(elapsedMs).toBeLessThan(50);
  });
});

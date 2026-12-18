import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  getTileAt,
  isTileWalkable,
  type GraveyardMapData,
  type SectionId,
} from '../src/data';

function collectReachableWalkableTiles(
  map: GraveyardMapData,
  unlockedSection: SectionId,
): Set<string> {
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[map.spawnTile.x, map.spawnTile.y]];
  visited.add(`${map.spawnTile.x},${map.spawnTile.y}`);

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (!cur) break;
    const [cx, cy] = cur;
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const tile = getTileAt(map, nx, ny);
      if (isTileWalkable(tile, unlockedSection)) {
        visited.add(key);
        queue.push([nx, ny]);
      }
    }
  }
  return visited;
}

function isAdjacentToAny(
  x: number,
  y: number,
  reachable: Set<string>,
): boolean {
  return (
    reachable.has(`${x + 1},${y}`) ||
    reachable.has(`${x - 1},${y}`) ||
    reachable.has(`${x},${y + 1}`) ||
    reachable.has(`${x},${y - 1}`)
  );
}

describe('hand-crafted radial graveyard map (96x96)', () => {
  const map = createGraveyardMap();

  it('places a large 8x6 central Chapel building and 5 multi-square daytime stations', () => {
    expect(map.chapelBuilding).toEqual({ x: 44, y: 44, width: 8, height: 6 });

    for (let dy = 0; dy < map.chapelBuilding.height; dy++) {
      for (let dx = 0; dx < map.chapelBuilding.width; dx++) {
        const tile = getTileAt(map, map.chapelBuilding.x + dx, map.chapelBuilding.y + dy);
        expect(tile?.type).toBe('CHAPEL_BUILDING');
      }
    }

    expect(map.stations).toHaveLength(5);
    for (const st of map.stations) {
      expect(st.width * st.height).toBeGreaterThanOrEqual(4);
      for (let dy = 0; dy < st.height; dy++) {
        for (let dx = 0; dx < st.width; dx++) {
          const tile = getTileAt(map, st.x + dx, st.y + dy);
          expect(tile?.type).toBe('STATION');
          expect(tile?.stationId).toBe(st.id);
        }
      }
    }
  });

  it('places exact plot counts (10 / 15 / 20 / 25 / 30 = 100) with unique ids', () => {
    expect(map.plots).toHaveLength(100);
    const ids = new Set(map.plots.map((p) => p.plotId));
    expect(ids.size).toBe(100);

    const counts = [1, 2, 3, 4, 5].map(
      (sec) => map.plots.filter((p) => p.sectionId === sec).length,
    );
    expect(counts).toEqual([10, 15, 20, 25, 30]);

    for (const plot of map.plots) {
      const tile = getTileAt(map, plot.x, plot.y);
      expect(tile?.type).toBe('PLOT');
      expect(tile?.sectionId).toBe(plot.sectionId);
    }
  });

  it('keeps Section 1 spacious enough to exceed a single 1280x720 viewport', () => {
    const s1Alleys = map.tiles.filter((t) => t.type === 'ALLEY' && t.sectionId === 1);
    const xs = s1Alleys.map((t) => t.x);
    const ys = s1Alleys.map((t) => t.y);
    const spanX = Math.max(...xs) - Math.min(...xs) + 1;
    const spanY = Math.max(...ys) - Math.min(...ys) + 1;

    expect(spanX).toBeGreaterThan(20);
    expect(spanY).toBeGreaterThan(14);
  });

  it('places environmental trees and boulders only on non-walkable VOID/WALL tiles', () => {
    expect(map.envProps.length).toBeGreaterThan(20);
    for (const prop of map.envProps) {
      const tile = getTileAt(map, prop.x, prop.y);
      expect(tile?.type === 'VOID' || tile?.type === 'WALL').toBe(true);
    }
  });

  it('gates sections 2-5 at start and reaches all 100 plots when all 5 sections unlock', () => {
    const spawn = getTileAt(map, map.spawnTile.x, map.spawnTile.y);
    expect(isTileWalkable(spawn, 1)).toBe(true);

    const reachableS1 = collectReachableWalkableTiles(map, 1);
    for (const plot of map.plots) {
      const adjacent = isAdjacentToAny(plot.x, plot.y, reachableS1);
      if (plot.sectionId === 1) {
        expect(adjacent).toBe(true);
      } else {
        expect(adjacent).toBe(false);
      }
    }

    const reachableAll = collectReachableWalkableTiles(map, 5);
    for (const plot of map.plots) {
      expect(isAdjacentToAny(plot.x, plot.y, reachableAll)).toBe(true);
    }
  });
});

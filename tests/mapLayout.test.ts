import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  doesTileBlockProjectiles,
  getTileAt,
  isTileWalkable,
  ZONES,
  type GraveyardMapData,
  type ZoneId,
} from '../src/data';

const ORTHO_DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const ALL_ZONE_IDS: readonly ZoneId[] = [1, 2, 3, 4, 5];

function collectReachableWalkableTiles(
  map: GraveyardMapData,
  unlockedZone: ZoneId,
): Set<string> {
  const visited = new Set<string>();
  const queue: Array<[number, number]> = [[map.spawnTile.x, map.spawnTile.y]];
  visited.add(`${map.spawnTile.x},${map.spawnTile.y}`);

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (!cur) break;
    const [cx, cy] = cur;
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = cx + dx;
      const ny = cy + dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      const tile = getTileAt(map, nx, ny);
      if (isTileWalkable(tile, unlockedZone)) {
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

  it('builds a deterministic 96x96 map layout', () => {
    expect(map.width).toBe(96);
    expect(map.height).toBe(96);
    expect(map.tiles).toHaveLength(96 * 96);
    expect(createGraveyardMap()).toEqual(map);
  });

  it('places a large 8x6 central Chapel building and 5 multi-square daytime stations', () => {
    expect(map.chapelBuilding).toEqual({ x: 44, y: 42, width: 8, height: 6 });
    expect(map.spawnTile).toEqual({ x: 48, y: 51 });

    for (let dy = 0; dy < map.chapelBuilding.height; dy++) {
      for (let dx = 0; dx < map.chapelBuilding.width; dx++) {
        const tile = getTileAt(map, map.chapelBuilding.x + dx, map.chapelBuilding.y + dy);
        expect(tile?.type).toBe('CHAPEL_BUILDING');
      }
    }

    expect(map.stations).toHaveLength(5);
    const chapelAltar = map.stations.find((s) => s.id === 'chapel_altar');
    expect(chapelAltar).toMatchObject({ x: 43, y: 52, width: 2, height: 2 });
    // Chapel doors are along y=47 (chapelBuilding.y + chapelBuilding.height - 1); at least 4 clear rows before altar
    expect(chapelAltar!.y - (map.chapelBuilding.y + map.chapelBuilding.height)).toBeGreaterThanOrEqual(4);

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

    expect(map.courtyardLanterns).toHaveLength(6);
    for (const lantern of map.courtyardLanterns) {
      expect(getTileAt(map, lantern.x, lantern.y)?.type).toBe('CHAPEL_FLOOR');
    }
  });

  it('places exact plot counts (10 / 15 / 20 / 25 / 30 = 100) with unique ids', () => {
    expect(map.plots).toHaveLength(100);
    const ids = new Set(map.plots.map((p) => p.plotId));
    expect(ids.size).toBe(100);

    const counts = ALL_ZONE_IDS.map(
      (zoneId) => map.plots.filter((p) => p.zoneId === zoneId).length,
    );
    expect(counts).toEqual([10, 15, 20, 25, 30]);

    for (const plot of map.plots) {
      const tile = getTileAt(map, plot.x, plot.y);
      expect(tile?.type).toBe('PLOT');
      expect(tile?.zoneId).toBe(plot.zoneId);
      expect(tile?.plotId).toBe(plot.plotId);
    }
  });

  it('keeps Zone 1 spacious enough to exceed a single 1280x720 viewport', () => {
    const z1Alleys = map.tiles.filter((t) => t.type === 'ALLEY' && t.zoneId === 1);
    const xs = z1Alleys.map((t) => t.x);
    const ys = z1Alleys.map((t) => t.y);
    const spanX = Math.max(...xs) - Math.min(...xs) + 1;
    const spanY = Math.max(...ys) - Math.min(...ys) + 1;

    expect(spanX).toBeGreaterThan(20);
    expect(spanY).toBeGreaterThan(14);
  });

  it('enforces progressive BFS reachability for every unlockedZone 1..5', () => {
    const spawn = getTileAt(map, map.spawnTile.x, map.spawnTile.y);
    expect(isTileWalkable(spawn, 1)).toBe(true);

    for (const unlockedZone of ALL_ZONE_IDS) {
      const reachable = collectReachableWalkableTiles(map, unlockedZone);
      let reachableUnlockedPlots = 0;
      let reachableLockedPlots = 0;

      for (const plot of map.plots) {
        const adjacent = isAdjacentToAny(plot.x, plot.y, reachable);
        if (plot.zoneId <= unlockedZone) {
          expect(adjacent).toBe(true);
          if (adjacent) reachableUnlockedPlots += 1;
        } else {
          expect(adjacent).toBe(false);
          if (adjacent) reachableLockedPlots += 1;
        }
      }

      const expectedUnlockedCount = ZONES[unlockedZone - 1]?.cumulativePlots ?? 0;
      expect(reachableUnlockedPlots).toBe(expectedUnlockedCount);
      expect(reachableLockedPlots).toBe(0);
    }
  });

  it('maintains ~50% obstacle density (WALL + PLOT) in every zone interior', () => {
    for (const zoneId of ALL_ZONE_IDS) {
      const zoneTiles = map.tiles.filter((t) => t.zoneId === zoneId && t.type !== 'GATE');
      expect(zoneTiles.length).toBeGreaterThan(0);

      const obstacleCount = zoneTiles.filter(
        (t) => t.type === 'WALL' || t.type === 'PLOT',
      ).length;
      const ratio = obstacleCount / zoneTiles.length;

      expect(ratio).toBeGreaterThanOrEqual(0.42);
      expect(ratio).toBeLessThanOrEqual(0.58);
    }
  });

  it('uses one single consistent wallVariant per Zone with themed 1x1 smallStructures and stone_wall Courtyard perimeter', () => {
    for (const zoneId of ALL_ZONE_IDS) {
      const zoneDef = ZONES[zoneId - 1];
      expect(zoneDef).toBeDefined();
      const theme = zoneDef!.theme;

      const structuralZoneWalls = map.tiles.filter(
        (t) => t.zoneId === zoneId && t.type === 'WALL' && !t.smallStructure,
      );
      expect(structuralZoneWalls.length).toBeGreaterThan(0);

      for (const wall of structuralZoneWalls) {
        expect(wall.wallVariant).toBe(theme.wallVariant);
      }

      const structureTiles = map.tiles.filter(
        (t) => t.zoneId === zoneId && t.type === 'WALL' && t.smallStructure !== undefined,
      );
      expect(structureTiles.length).toBeGreaterThan(0);
      for (const monument of structureTiles) {
        expect(theme.smallStructures).toContain(monument.smallStructure);
      }
    }

    // Chapel Courtyard perimeter walls (x 37..58, y 39..56) must consistently be stone_wall
    let courtyardPerimeterWallCount = 0;
    for (let y = 39; y <= 56; y++) {
      for (let x = 37; x <= 58; x++) {
        const onPerimeter = x === 37 || x === 58 || y === 39 || y === 56;
        if (!onPerimeter) continue;
        const tile = getTileAt(map, x, y);
        if (tile?.type === 'WALL') {
          expect(tile.wallVariant).toBe('stone_wall');
          courtyardPerimeterWallCount += 1;
        }
      }
    }
    expect(courtyardPerimeterWallCount).toBeGreaterThan(0);
  });

  it('includes both path and dirt alleys, walkable floorDecals, and dead-end alcoves in every zone', () => {
    for (const tile of map.tiles) {
      if (tile.floorDecal !== undefined) {
        expect(tile.type).toBe('ALLEY');
        expect(isTileWalkable(tile, 5)).toBe(true);
      }
    }

    for (const zoneId of ALL_ZONE_IDS) {
      const zoneAlleys = map.tiles.filter((t) => t.type === 'ALLEY' && t.zoneId === zoneId);
      const pathAlleys = zoneAlleys.filter((t) => t.floorKind === 'path');
      const dirtAlleys = zoneAlleys.filter((t) => t.floorKind === 'dirt');
      const decalAlleys = zoneAlleys.filter((t) => t.floorDecal !== undefined);

      expect(pathAlleys.length).toBeGreaterThan(0);
      expect(dirtAlleys.length).toBeGreaterThan(0);
      expect(decalAlleys.length).toBeGreaterThan(0);

      let deadEndAlcoves = 0;
      for (const alley of zoneAlleys) {
        let walkableNeighbors = 0;
        for (const [dx, dy] of ORTHO_DIRS) {
          const neighbor = getTileAt(map, alley.x + dx, alley.y + dy);
          if (isTileWalkable(neighbor, 5)) {
            walkableNeighbors += 1;
          }
        }
        if (walkableNeighbors === 1) {
          deadEndAlcoves += 1;
        }
      }

      expect(deadEndAlcoves).toBeGreaterThan(0);
    }
  });

  it('evaluates projectile blocking correctly across tile types and gate states', () => {
    const plainWall = map.tiles.find(
      (t) => t.type === 'WALL' && t.smallStructure === undefined,
    );
    const structureWall = map.tiles.find(
      (t) => t.type === 'WALL' && t.smallStructure !== undefined,
    );
    const chapelBuilding = getTileAt(map, map.chapelBuilding.x, map.chapelBuilding.y);
    const stationTile = getTileAt(map, map.stations[0]!.x, map.stations[0]!.y);
    const gateZ2 = getTileAt(map, 58, 48);
    const alleyTile = map.tiles.find((t) => t.type === 'ALLEY' && t.zoneId === 1);
    const chapelFloor = getTileAt(map, map.spawnTile.x, map.spawnTile.y);
    const plotTile = getTileAt(map, map.plots[0]!.x, map.plots[0]!.y);

    expect(plainWall).toBeDefined();
    expect(structureWall).toBeDefined();
    expect(chapelBuilding?.type).toBe('CHAPEL_BUILDING');
    expect(stationTile?.type).toBe('STATION');
    expect(gateZ2?.type).toBe('GATE');
    expect(alleyTile).toBeDefined();
    expect(chapelFloor?.type).toBe('CHAPEL_FLOOR');
    expect(plotTile?.type).toBe('PLOT');

    // Blocking tiles
    expect(doesTileBlockProjectiles(null, 1)).toBe(true);
    expect(doesTileBlockProjectiles(plainWall ?? null, 1)).toBe(true);
    expect(doesTileBlockProjectiles(structureWall ?? null, 1)).toBe(true);
    expect(doesTileBlockProjectiles(chapelBuilding, 1)).toBe(true);
    expect(doesTileBlockProjectiles(stationTile, 1)).toBe(true);
    expect(doesTileBlockProjectiles(gateZ2, 1)).toBe(true);

    // Non-blocking tiles
    expect(doesTileBlockProjectiles(alleyTile ?? null, 1)).toBe(false);
    expect(doesTileBlockProjectiles(chapelFloor, 1)).toBe(false);
    expect(doesTileBlockProjectiles(plotTile, 1)).toBe(false);
    expect(doesTileBlockProjectiles(gateZ2, 2)).toBe(false);
  });

  it('never places envProps on walkable tiles, plots, gates, or smallStructure tiles', () => {
    expect(map.envProps.length).toBeGreaterThan(20);
    for (const prop of map.envProps) {
      const tile = getTileAt(map, prop.x, prop.y);
      expect(tile).not.toBeNull();
      expect(tile?.type === 'VOID' || tile?.type === 'WALL').toBe(true);
      expect(isTileWalkable(tile, 5)).toBe(false);
      expect(tile?.type).not.toBe('PLOT');
      expect(tile?.type).not.toBe('GATE');
      expect(tile?.smallStructure).toBeUndefined();
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  doesTileBlockProjectiles,
  getTileAt,
  isTileWalkable,
  ZONE_PLANS,
  ZONES,
  type GraveyardMapData,
  type MapTile,
  type PlotPlacement,
  type ZoneId,
} from '../src/data';
import { findSpawnStandTile } from '../src/game/core/flowField';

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

/** Every square covered by a grave. */
const plotCells = (plot: PlotPlacement): Array<readonly [number, number]> =>
  Array.from({ length: plot.width * plot.height }, (_, i) => [
    plot.x + (i % plot.width),
    plot.y + Math.floor(i / plot.width),
  ]);
const plotTouches = (plot: PlotPlacement, tiles: Set<string>): boolean =>
  plotCells(plot).some(([x, y]) => isAdjacentToAny(x, y, tiles));

const isStructuralWallTile = (tile: MapTile | null): boolean =>
  tile !== null && tile.type === 'WALL' && !tile.smallStructure;

/**
 * True when a grave or monument at (x, y) would read as a missing piece of wall: it sits between
 * two walls (2 tiles away on both sides) that do not both run across its line. Monuments are
 * stricter, as they are wall-sized stone: not even a single wall end may point straight at them.
 */
function isAlignedWithWall(
  tileAt: (x: number, y: number) => MapTile | null,
  x: number,
  y: number,
): boolean {
  const wall = (wx: number, wy: number): boolean => isStructuralWallTile(tileAt(wx, wy));
  return (
    [
      [1, 0],
      [0, 1],
    ] as const
  ).some(([dx, dy]) => {
    const isMonument = tileAt(x, y)?.smallStructure !== undefined;
    const sides = [-1, 1].map((dir) => {
      const wx = x + dx * 2 * dir;
      const wy = y + dy * 2 * dir;
      const before = wall(wx + dy, wy + dx);
      const after = wall(wx - dy, wy - dx);
      return {
        wall: wall(wx, wy),
        pointsHere: wall(wx, wy) && !before && !after && wall(wx + dx * dir, wy + dy * dir),
        runsAcross: before && after,
      };
    });
    return (
      (isMonument && sides.some((side) => side.pointsHere)) ||
      (sides.every((side) => side.wall) && !sides.every((side) => side.runsAcross))
    );
  });
}

/** Obstacle share (walls, graves, monuments) allowed in each Zone; later Zones are tighter. */
const DENSITY_RANGE: Record<ZoneId, readonly [number, number]> = {
  1: [0.18, 0.24],
  2: [0.18, 0.24],
  3: [0.2, 0.26],
  4: [0.22, 0.28],
  5: [0.24, 0.3],
};
const MIN_MONUMENTS: Record<ZoneId, number> = { 1: 3, 2: 8, 3: 8, 4: 8, 5: 8 };

describe('hand-crafted radial graveyard map (96x96)', () => {
  const map = createGraveyardMap();

  it('covers every plot tile with exactly one grave, mostly 1x2 with some 2x2 in every Zone', () => {
    for (const zoneId of ALL_ZONE_IDS) {
      const sizes = map.plots.filter((p) => p.zoneId === zoneId).map((p) => `${p.width}x${p.height}`);
      const long = sizes.filter((size) => size === '1x2').length;
      const large = sizes.filter((size) => size === '2x2').length;
      expect(long + large).toBe(sizes.length);
      expect(large).toBeGreaterThan(0);
      expect(long).toBeGreaterThan(large);
    }
    const cells = map.plots.flatMap((p) => plotCells(p).map(([x, y]) => `${x},${y},${p.plotId}`));
    const tiles = map.tiles.filter((t) => t.type === 'PLOT').map((t) => `${t.x},${t.y},${t.plotId}`);
    expect(cells.sort()).toEqual(tiles.sort());
  });

  it('runs avenues right up to section walls, with no strip of grass in between', () => {
    const strips: string[] = [];
    for (const t of map.tiles) {
      if (t.type !== 'ALLEY' || t.floorKind !== 'dirt') continue;
      for (const [dx, dy] of ORTHO_DIRS) {
        const before = getTileAt(map, t.x - dx, t.y - dy);
        const after = getTileAt(map, t.x + dx, t.y + dy) ?? null;
        if (before?.type === 'ALLEY' && before.floorKind === 'path' && isStructuralWallTile(after)) {
          strips.push(`(${t.x},${t.y})`);
        }
      }
    }
    expect(strips).toEqual([]);
  });

  it('builds a deterministic 96x96 map layout', () => {
    expect(map.width).toBe(96);
    expect(map.height).toBe(96);
    expect(map.tiles).toHaveLength(96 * 96);
    expect(createGraveyardMap()).toEqual(map);
  });

  it('places an 8x4 central Chapel building with walkable north back-floor, 5 multi-square daytime stations, symmetric Courtyard lanterns, and 2x1 centered South Gate', () => {
    expect(map.chapelBuilding).toEqual({ x: 44, y: 44, width: 8, height: 4 });
    expect(map.spawnTile).toEqual({ x: 48, y: 51 });

    // Rows y=42 and y=43 across x=44..51 behind the Chapel must be walkable CHAPEL_FLOOR
    for (let y = 42; y <= 43; y++) {
      for (let x = 44; x <= 51; x++) {
        const backTile = getTileAt(map, x, y);
        expect(backTile?.type, `(${x},${y})`).toBe('CHAPEL_FLOOR');
        expect(isTileWalkable(backTile, 1), `(${x},${y})`).toBe(true);
      }
    }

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
          // Only the front row is the solid base; the row behind is roof and can be walked behind
          const isBase = dy === st.height - 1;
          expect(tile?.type).toBe(isBase ? 'STATION' : 'CHAPEL_FLOOR');
          expect(isTileWalkable(tile, 1)).toBe(!isBase);
          expect(tile?.stationId).toBe(st.id);
        }
      }
    }

    // 6 lanterns aligned symmetrically along x = 45 & x = 50 (centered on x = 48.0)
    expect(map.courtyardLanterns).toEqual([
      { x: 45, y: 40 },
      { x: 50, y: 40 },
      { x: 45, y: 48 },
      { x: 50, y: 48 },
      { x: 45, y: 55 },
      { x: 50, y: 55 },
    ]);
    for (const lantern of map.courtyardLanterns) {
      expect(getTileAt(map, lantern.x, lantern.y)?.type).toBe('CHAPEL_FLOOR');
    }

    // South Courtyard Zone 3 Gate is centered 2x1 at (47..48, 56), flanked by stone_wall at (46, 56) & (49, 56)
    expect(getTileAt(map, 46, 56)?.type).toBe('WALL');
    expect(getTileAt(map, 46, 56)?.wallVariant).toBe('stone_wall');
    expect(getTileAt(map, 47, 56)?.type).toBe('GATE');
    expect(getTileAt(map, 47, 56)?.zoneId).toBe(3);
    expect(getTileAt(map, 48, 56)?.type).toBe('GATE');
    expect(getTileAt(map, 48, 56)?.zoneId).toBe(3);
    expect(getTileAt(map, 49, 56)?.type).toBe('WALL');
    expect(getTileAt(map, 49, 56)?.wallVariant).toBe('stone_wall');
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
        const adjacent = plotTouches(plot, reachable);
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

  it('keeps every grave at least 3 tiles from avenues and 2 tiles from the Zone edge', () => {
    for (const plot of map.plots) {
      const where = `${plot.plotId} at (${plot.x}, ${plot.y})`;
      for (let dy = -2; dy <= plot.height + 1; dy++) {
        for (let dx = -2; dx <= plot.width + 1; dx++) {
          const near = getTileAt(map, plot.x + dx, plot.y + dy);
          expect(near?.type, where).not.toBe('GATE');
          expect(near?.type === 'ALLEY' && near.floorKind === 'path', where).toBe(false);
          if (dx >= -1 && dx <= plot.width && dy >= -1 && dy <= plot.height) {
            expect(near?.zoneId, where).toBe(plot.zoneId);
          }
        }
      }
    }
  });

  it('lines every grave up with another grave or a monument in its row or column', () => {
    const items = map.tiles.filter((t) => t.type === 'PLOT' || t.smallStructure);
    for (const plot of map.plots) {
      const aligned = items.some(
        (t) =>
          t.plotId !== plot.plotId &&
          plotCells(plot).some(([x, y]) => {
            const dx = Math.abs(t.x - x);
            const dy = Math.abs(t.y - y);
            return (dx === 0 && dy >= 2 && dy <= 5) || (dy === 0 && dx >= 2 && dx <= 5);
          }),
      );
      expect(aligned, `${plot.plotId} at (${plot.x}, ${plot.y})`).toBe(true);
    }
  });

  it('keeps every grave and monument free-standing, never part of a wall line', () => {
    const tileAt = (x: number, y: number) => getTileAt(map, x, y) ?? null;
    const items = map.tiles.filter((t) => t.type === 'PLOT' || t.smallStructure);
    expect(items.length).toBeGreaterThan(100);
    for (const t of items) {
      const where = `${t.plotId ?? t.smallStructure} at (${t.x}, ${t.y})`;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const samePlot = t.plotId && tileAt(t.x + dx, t.y + dy)?.plotId === t.plotId;
          if ((dx !== 0 || dy !== 0) && !samePlot) {
            expect(tileAt(t.x + dx, t.y + dy)?.type, where).toBe('ALLEY');
          }
        }
      }
      expect(isAlignedWithWall(tileAt, t.x, t.y), where).toBe(false);
    }
  });

  it('detects graves and monuments that would read as a missing piece of wall', () => {
    // '#' wall, 'o' monument, 'P' grave; the item under test is at (2, 2)
    const aligned = (rows: string[]): boolean =>
      isAlignedWithWall(
        (x, y) => {
          const c = rows[y]?.[x];
          if (c === undefined) return null;
          return {
            x,
            y,
            type: c === '.' ? 'ALLEY' : c === 'P' ? 'PLOT' : 'WALL',
            ...(c === 'o' ? { smallStructure: 'obelisk' } : {}),
          } as MapTile;
        },
        2,
        2,
      );
    expect(aligned(['.....', '.....', '#.P.#', '.....', '.....'])).toBe(true);
    expect(aligned(['......', '......', '..o.##', '......', '......'])).toBe(true);
    expect(aligned(['......', '......', '..P.##', '......', '......'])).toBe(false);
    expect(aligned(['#...#', '#...#', '#.o.#', '#...#', '#...#'])).toBe(false);
  });

  it('keeps monuments at least 3 tiles apart so they never form evenly spaced rows', () => {
    const monuments = map.tiles.filter((t) => t.smallStructure && t.zoneId !== undefined);
    for (const a of monuments) {
      for (const b of monuments) {
        if (a === b || a.zoneId !== b.zoneId) continue;
        expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(3);
      }
    }
    for (const zoneId of ALL_ZONE_IDS) {
      expect(monuments.filter((t) => t.zoneId === zoneId).length).toBeGreaterThanOrEqual(
        MIN_MONUMENTS[zoneId],
      );
    }
  });

  it('keeps vertical gate pillar tiles solid and the middle tile passable once unlocked', () => {
    for (const [x, zone] of [
      [58, 2],
      [37, 4],
    ] as const) {
      for (const y of [47, 49]) {
        expect(isTileWalkable(getTileAt(map, x, y), 5)).toBe(false);
        expect(doesTileBlockProjectiles(getTileAt(map, x, y), 5)).toBe(true);
      }
      expect(isTileWalkable(getTileAt(map, x, 48), zone)).toBe(true);
      expect(isTileWalkable(getTileAt(map, x, 48), (zone - 1) as ZoneId)).toBe(false);
      expect(doesTileBlockProjectiles(getTileAt(map, x, 48), zone)).toBe(false);
    }
    expect(map.tiles.filter((t) => t.gatePillar)).toHaveLength(4);
  });

  it('keeps the obstacle density of every zone inside its range', () => {
    for (const zoneId of ALL_ZONE_IDS) {
      const zoneTiles = map.tiles.filter((t) => t.zoneId === zoneId && t.type !== 'GATE');
      expect(zoneTiles.length).toBeGreaterThan(0);

      const obstacleCount = zoneTiles.filter(
        (t) => t.type === 'WALL' || t.type === 'PLOT',
      ).length;
      const ratio = obstacleCount / zoneTiles.length;

      const [min, max] = DENSITY_RANGE[zoneId];
      expect(ratio, `zone ${zoneId}`).toBeGreaterThanOrEqual(min);
      expect(ratio, `zone ${zoneId}`).toBeLessThanOrEqual(max);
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

  it('includes both path and dirt alleys and walkable floorDecals in every zone', () => {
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
    const stationTile = getTileAt(
      map,
      map.stations[0]!.x,
      map.stations[0]!.y + map.stations[0]!.height - 1,
    );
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

  it('never lets two structural walls of different wallVariant run parallel side by side for 2+ tiles', () => {
    const isStructural = (x: number, y: number) => {
      const t = getTileAt(map, x, y);
      return t?.type === 'WALL' && !t.smallStructure;
    };
    const differs = (x: number, y: number, dx: number, dy: number) =>
      isStructural(x, y) &&
      isStructural(x + dx, y + dy) &&
      getTileAt(map, x, y)!.wallVariant !== getTileAt(map, x + dx, y + dy)!.wallVariant;

    const violations: string[] = [];
    // [across-axis step, along-axis step]: horizontal runs compare vertical neighbors and vice versa
    for (const [dx, dy, ax, ay] of [
      [0, 1, 1, 0],
      [1, 0, 0, 1],
    ] as const) {
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          if (differs(x, y, dx, dy) && differs(x + ax, y + ay, dx, dy)) {
            violations.push(`(${x},${y})${ax ? 'H' : 'V'}`);
          }
        }
      }
    }
    expect(violations).toEqual([]);
  });

  it('keeps 1x1 monuments as open ground whose floorKind never forms an isolated cobble patch', () => {
    const monuments = map.tiles.filter((t) => t.type === 'WALL' && t.smallStructure);
    expect(monuments.length).toBeGreaterThan(0);

    for (const monument of monuments) {
      expect(monument.floorKind === 'path' || monument.floorKind === 'dirt').toBe(true);
      if (monument.floorKind === 'path') {
        let pathAlleys = 0;
        let dirtAlleys = 0;
        for (const [dx, dy] of ORTHO_DIRS) {
          const n = getTileAt(map, monument.x + dx, monument.y + dy);
          if (n?.type === 'ALLEY') {
            if (n.floorKind === 'path') pathAlleys += 1;
            else dirtAlleys += 1;
          }
        }
        expect(pathAlleys).toBeGreaterThanOrEqual(2);
        expect(dirtAlleys).toBe(0);
      }
    }
  });

  it('never lets a wall inside a Zone touch a wall of another variant (no false gaps)', () => {
    for (const wall of map.tiles) {
      if (wall.type !== 'WALL' || wall.smallStructure || wall.zoneId === undefined) continue;
      for (const [dx, dy] of ORTHO_DIRS) {
        const n = getTileAt(map, wall.x + dx, wall.y + dy);
        if (n?.type !== 'WALL' || n.smallStructure) continue;
        expect(n.wallVariant, `(${wall.x}, ${wall.y})`).toBe(wall.wallVariant);
      }
    }
  });

  it('never blocks a diagonal step between two obstacles that only touch at their corners', () => {
    const open = (x: number, y: number) => isTileWalkable(getTileAt(map, x, y), 5);
    const inZone = (x: number, y: number) => getTileAt(map, x, y)?.zoneId !== undefined;
    const pinches: string[] = [];
    for (let y = 0; y < map.height - 1; y++) {
      for (let x = 0; x < map.width - 1; x++) {
        const down = open(x, y) && open(x + 1, y + 1);
        const up = open(x + 1, y) && open(x, y + 1);
        if (!inZone(x, y) && !inZone(x + 1, y)) continue;
        if (
          (down && !open(x + 1, y) && !open(x, y + 1)) ||
          (up && !open(x, y) && !open(x + 1, y + 1))
        ) {
          pinches.push(`(${x},${y})`);
        }
      }
    }
    expect(pinches).toEqual([]);
  });

  it('keeps every grave reachable after closing off any single opening (no one-way traps)', () => {
    // Opening = a run of walkable tiles with a wall at both ends, at most 2 tiles wide
    const wall = (x: number, y: number) => {
      const t = getTileAt(map, x, y);
      return t?.type === 'WALL' && !t.smallStructure;
    };
    const open = (x: number, y: number) => getTileAt(map, x, y)?.type === 'ALLEY';
    const openings: string[][] = [];
    for (const t of map.tiles) {
      if (t.type !== 'ALLEY' || t.zoneId === undefined) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]] as const) {
        if (!wall(t.x - dx, t.y - dy)) continue;
        for (const width of [1, 2]) {
          const run = Array.from({ length: width }, (_, i) => [t.x + dx * i, t.y + dy * i] as const);
          if (run.every(([x, y]) => open(x, y)) && wall(t.x + dx * width, t.y + dy * width)) {
            openings.push(run.map(([x, y]) => `${x},${y}`));
          }
        }
      }
    }
    expect(openings.length).toBeGreaterThan(50);

    for (const closed of openings) {
      const blocked = new Set(closed);
      const seen = new Set<string>([`${map.spawnTile.x},${map.spawnTile.y}`]);
      const queue: Array<readonly [number, number]> = [[map.spawnTile.x, map.spawnTile.y]];
      for (const [cx, cy] of queue) {
        for (const [dx, dy] of ORTHO_DIRS) {
          const key = `${cx + dx},${cy + dy}`;
          if (seen.has(key) || blocked.has(key)) continue;
          if (!isTileWalkable(getTileAt(map, cx + dx, cy + dy), 5)) continue;
          seen.add(key);
          queue.push([cx + dx, cy + dy]);
        }
      }
      for (const plot of map.plots) {
        expect(plotTouches(plot, seen), `${plot.plotId} behind ${closed.join(' ')}`).toBe(true);
      }
    }
  });

  it('keeps avenues at least 2 tiles wide', () => {
    const paved = (x: number, y: number) => {
      const t = getTileAt(map, x, y);
      return t !== null && isTileWalkable(t, 5) && (t.floorKind === 'path' || t.type === 'CHAPEL_FLOOR');
    };
    for (const t of map.tiles) {
      if (t.type !== 'ALLEY' || t.floorKind !== 'path') continue;
      const wide = [-1, 0].some((ox) =>
        [-1, 0].some((oy) =>
          [0, 1].every((dx) => [0, 1].every((dy) => paved(t.x + ox + dx, t.y + oy + dy))),
        ),
      );
      expect(wide, `(${t.x}, ${t.y})`).toBe(true);
    }
  });

  it('draws every zone plan as a full rectangle', () => {
    for (const plan of ZONE_PLANS) {
      for (const area of plan.areas) {
        for (const row of area.rows) expect(row.length).toBe(area.rows[0]!.length);
      }
    }
  });

  it('never contains a solid 2x2 block of WALL/PLOT tiles anywhere (every wall is one tile thick)', () => {
    const isObstacle = (x: number, y: number) => {
      const t = getTileAt(map, x, y);
      return t?.type === 'WALL' || t?.type === 'PLOT';
    };
    const blocks: string[] = [];
    for (let y = 0; y < map.height - 1; y++) {
      for (let x = 0; x < map.width - 1; x++) {
        const plotId = getTileAt(map, x, y)?.plotId;
        if (plotId && getTileAt(map, x + 1, y + 1)?.plotId === plotId) continue; // one 2x2 grave
        if (isObstacle(x, y) && isObstacle(x + 1, y) && isObstacle(x, y + 1) && isObstacle(x + 1, y + 1)) {
          blocks.push(`(${x},${y})`);
        }
      }
    }
    expect(blocks).toEqual([]);
  });

  it('keeps all walkable ground of every zone in one 4-connected region with every plot touching it', () => {
    for (const zoneId of ALL_ZONE_IDS) {
      const alleys = map.tiles.filter((t) => t.zoneId === zoneId && t.type === 'ALLEY');
      expect(alleys.length).toBeGreaterThan(0);
      const keys = new Set(alleys.map((t) => `${t.x},${t.y}`));
      const seen = new Set<string>([`${alleys[0]!.x},${alleys[0]!.y}`]);
      const queue = [alleys[0]!];
      while (queue.length > 0) {
        const cur = queue.pop()!;
        for (const [dx, dy] of ORTHO_DIRS) {
          const key = `${cur.x + dx},${cur.y + dy}`;
          if (keys.has(key) && !seen.has(key)) {
            seen.add(key);
            queue.push(getTileAt(map, cur.x + dx, cur.y + dy)!);
          }
        }
      }
      expect(seen.size).toBe(alleys.length);
    }

    for (const plot of map.plots) {
      const touches = ORTHO_DIRS.some(([dx, dy]) => {
        const n = getTileAt(map, plot.x + dx, plot.y + dy);
        return n?.type === 'ALLEY' || n?.type === 'GATE';
      });
      expect(touches, plot.plotId).toBe(true);
    }
  });

  it('avoids large open fields: no fully open 4x4 of non-avenue (dirt) ground in any zone', () => {
    const isOpenDirt = (x: number, y: number) => {
      const t = getTileAt(map, x, y);
      return t?.type === 'ALLEY' && t.floorKind === 'dirt';
    };
    for (let y = 0; y < map.height - 3; y++) {
      for (let x = 0; x < map.width - 3; x++) {
        let open = true;
        for (let j = 0; j < 4 && open; j++) {
          for (let i = 0; i < 4; i++) {
            if (!isOpenDirt(x + i, y + j)) {
              open = false;
              break;
            }
          }
        }
        expect(open, `open 4x4 at (${x},${y})`).toBe(false);
      }
    }
  });
});

describe('zombies rising from multi-square graves', () => {
  it('stand on open ground beside the whole grave, never inside it', () => {
    const map = createGraveyardMap();
    for (const plot of map.plots) {
      const stand = findSpawnStandTile(map, plot.x, plot.y, 5, undefined, plot.width, plot.height);
      expect(stand, plot.plotId).toEqual({ x: plot.x, y: plot.y + plot.height });
      expect(getTileAt(map, stand.x, stand.y)?.type).toBe('ALLEY');
    }
  });
});

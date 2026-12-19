import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  getTileAt,
  type GraveyardMapData,
  type MapTile,
} from '../src/data';
import {
  computePathBlobIndex,
  computePathBlobMask,
  COURTYARD_MEDALLION,
  getCourtyardCosmetic,
  getCourtyardEdgeDirections,
  getCourtyardThresholdDirection,
  getCourtyardWalkwayMask,
  isCourtyardMedallionTile,
  isCourtyardWalkwayTile,
  isStonePathTile,
  resolveWallSplitUnderlay,
  WALKWAY_BIT_E,
  WALKWAY_BIT_N,
  WALKWAY_BIT_S,
  WALKWAY_BIT_W,
} from '../src/game/core/groundTransitions';
import {
  WALL_BIT_E,
  WALL_BIT_N,
  WALL_BIT_NE,
  WALL_BIT_NW,
  WALL_BIT_S,
  WALL_BIT_SE,
  WALL_BIT_W,
  WALL_BLOB_MASK_TO_INDEX,
} from '../src/game/core/wallAutoTile';

/**
 * Builds a minimal synthetic GraveyardMapData from an ASCII grid:
 * - 'P' = ALLEY (floorKind: 'path')
 * - 'G' = GATE (zone 2, floorKind: 'path')
 * - 'F' = CHAPEL_FLOOR
 * - '.' = ALLEY (floorKind: 'dirt')
 * - '#' = WALL (floorKind: 'dirt')
 * - 'V' = VOID
 */
function makePathGridMap(rows: readonly string[]): GraveyardMapData {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const tiles: MapTile[] = [];

  for (let y = 0; y < height; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < width; x++) {
      const ch = row[x] ?? '.';
      if (ch === 'P') {
        tiles.push({ x, y, type: 'ALLEY', floorKind: 'path' });
      } else if (ch === 'G') {
        tiles.push({ x, y, type: 'GATE', zoneId: 2, floorKind: 'path' });
      } else if (ch === 'F') {
        tiles.push({ x, y, type: 'CHAPEL_FLOOR' });
      } else if (ch === '#') {
        tiles.push({ x, y, type: 'WALL', wallVariant: 'stone_wall', floorKind: 'dirt' });
      } else if (ch === 'V') {
        tiles.push({ x, y, type: 'VOID' });
      } else {
        tiles.push({ x, y, type: 'ALLEY', floorKind: 'dirt' });
      }
    }
  }

  return {
    width,
    height,
    tiles,
    chapelBuilding: { x: 0, y: 0, width: 0, height: 0 },
    stations: [],
    plots: [],
    spawnTile: { x: 0, y: 0 },
    courtyardLanterns: [],
    envProps: [],
  };
}

describe('47-tile Wall-Flush Path-to-Dirt Blob Auto-Tiling', () => {
  it('classifies stone path tiles accurately', () => {
    expect(isStonePathTile(null)).toBe(false);
    expect(isStonePathTile({ x: 0, y: 0, type: 'VOID' })).toBe(false);
    expect(isStonePathTile({ x: 0, y: 0, type: 'ALLEY', floorKind: 'dirt' })).toBe(false);
    expect(isStonePathTile({ x: 0, y: 0, type: 'PLOT', floorKind: 'dirt' })).toBe(false);
    expect(isStonePathTile({ x: 0, y: 0, type: 'WALL', floorKind: 'dirt' })).toBe(false);
    expect(isStonePathTile({ x: 0, y: 0, type: 'WALL' })).toBe(false);

    expect(isStonePathTile({ x: 0, y: 0, type: 'CHAPEL_FLOOR' })).toBe(true);
    expect(isStonePathTile({ x: 0, y: 0, type: 'CHAPEL_BUILDING' })).toBe(true);
    expect(isStonePathTile({ x: 0, y: 0, type: 'STATION', stationId: 'blacksmith' })).toBe(true);
    expect(isStonePathTile({ x: 0, y: 0, type: 'ALLEY', floorKind: 'path' })).toBe(true);
    expect(isStonePathTile({ x: 0, y: 0, type: 'GATE', zoneId: 2, floorKind: 'path' })).toBe(true);
    expect(isStonePathTile({ x: 0, y: 0, type: 'WALL', floorKind: 'path' })).toBe(true);
  });

  it('computes exact masks and 0..46 indices for isolated, straight, L-corner, T-junction, and interior path tiles', () => {
    const isolated = makePathGridMap([
      '...',
      '.P.',
      '...',
    ]);
    expect(computePathBlobMask(isolated, 1, 1)).toBe(0);
    expect(computePathBlobIndex(isolated, 1, 1)).toBe(0);

    const straightHoriz = makePathGridMap([
      '...',
      'PPP',
      '...',
    ]);
    expect(computePathBlobMask(straightHoriz, 1, 1)).toBe(WALL_BIT_E | WALL_BIT_W);
    expect(computePathBlobIndex(straightHoriz, 1, 1)).toBe(
      WALL_BLOB_MASK_TO_INDEX.get(WALL_BIT_E | WALL_BIT_W),
    );

    const straightVert = makePathGridMap([
      '.P.',
      '.P.',
      '.P.',
    ]);
    expect(computePathBlobMask(straightVert, 1, 1)).toBe(WALL_BIT_N | WALL_BIT_S);
    expect(computePathBlobIndex(straightVert, 1, 1)).toBe(
      WALL_BLOB_MASK_TO_INDEX.get(WALL_BIT_N | WALL_BIT_S),
    );

    const lCorner = makePathGridMap([
      '....',
      '.PP.',
      '.P..',
      '....',
    ]);
    expect(computePathBlobMask(lCorner, 1, 1)).toBe(WALL_BIT_E | WALL_BIT_S);
    expect(computePathBlobIndex(lCorner, 1, 1)).toBe(
      WALL_BLOB_MASK_TO_INDEX.get(WALL_BIT_E | WALL_BIT_S),
    );

    const filledCorner = makePathGridMap([
      '....',
      '.PP.',
      '.PP.',
      '....',
    ]);
    expect(computePathBlobMask(filledCorner, 1, 1)).toBe(
      WALL_BIT_E | WALL_BIT_S | WALL_BIT_SE,
    );

    const tJunction = makePathGridMap([
      '.P.',
      'PPP',
      '...',
    ]);
    expect(computePathBlobMask(tJunction, 1, 1)).toBe(
      WALL_BIT_N | WALL_BIT_E | WALL_BIT_W,
    );
    expect(computePathBlobIndex(tJunction, 1, 1)).toBe(
      WALL_BLOB_MASK_TO_INDEX.get(WALL_BIT_N | WALL_BIT_E | WALL_BIT_W),
    );

    const diagonalsOnly = makePathGridMap([
      'P.P',
      '.P.',
      'P.P',
    ]);
    expect(computePathBlobMask(diagonalsOnly, 1, 1)).toBe(0);
    expect(computePathBlobIndex(diagonalsOnly, 1, 1)).toBe(0);

    const interior = makePathGridMap([
      'PPP',
      'PGF',
      'PPP',
    ]);
    expect(computePathBlobMask(interior, 1, 1)).toBe(255);
    expect(computePathBlobIndex(interior, 1, 1)).toBe(46);
  });

  it('connects cobblestone paths flush into adjacent WALL tiles while feathering organically into dirt', () => {
    // Vertical cobblestone path running flush against an eastern wall and bordering dirt to the west
    const alongEastWall = makePathGridMap([
      '.P#',
      '.P#',
      '.P#',
    ]);
    const eastWallMask = computePathBlobMask(alongEastWall, 1, 1);
    expect(eastWallMask).toBe(
      WALL_BIT_N | WALL_BIT_NE | WALL_BIT_E | WALL_BIT_SE | WALL_BIT_S,
    );
    expect(WALL_BLOB_MASK_TO_INDEX.has(eastWallMask)).toBe(true);

    // Horizontal cobblestone path sandwiched between north/south walls -> completely flush (full interior 255)
    const walledCorridor = makePathGridMap([
      '###',
      'PPP',
      '###',
    ]);
    expect(computePathBlobMask(walledCorridor, 1, 1)).toBe(255);
    expect(computePathBlobIndex(walledCorridor, 1, 1)).toBe(46);

    // Path tucked into NW wall corner while bordering dirt on E and S -> flush N/W/NW, feathered E/S
    const nwWallCorner = makePathGridMap([
      '###',
      '#P.',
      '#..',
    ]);
    expect(computePathBlobMask(nwWallCorner, 1, 1)).toBe(
      WALL_BIT_N | WALL_BIT_W | WALL_BIT_NW,
    );

    // Path bordering VOID still feathers organically (VOID is not wall or stone path)
    const alongVoid = makePathGridMap([
      'VP.',
      'VP.',
      'VP.',
    ]);
    expect(computePathBlobMask(alongVoid, 1, 1)).toBe(WALL_BIT_N | WALL_BIT_S);
  });

  it('produces mixed edge, corner, and interior path blob frames across Zones 1-5 in createGraveyardMap()', () => {
    const map = createGraveyardMap();
    const seenIndicesByZone = new Map<number, Set<number>>();
    let interiorCount = 0;
    let edgeOrCornerCount = 0;

    for (const tile of map.tiles) {
      if (tile.zoneId === undefined || tile.floorKind !== 'path' || tile.type !== 'ALLEY') {
        continue;
      }
      const mask = computePathBlobMask(map, tile.x, tile.y);
      const index = computePathBlobIndex(map, tile.x, tile.y);

      expect(WALL_BLOB_MASK_TO_INDEX.has(mask)).toBe(true);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThanOrEqual(46);

      let zoneSet = seenIndicesByZone.get(tile.zoneId);
      if (!zoneSet) {
        zoneSet = new Set<number>();
        seenIndicesByZone.set(tile.zoneId, zoneSet);
      }
      zoneSet.add(index);

      if (index === 46) {
        interiorCount += 1;
      } else {
        edgeOrCornerCount += 1;
      }
    }

    for (const zoneId of [1, 2, 3, 4, 5]) {
      const zoneIndices = seenIndicesByZone.get(zoneId);
      expect(zoneIndices).toBeDefined();
      expect(zoneIndices!.size).toBeGreaterThanOrEqual(4);
    }
    expect(interiorCount).toBeGreaterThan(0);
    expect(edgeOrCornerCount).toBeGreaterThan(0);
  });
});

describe('Courtyard Threshold & Edge Overlays (All 4 Gateways)', () => {
  it('resolves exact outward threshold directions and courtyard edge rims across N/E/S/W gateways', () => {
    const map = createGraveyardMap();

    // North Zone 1 Archway: (46..49, 39) -> threshold 0 (North); Courtyard rim (46..49, 40) -> edge [0]
    for (let x = 46; x <= 49; x++) {
      expect(getCourtyardThresholdDirection(map, x, 39)).toBe(0);
      expect(getCourtyardEdgeDirections(map, x, 40)).toEqual([0]);
    }

    // East Zone 2 Gate: (58, 47..49) -> threshold 1 (East); Courtyard rim (57, 47..49) -> edge [1]
    for (let y = 47; y <= 49; y++) {
      expect(getCourtyardThresholdDirection(map, 58, y)).toBe(1);
      expect(getCourtyardEdgeDirections(map, 57, y)).toEqual([1]);
    }

    // South Zone 3 Gate: (47..49, 56) -> threshold 2 (South); Courtyard rim (47..49, 55) -> edge [2]
    for (let x = 47; x <= 49; x++) {
      expect(getCourtyardThresholdDirection(map, x, 56)).toBe(2);
      expect(getCourtyardEdgeDirections(map, x, 55)).toEqual([2]);
    }

    // West Zone 4 Gate: (37, 47..49) -> threshold 3 (West); Courtyard rim (38, 47..49) -> edge [3]
    for (let y = 47; y <= 49; y++) {
      expect(getCourtyardThresholdDirection(map, 37, y)).toBe(3);
      expect(getCourtyardEdgeDirections(map, 38, y)).toEqual([3]);
    }

    // Non-gateway perimeter walls & deep courtyard/zone interior tiles return null / []
    expect(getCourtyardThresholdDirection(map, 45, 39)).toBeNull();
    expect(getCourtyardThresholdDirection(map, 48, 51)).toBeNull();
    expect(getCourtyardThresholdDirection(map, 47, 38)).toBeNull();
    expect(getCourtyardEdgeDirections(map, 45, 40)).toEqual([]);
    expect(getCourtyardEdgeDirections(map, 48, 51)).toEqual([]);
    expect(getCourtyardEdgeDirections(map, 47, 39)).toEqual([]);
  });
});

describe('Split Neighbor-Floor Wall Underlays (resolveWallSplitUnderlay)', () => {
  it('splits vertical, horizontal, corner, interior, and outer perimeter walls into exact per-side floor quadrants', () => {
    // 1. Vertical Courtyard/Zone wall: CHAPEL_FLOOR left, path right -> ZERO turf
    const verticalSplit = makePathGridMap([
      'F#P',
      'F#P',
      'F#P',
    ]);
    expect(resolveWallSplitUnderlay(verticalSplit, 1, 1)).toEqual({
      topLeft: 'chapel',
      bottomLeft: 'chapel',
      topRight: 'path',
      bottomRight: 'path',
    });

    // 2. Horizontal Courtyard/Zone wall: dirt north, CHAPEL_FLOOR south -> ZERO turf
    const horizontalSplit = makePathGridMap([
      '...',
      '###',
      'FFF',
    ]);
    expect(resolveWallSplitUnderlay(horizontalSplit, 1, 1)).toEqual({
      topLeft: 'dirt',
      topRight: 'dirt',
      bottomLeft: 'chapel',
      bottomRight: 'chapel',
    });

    // 3. Courtyard NE corner wall: SW=chapel, N=dirt, E=path, NE=dirt, W=wall, S=wall
    const cornerSplit = makePathGridMap([
      '...',
      '##P',
      'F#P',
    ]);
    expect(resolveWallSplitUnderlay(cornerSplit, 1, 1)).toEqual({
      topLeft: 'dirt',
      topRight: 'dirt',
      bottomLeft: 'chapel',
      bottomRight: 'path',
    });

    // 4. Outer perimeter wall: VOID (turf) west, dirt east
    const outerPerimeter = makePathGridMap([
      'V#.',
      'V#.',
      'V#.',
    ]);
    expect(resolveWallSplitUnderlay(outerPerimeter, 1, 1)).toEqual({
      topLeft: 'turf',
      bottomLeft: 'turf',
      topRight: 'dirt',
      bottomRight: 'dirt',
    });

    // 5. Interior Zone wall separating path (north) from dirt (south)
    const interiorSplit = makePathGridMap([
      'PPP',
      '###',
      '...',
    ]);
    expect(resolveWallSplitUnderlay(interiorSplit, 1, 1)).toEqual({
      topLeft: 'path',
      topRight: 'path',
      bottomLeft: 'dirt',
      bottomRight: 'dirt',
    });
  });

  it('produces zero turf bleed along the real Courtyard East wall and clean turf/dirt split on outer walls in createGraveyardMap()', () => {
    const map = createGraveyardMap();

    // Courtyard East wall (58, 44): West is CHAPEL_FLOOR, East is Zone 2 cobblestone path
    const eastCourtyardWall = resolveWallSplitUnderlay(map, 58, 44);
    expect(eastCourtyardWall).toEqual({
      topLeft: 'chapel',
      bottomLeft: 'chapel',
      topRight: 'path',
      bottomRight: 'path',
    });

    // Outer perimeter wall with VOID on one side and playable dirt/path on the opposite side
    const outerWallWithVoidAndAlley = map.tiles.find((t) => {
      if (t.type !== 'WALL') return false;
      const west = getTileAt(map, t.x - 1, t.y);
      const east = getTileAt(map, t.x + 1, t.y);
      const north = getTileAt(map, t.x, t.y - 1);
      const south = getTileAt(map, t.x, t.y + 1);
      return (
        west?.type === 'VOID' &&
        east?.type === 'ALLEY' &&
        east.floorKind === 'dirt' &&
        north?.type === 'WALL' &&
        south?.type === 'WALL'
      );
    });
    expect(outerWallWithVoidAndAlley).toBeDefined();
    expect(
      resolveWallSplitUnderlay(map, outerWallWithVoidAndAlley!.x, outerWallWithVoidAndAlley!.y),
    ).toEqual({
      topLeft: 'turf',
      bottomLeft: 'turf',
      topRight: 'dirt',
      bottomRight: 'dirt',
    });
  });
});

describe('Spacious Chapel Courtyard Walkways, Medallion & Sanctuary Cosmetics', () => {
  it('places COURTYARD_MEDALLION at (47..49, 50..52) centered on spawnTile (48, 51) and chapel_altar at (43..44, 52..53) with >= 4 rows clearance from Chapel doors', () => {
    const map = createGraveyardMap();

    expect(COURTYARD_MEDALLION).toEqual({ x: 47, y: 50, sizeTiles: 3 });
    expect(map.spawnTile).toEqual({ x: 48, y: 51 });
    expect(COURTYARD_MEDALLION.x + 1).toBe(map.spawnTile.x);
    expect(COURTYARD_MEDALLION.y + 1).toBe(map.spawnTile.y);

    const chapelAltar = map.stations.find((s) => s.id === 'chapel_altar');
    expect(chapelAltar).toBeDefined();
    expect(chapelAltar).toMatchObject({ x: 43, y: 52, width: 2, height: 2 });

    const chapelSouthEdgeY = map.chapelBuilding.y + map.chapelBuilding.height - 1;
    expect(chapelSouthEdgeY).toBe(47);
    // Rows 48, 49, 50, 51 between Chapel doors (y=47) and Chapel Altar (y=52) = 4 full clear rows
    expect(chapelAltar!.y - chapelSouthEdgeY - 1).toBeGreaterThanOrEqual(4);

    for (let dy = 0; dy < COURTYARD_MEDALLION.sizeTiles; dy++) {
      for (let dx = 0; dx < COURTYARD_MEDALLION.sizeTiles; dx++) {
        const x = COURTYARD_MEDALLION.x + dx;
        const y = COURTYARD_MEDALLION.y + dy;
        const tile = getTileAt(map, x, y);

        expect(isCourtyardMedallionTile(x, y)).toBe(true);
        expect(tile?.type).toBe('CHAPEL_FLOOR');
        expect(isCourtyardWalkwayTile(x, y)).toBe(false);
        expect(getCourtyardWalkwayMask(x, y)).toBeNull();
      }
    }

    // Grand Apron connects flush north into Chapel front doors (y=47, x=47..49)
    for (let x = 47; x <= 49; x++) {
      expect(isCourtyardWalkwayTile(x, 48)).toBe(true);
      const mask = getCourtyardWalkwayMask(x, 48);
      expect(mask).not.toBeNull();
      expect((mask! & WALKWAY_BIT_N) !== 0).toBe(true);
    }
  });

  it('connects all 5 daytime stations and aligns walkways flush with all 4 Courtyard Zone gateways without overlaps', () => {
    const map = createGraveyardMap();
    const orthoDirs: ReadonlyArray<readonly [number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    const lanternKeys = new Set(map.courtyardLanterns.map((l) => `${l.x},${l.y}`));

    let walkwayCount = 0;
    for (const tile of map.tiles) {
      if (isCourtyardWalkwayTile(tile.x, tile.y)) {
        walkwayCount += 1;
        expect(tile.type).toBe('CHAPEL_FLOOR');
        expect(isCourtyardMedallionTile(tile.x, tile.y)).toBe(false);
        expect(lanternKeys.has(`${tile.x},${tile.y}`)).toBe(false);

        const mask = getCourtyardWalkwayMask(tile.x, tile.y);
        expect(mask).not.toBeNull();
        expect(mask!).toBeGreaterThanOrEqual(1);
        expect(mask!).toBeLessThanOrEqual(15);
      } else {
        expect(getCourtyardWalkwayMask(tile.x, tile.y)).toBeNull();
      }
    }
    expect(walkwayCount).toBeGreaterThan(0);

    // Every one of the 5 daytime stations must be orthogonally adjacent to at least one walkway tile
    expect(map.stations).toHaveLength(5);
    for (const station of map.stations) {
      let adjacentWalkwayFound = false;
      for (let dy = 0; dy < station.height; dy++) {
        for (let dx = 0; dx < station.width; dx++) {
          const sx = station.x + dx;
          const sy = station.y + dy;
          expect(isCourtyardWalkwayTile(sx, sy)).toBe(false);
          for (const [ox, oy] of orthoDirs) {
            if (isCourtyardWalkwayTile(sx + ox, sy + oy)) {
              adjacentWalkwayFound = true;
            }
          }
        }
      }
      expect(adjacentWalkwayFound, `Station ${station.id} should touch a courtyard walkway`).toBe(
        true,
      );
    }

    // Every single tile of all 4 Courtyard Zone exits must align flush with a walkway tile with matching exit bit set
    const courtyardExits: ReadonlyArray<{
      name: string;
      tiles: ReadonlyArray<readonly [number, number]>;
      expectedBitFromWalkway: number;
      stepToWalkway: readonly [number, number];
    }> = [
      {
        name: 'North Zone 1 Archway',
        tiles: [
          [46, 39],
          [47, 39],
          [48, 39],
          [49, 39],
        ],
        expectedBitFromWalkway: WALKWAY_BIT_N,
        stepToWalkway: [0, 1],
      },
      {
        name: 'East Zone 2 Gate',
        tiles: [
          [58, 47],
          [58, 48],
          [58, 49],
        ],
        expectedBitFromWalkway: WALKWAY_BIT_E,
        stepToWalkway: [-1, 0],
      },
      {
        name: 'South Zone 3 Gate',
        tiles: [
          [47, 56],
          [48, 56],
          [49, 56],
        ],
        expectedBitFromWalkway: WALKWAY_BIT_S,
        stepToWalkway: [0, -1],
      },
      {
        name: 'West Zone 4 Gate',
        tiles: [
          [37, 47],
          [37, 48],
          [37, 49],
        ],
        expectedBitFromWalkway: WALKWAY_BIT_W,
        stepToWalkway: [1, 0],
      },
    ];

    for (const exit of courtyardExits) {
      for (const [ex, ey] of exit.tiles) {
        const wx = ex + exit.stepToWalkway[0];
        const wy = ey + exit.stepToWalkway[1];
        expect(
          isCourtyardWalkwayTile(wx, wy),
          `${exit.name} tile (${ex},${ey}) should align flush with walkway (${wx},${wy})`,
        ).toBe(true);
        const mask = getCourtyardWalkwayMask(wx, wy);
        expect(mask).not.toBeNull();
        expect((mask! & exit.expectedBitFromWalkway) !== 0).toBe(true);
      }
    }

    // Verify walkways + medallion form one single orthogonally connected network
    const networkCoords: Array<readonly [number, number]> = [];
    const networkSet = new Set<string>();
    for (const tile of map.tiles) {
      if (isCourtyardWalkwayTile(tile.x, tile.y) || isCourtyardMedallionTile(tile.x, tile.y)) {
        networkCoords.push([tile.x, tile.y]);
        networkSet.add(`${tile.x},${tile.y}`);
      }
    }

    const visited = new Set<string>();
    const start = networkCoords[0]!;
    const queue: Array<readonly [number, number]> = [start];
    visited.add(`${start[0]},${start[1]}`);

    for (let head = 0; head < queue.length; head++) {
      const [cx, cy] = queue[head]!;
      for (const [dx, dy] of orthoDirs) {
        const nk = `${cx + dx},${cy + dy}`;
        if (networkSet.has(nk) && !visited.has(nk)) {
          visited.add(nk);
          queue.push([cx + dx, cy + dy]);
        }
      }
    }
    expect(visited.size).toBe(networkSet.size);
  });

  it('places courtyard drains and autumn leaves strictly on open non-walkway, non-medallion CHAPEL_FLOOR tiles', () => {
    const map = createGraveyardMap();
    const lanternKeys = new Set(map.courtyardLanterns.map((l) => `${l.x},${l.y}`));

    let drainCount = 0;
    let leavesCount = 0;

    for (const tile of map.tiles) {
      const cosmetic = getCourtyardCosmetic(tile.x, tile.y);
      if (cosmetic === null) {
        continue;
      }

      expect(tile.type).toBe('CHAPEL_FLOOR');
      expect(isCourtyardWalkwayTile(tile.x, tile.y)).toBe(false);
      expect(isCourtyardMedallionTile(tile.x, tile.y)).toBe(false);
      expect(lanternKeys.has(`${tile.x},${tile.y}`)).toBe(false);

      if (cosmetic === 'drain') {
        drainCount += 1;
      } else if (cosmetic === 'leaves') {
        leavesCount += 1;
      }
    }

    expect(drainCount).toBe(4);
    expect(leavesCount).toBeGreaterThanOrEqual(14);
    expect(leavesCount).toBeLessThanOrEqual(18);
  });
});

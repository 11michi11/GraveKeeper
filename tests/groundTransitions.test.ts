import { describe, expect, it } from 'vitest';
import {
  COURTYARD_RECT,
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
 * - 'M' = 1x1 monument (WALL + smallStructure, floorKind: 'dirt')
 * - 'm' = 1x1 monument on cobblestone (WALL + smallStructure, floorKind: 'path')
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
      } else if (ch === 'M' || ch === 'm') {
        tiles.push({
          x,
          y,
          type: 'WALL',
          wallVariant: 'stone_wall',
          smallStructure: 'statue',
          floorKind: ch === 'm' ? 'path' : 'dirt',
        });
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

    // South Zone 3 Gate: (47..48, 56) -> threshold 2 (South); Courtyard rim (47..48, 55) -> edge [2]
    for (let x = 47; x <= 48; x++) {
      expect(getCourtyardThresholdDirection(map, x, 56)).toBe(2);
      expect(getCourtyardEdgeDirections(map, x, 55)).toEqual([2]);
    }
    // (49, 56) is now stone_wall, no longer part of the South Gate
    expect(getCourtyardThresholdDirection(map, 49, 56)).toBeNull();
    expect(getCourtyardEdgeDirections(map, 49, 55)).toEqual([]);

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

describe('Centered Chapel Courtyard Walkways, Medallion & Sanctuary Cosmetics (x = 48.0 Symmetry)', () => {
  it('centers COURTYARD_MEDALLION at (48.0, 51.5) with (x: 46.5, y: 50, sizeTiles: 3), symmetric 4x2 Apron, 2x3 South Boulevard, and E-W Avenue', () => {
    const map = createGraveyardMap();

    expect(COURTYARD_MEDALLION).toEqual({
      x: 46.5,
      y: 50,
      sizeTiles: 3,
      centerX: 48,
      centerY: 51.5,
    });
    expect(COURTYARD_MEDALLION.x + COURTYARD_MEDALLION.sizeTiles / 2).toBe(
      COURTYARD_MEDALLION.centerX,
    );
    expect(COURTYARD_MEDALLION.y + COURTYARD_MEDALLION.sizeTiles / 2).toBe(
      COURTYARD_MEDALLION.centerY,
    );
    expect(map.spawnTile).toEqual({ x: 48, y: 51 });

    const chapelAltar = map.stations.find((s) => s.id === 'chapel_altar');
    expect(chapelAltar).toBeDefined();
    expect(chapelAltar).toMatchObject({ x: 43, y: 52, width: 2, height: 2 });

    const chapelSouthEdgeY = map.chapelBuilding.y + map.chapelBuilding.height - 1;
    expect(chapelSouthEdgeY).toBe(47);
    // Rows 48, 49, 50, 51 between Chapel doors (y=47) and Chapel Altar (y=52) = 4 full clear rows
    expect(chapelAltar!.y - chapelSouthEdgeY - 1).toBeGreaterThanOrEqual(4);

    // 2x3 medallion core (47..48, 50..52) is owned by medallion; (46, 51) & (49, 51) stay walkway tiles
    for (let y = 50; y <= 52; y++) {
      for (let x = 47; x <= 48; x++) {
        const tile = getTileAt(map, x, y);
        expect(isCourtyardMedallionTile(x, y)).toBe(true);
        expect(tile?.type).toBe('CHAPEL_FLOOR');
        expect(isCourtyardWalkwayTile(x, y)).toBe(false);
        expect(getCourtyardWalkwayMask(x, y)).toBeNull();
      }
      expect(isCourtyardMedallionTile(46, y)).toBe(false);
      expect(isCourtyardMedallionTile(49, y)).toBe(false);
    }

    // Symmetric 4x2 Grand Apron (46..49, 48..49): doors connect at (47..48, 47); south curb stays closed at y=49
    for (let y = 48; y <= 49; y++) {
      for (let x = 46; x <= 49; x++) {
        expect(isCourtyardWalkwayTile(x, y)).toBe(true);
      }
    }
    expect(getCourtyardWalkwayMask(46, 48)).toBe(WALKWAY_BIT_E | WALKWAY_BIT_S);
    expect(getCourtyardWalkwayMask(47, 48)).toBe(
      WALKWAY_BIT_N | WALKWAY_BIT_E | WALKWAY_BIT_S | WALKWAY_BIT_W,
    );
    expect(getCourtyardWalkwayMask(48, 48)).toBe(
      WALKWAY_BIT_N | WALKWAY_BIT_E | WALKWAY_BIT_S | WALKWAY_BIT_W,
    );
    expect(getCourtyardWalkwayMask(49, 48)).toBe(WALKWAY_BIT_S | WALKWAY_BIT_W);

    expect(getCourtyardWalkwayMask(46, 49)).toBe(WALKWAY_BIT_N | WALKWAY_BIT_E);
    expect(getCourtyardWalkwayMask(47, 49)).toBe(WALKWAY_BIT_N | WALKWAY_BIT_E | WALKWAY_BIT_W);
    expect(getCourtyardWalkwayMask(48, 49)).toBe(WALKWAY_BIT_N | WALKWAY_BIT_E | WALKWAY_BIT_W);
    expect(getCourtyardWalkwayMask(49, 49)).toBe(WALKWAY_BIT_N | WALKWAY_BIT_W);

    // Symmetric 2x3 South Grand Boulevard (47..48, 53..55): north curb closed at y=53, flush with South Gate (47..48, 56)
    for (let y = 53; y <= 55; y++) {
      expect(isCourtyardWalkwayTile(46, y)).toBe(false);
      expect(isCourtyardWalkwayTile(47, y)).toBe(true);
      expect(isCourtyardWalkwayTile(48, y)).toBe(true);
      expect(isCourtyardWalkwayTile(49, y)).toBe(false);
    }
    expect(getCourtyardWalkwayMask(47, 53)).toBe(WALKWAY_BIT_E | WALKWAY_BIT_S);
    expect(getCourtyardWalkwayMask(48, 53)).toBe(WALKWAY_BIT_S | WALKWAY_BIT_W);
    expect(getCourtyardWalkwayMask(47, 55)).toBe(WALKWAY_BIT_N | WALKWAY_BIT_E | WALKWAY_BIT_S);
    expect(getCourtyardWalkwayMask(48, 55)).toBe(WALKWAY_BIT_N | WALKWAY_BIT_S | WALKWAY_BIT_W);

    // Symmetric E-W Avenue (41..46, 51) & (49..54, 51) merges horizontally into the medallion's E/W arms
    for (let x = 41; x <= 46; x++) {
      expect(isCourtyardWalkwayTile(x, 51)).toBe(true);
    }
    for (let x = 49; x <= 54; x++) {
      expect(isCourtyardWalkwayTile(x, 51)).toBe(true);
    }
    expect(getCourtyardWalkwayMask(46, 51)).toBe(WALKWAY_BIT_E | WALKWAY_BIT_W);
    expect(getCourtyardWalkwayMask(49, 51)).toBe(WALKWAY_BIT_E | WALKWAY_BIT_W);

    // Entire Courtyard walkway layout is strictly mirror-symmetric across x = 48.0 (x <-> 95 - x)
    for (let y = COURTYARD_RECT.y0; y <= COURTYARD_RECT.y1; y++) {
      for (let x = COURTYARD_RECT.x0; x <= COURTYARD_RECT.x1; x++) {
        expect(isCourtyardWalkwayTile(x, y), `mirror symmetry at (${x},${y})`).toBe(
          isCourtyardWalkwayTile(95 - x, y),
        );
      }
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

  it('places courtyard drains and autumn leaves strictly on open non-walkway, non-medallion, non-lantern, non-station CHAPEL_FLOOR tiles', () => {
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
      // Also clear of the medallion's outer half-tile columns (46 & 49, rows 50..52)
      const inMedallionBounds =
        tile.x >= Math.floor(COURTYARD_MEDALLION.x) &&
        tile.x < Math.ceil(COURTYARD_MEDALLION.x + COURTYARD_MEDALLION.sizeTiles) &&
        tile.y >= COURTYARD_MEDALLION.y &&
        tile.y < COURTYARD_MEDALLION.y + COURTYARD_MEDALLION.sizeTiles;
      expect(inMedallionBounds).toBe(false);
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

describe('Monuments are ordinary ground (Bug 1)', () => {
  it('feathers path tiles beside a dirt monument but keeps them flush against structural walls', () => {
    const grid = makePathGridMap([
      '.M#',
      '.P#',
      '..#',
    ]);
    // N is a dirt monument (feathered), E is the long side of a structural wall (flush)
    expect(computePathBlobMask(grid, 1, 1)).toBe(WALL_BIT_E);

    const monumentOnPath = makePathGridMap([
      '.m.',
      '.P.',
      '...',
    ]);
    // A monument whose own floorKind is 'path' counts as a connected stone path neighbor
    expect(computePathBlobMask(monumentOnPath, 1, 1)).toBe(WALL_BIT_N);
  });

  it('classifies a monument neighbour by its real floor in resolveWallSplitUnderlay', () => {
    const grid = makePathGridMap([
      '.M.',
      '.#.',
      '.m.',
    ]);
    expect(resolveWallSplitUnderlay(grid, 1, 1)).toEqual({
      topLeft: 'dirt',
      topRight: 'dirt',
      bottomLeft: 'dirt',
      bottomRight: 'dirt',
    });
    const pathBelow = makePathGridMap([
      '...',
      '###',
      'mmm',
    ]);
    expect(resolveWallSplitUnderlay(pathBelow, 1, 1)).toEqual({
      topLeft: 'dirt',
      topRight: 'dirt',
      bottomLeft: 'path',
      bottomRight: 'path',
    });
  });

  it('feathers every real-map path tile beside a monument unless that monument sits on path, while structural-wall sides stay flush', () => {
    const map = createGraveyardMap();
    const dirs = [
      [0, -1, WALL_BIT_N],
      [1, 0, WALL_BIT_E],
      [0, 1, WALL_BIT_S],
      [-1, 0, WALL_BIT_W],
    ] as const;

    let besideMonument = 0;
    let besideStructural = 0;
    let besideWallEnd = 0;
    for (const tile of map.tiles) {
      if (tile.type === 'WALL' || tile.floorKind !== 'path') continue;
      const mask = computePathBlobMask(map, tile.x, tile.y);
      for (const [dx, dy, bit] of dirs) {
        const n = getTileAt(map, tile.x + dx, tile.y + dy);
        if (n?.type !== 'WALL') continue;
        if (n.smallStructure) {
          besideMonument += 1;
          expect((mask & bit) !== 0).toBe(n.floorKind === 'path');
        } else {
          // Flush along a wall's long side; feathered at a wall tip with dirt on both sides
          const isDirt = (x: number, y: number) => {
            const t = getTileAt(map, x, y);
            if (!t || t.type === 'VOID' || isStonePathTile(t)) return false;
            return t.type !== 'WALL' || t.smallStructure !== undefined;
          };
          const dirtBeside =
            isDirt(n.x - Math.abs(dy), n.y - Math.abs(dx)) &&
            isDirt(n.x + Math.abs(dy), n.y + Math.abs(dx));
          if (dirtBeside) {
            besideWallEnd += 1;
          } else {
            besideStructural += 1;
          }
          expect((mask & bit) !== 0).toBe(!dirtBeside);
        }
      }
    }
    expect(besideMonument).toBeGreaterThan(0);
    expect(besideStructural).toBeGreaterThan(0);
    expect(besideWallEnd).toBeGreaterThan(0);
  });

  it('continues dirt around a wall end that touches a path instead of showing square cobble patches', () => {
    const grid = makePathGridMap([
      '.#.',
      '.#.',
      'PPP',
    ]);
    expect(resolveWallSplitUnderlay(grid, 1, 1)).toEqual({
      topLeft: 'dirt',
      topRight: 'dirt',
      bottomLeft: 'dirt',
      bottomRight: 'dirt',
    });
    expect(computePathBlobMask(grid, 1, 2) & WALL_BIT_N).toBe(0);
  });

  it('classifies real-map monuments as open ground and never as structural walls', () => {
    const map = createGraveyardMap();
    for (const t of map.tiles) {
      if (t.type !== 'WALL' || !t.smallStructure) continue;
      expect(isStonePathTile(t)).toBe(t.floorKind === 'path');
    }
  });
});

describe('Strict Courtyard side ownership (Bug 2b)', () => {
  it('shows chapel floor only in the inward quadrants of every Courtyard perimeter wall', () => {
    const map = createGraveyardMap();
    let perimeterWalls = 0;
    for (let y = 39; y <= 56; y++) {
      for (let x = 37; x <= 58; x++) {
        if (!(x === 37 || x === 58 || y === 39 || y === 56)) continue;
        const t = getTileAt(map, x, y)!;
        if (t.type !== 'WALL') continue;
        perimeterWalls += 1;
        const q = resolveWallSplitUnderlay(map, x, y);
        const inwardCols = x === 37 ? ['Right'] : x === 58 ? ['Left'] : ['Left', 'Right'];
        const inwardRows = y === 39 ? ['bottom'] : y === 56 ? ['top'] : ['top', 'bottom'];
        for (const row of ['top', 'bottom']) {
          for (const col of ['Left', 'Right']) {
            const kind = q[`${row}${col}` as keyof typeof q];
            const inward = inwardRows.includes(row) && inwardCols.includes(col);
            if (inward) {
              expect(kind, `(${x},${y}) ${row}${col}`).toBe('chapel');
            } else {
              expect(kind, `(${x},${y}) ${row}${col}`).not.toBe('chapel');
            }
          }
        }
      }
    }
    expect(perimeterWalls).toBeGreaterThan(40);
  });

  it('keeps chapel floor off the outward half of a Courtyard perimeter wall even when the outward side is solid wall', () => {
    // Courtyard interior (38..57, 40..55) walled in by '#' everywhere else
    const rows: string[] = [];
    for (let y = 0; y < 60; y++) {
      let row = '';
      for (let x = 0; x < 60; x++) {
        row += x >= 38 && x <= 57 && y >= 40 && y <= 55 ? 'F' : '#';
      }
      rows.push(row);
    }
    const grid = makePathGridMap(rows);

    expect(resolveWallSplitUnderlay(grid, 45, 39)).toEqual({
      topLeft: 'turf',
      topRight: 'turf',
      bottomLeft: 'chapel',
      bottomRight: 'chapel',
    });
    expect(resolveWallSplitUnderlay(grid, 45, 56)).toEqual({
      topLeft: 'chapel',
      topRight: 'chapel',
      bottomLeft: 'turf',
      bottomRight: 'turf',
    });
    expect(resolveWallSplitUnderlay(grid, 37, 45)).toEqual({
      topLeft: 'turf',
      topRight: 'chapel',
      bottomLeft: 'turf',
      bottomRight: 'chapel',
    });
    expect(resolveWallSplitUnderlay(grid, 58, 45)).toEqual({
      topLeft: 'chapel',
      topRight: 'turf',
      bottomLeft: 'chapel',
      bottomRight: 'turf',
    });
    // Corners keep exactly one inward quadrant
    expect(resolveWallSplitUnderlay(grid, 37, 39)).toEqual({
      topLeft: 'turf',
      topRight: 'turf',
      bottomLeft: 'turf',
      bottomRight: 'chapel',
    });
    expect(resolveWallSplitUnderlay(grid, 58, 56)).toEqual({
      topLeft: 'chapel',
      topRight: 'turf',
      bottomLeft: 'turf',
      bottomRight: 'turf',
    });
  });

  it('never leaks chapel floor outward of the Courtyard midline on any structural wall', () => {
    const map = createGraveyardMap();
    for (const t of map.tiles) {
      if (t.type !== 'WALL' || t.smallStructure) continue;
      const q = resolveWallSplitUnderlay(map, t.x, t.y);
      const outward = (ox: number, oy: number) =>
        t.x + ox < 37.5 || t.x + ox >= 58.5 || t.y + oy < 39.5 || t.y + oy >= 56.5;
      if (q.topLeft === 'chapel') expect(outward(0, 0)).toBe(false);
      if (q.topRight === 'chapel') expect(outward(0.5, 0)).toBe(false);
      if (q.bottomLeft === 'chapel') expect(outward(0, 0.5)).toBe(false);
      if (q.bottomRight === 'chapel') expect(outward(0.5, 0.5)).toBe(false);
    }
  });
});

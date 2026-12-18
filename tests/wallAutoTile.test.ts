import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  type GraveyardMapData,
  type MapTile,
  type SmallStructureKind,
} from '../src/data';
import {
  computeWallBlobIndex,
  computeWallBlobMask,
  isWallConnectableTile,
  WALL_BIT_E,
  WALL_BIT_N,
  WALL_BIT_NE,
  WALL_BIT_NW,
  WALL_BIT_S,
  WALL_BIT_SE,
  WALL_BIT_SW,
  WALL_BIT_W,
  WALL_BLOB_MASKS,
  WALL_BLOB_MASK_TO_INDEX,
} from '../src/game/core/wallAutoTile';

/**
 * Builds a minimal synthetic GraveyardMapData from an ASCII grid:
 * - '#' = structural WALL (stone_wall)
 * - 'G' = GATE (zone 2)
 * - 'S' = WALL with 1x1 smallStructure ('statue')
 * - 'O' = WALL with 1x1 smallStructure ('obelisk')
 * - '.' = ALLEY
 */
function makeGridMap(rows: readonly string[]): GraveyardMapData {
  const height = rows.length;
  const width = rows[0]?.length ?? 0;
  const tiles: MapTile[] = [];

  for (let y = 0; y < height; y++) {
    const row = rows[y] ?? '';
    for (let x = 0; x < width; x++) {
      const ch = row[x] ?? '.';
      if (ch === '#') {
        tiles.push({ x, y, type: 'WALL', wallVariant: 'stone_wall' });
      } else if (ch === 'G') {
        tiles.push({ x, y, type: 'GATE', zoneId: 2, floorKind: 'path' });
      } else if (ch === 'S' || ch === 'O') {
        const smallStructure: SmallStructureKind = ch === 'S' ? 'statue' : 'obelisk';
        tiles.push({ x, y, type: 'WALL', wallVariant: 'stone_wall', smallStructure });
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

describe('47-tile 8-neighbor Blob Wall Auto-Tiling', () => {
  it('generates exactly 47 canonical ascending blob masks and a 1:1 lookup map', () => {
    expect(WALL_BLOB_MASKS.length).toBe(47);
    expect(WALL_BLOB_MASK_TO_INDEX.size).toBe(47);
    expect(WALL_BLOB_MASKS[0]).toBe(0);
    expect(WALL_BLOB_MASKS[46]).toBe(255);

    for (let i = 0; i < WALL_BLOB_MASKS.length; i++) {
      const mask = WALL_BLOB_MASKS[i]!;
      expect(WALL_BLOB_MASK_TO_INDEX.get(mask)).toBe(i);
      if (i > 0) {
        expect(mask).toBeGreaterThan(WALL_BLOB_MASKS[i - 1]!);
      }
    }
  });

  it('classifies connectable wall tiles properly', () => {
    expect(isWallConnectableTile(null)).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'ALLEY' })).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'PLOT' })).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'WALL', wallVariant: 'hedge' })).toBe(true);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'GATE', zoneId: 2 })).toBe(true);
    expect(
      isWallConnectableTile({
        x: 0,
        y: 0,
        type: 'WALL',
        wallVariant: 'stone_wall',
        smallStructure: 'statue',
      }),
    ).toBe(false);
  });

  it('computes mask 0 (index 0) for an isolated 1x1 wall', () => {
    const map = makeGridMap([
      '...',
      '.#.',
      '...',
    ]);
    expect(computeWallBlobMask(map, 1, 1)).toBe(0);
    expect(computeWallBlobIndex(map, 1, 1)).toBe(0);
  });

  it('computes pure horizontal run (E|W = 68) and pure vertical run (N|S = 17) plus south endcap (N = 1)', () => {
    const horiz = makeGridMap([
      '...',
      '###',
      '...',
    ]);
    expect(computeWallBlobMask(horiz, 1, 1)).toBe(WALL_BIT_E | WALL_BIT_W);
    expect(computeWallBlobMask(horiz, 1, 1)).toBe(68);
    expect(WALL_BLOB_MASK_TO_INDEX.has(68)).toBe(true);

    const vert = makeGridMap([
      '.#.',
      '.#.',
      '.#.',
    ]);
    expect(computeWallBlobMask(vert, 1, 1)).toBe(WALL_BIT_N | WALL_BIT_S);
    expect(computeWallBlobMask(vert, 1, 1)).toBe(17);
    expect(computeWallBlobMask(vert, 1, 2)).toBe(WALL_BIT_N);
    expect(computeWallBlobMask(vert, 1, 2)).toBe(1);
  });

  it('computes hollow L-corner (E|S = 20) without diagonal bit set', () => {
    const map = makeGridMap([
      '....',
      '.##.',
      '.#..',
      '....',
    ]);
    const mask = computeWallBlobMask(map, 1, 1);
    expect(mask).toBe(WALL_BIT_E | WALL_BIT_S);
    expect(mask).toBe(20);
    expect((mask & WALL_BIT_SE) === 0).toBe(true);
  });

  it('fills interior diagonals for a solid 2x2 (4-tile) wall block', () => {
    const map = makeGridMap([
      '....',
      '.##.',
      '.##.',
      '....',
    ]);
    // TL -> E | S | SE (4 | 16 | 8 = 28)
    expect(computeWallBlobMask(map, 1, 1)).toBe(WALL_BIT_E | WALL_BIT_S | WALL_BIT_SE);
    expect(computeWallBlobMask(map, 1, 1)).toBe(28);
    // TR -> W | S | SW (64 | 16 | 32 = 112)
    expect(computeWallBlobMask(map, 2, 1)).toBe(WALL_BIT_W | WALL_BIT_S | WALL_BIT_SW);
    expect(computeWallBlobMask(map, 2, 1)).toBe(112);
    // BL -> N | E | NE (1 | 4 | 2 = 7)
    expect(computeWallBlobMask(map, 1, 2)).toBe(WALL_BIT_N | WALL_BIT_E | WALL_BIT_NE);
    expect(computeWallBlobMask(map, 1, 2)).toBe(7);
    // BR -> N | W | NW (1 | 64 | 128 = 193)
    expect(computeWallBlobMask(map, 2, 2)).toBe(WALL_BIT_N | WALL_BIT_W | WALL_BIT_NW);
    expect(computeWallBlobMask(map, 2, 2)).toBe(193);
  });

  it('computes mask 255 (index 46) for the center of a solid 3x3 wall block', () => {
    const map = makeGridMap([
      '###',
      '###',
      '###',
    ]);
    expect(computeWallBlobMask(map, 1, 1)).toBe(255);
    expect(computeWallBlobIndex(map, 1, 1)).toBe(46);
  });

  it('masks out diagonal neighbors unless both flanking cardinal neighbors are connectable', () => {
    const onlyDiagonals = makeGridMap([
      '#.#',
      '.#.',
      '#.#',
    ]);
    expect(computeWallBlobMask(onlyDiagonals, 1, 1)).toBe(0);
    expect(computeWallBlobIndex(onlyDiagonals, 1, 1)).toBe(0);

    const northAndNorthEastOnly = makeGridMap([
      '.##',
      '.#.',
      '...',
    ]);
    expect(computeWallBlobMask(northAndNorthEastOnly, 1, 1)).toBe(WALL_BIT_N);
  });

  it('connects cleanly to GATE neighbors', () => {
    const map = makeGridMap([
      '...',
      '#G#',
      '...',
    ]);
    expect(computeWallBlobMask(map, 0, 1)).toBe(WALL_BIT_E);
    expect(computeWallBlobMask(map, 2, 1)).toBe(WALL_BIT_W);
  });

  it('does not connect to WALL tiles carrying a 1x1 smallStructure (statue/obelisk)', () => {
    const map = makeGridMap([
      '.S.',
      'O#S',
      '.O.',
    ]);
    expect(computeWallBlobMask(map, 1, 1)).toBe(0);
    expect(computeWallBlobIndex(map, 1, 1)).toBe(0);
  });

  it('produces valid 0..46 indices for every structural wall in createGraveyardMap(), including vertical runs and 2x2 clusters', () => {
    const map = createGraveyardMap();
    let structuralWallCount = 0;
    let verticalRunCount = 0;
    let solid2x2CornerCount = 0;

    const solid2x2Masks = new Set([28, 112, 7, 193]);

    for (const tile of map.tiles) {
      if (tile.type !== 'WALL' || tile.smallStructure) {
        continue;
      }
      structuralWallCount += 1;

      const mask = computeWallBlobMask(map, tile.x, tile.y);
      const index = computeWallBlobIndex(map, tile.x, tile.y);

      expect(WALL_BLOB_MASK_TO_INDEX.has(mask)).toBe(true);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThanOrEqual(46);

      if (mask === (WALL_BIT_N | WALL_BIT_S)) {
        verticalRunCount += 1;
      }
      if (solid2x2Masks.has(mask)) {
        solid2x2CornerCount += 1;
      }
    }

    expect(structuralWallCount).toBeGreaterThan(0);
    expect(verticalRunCount).toBeGreaterThan(0);
    expect(solid2x2CornerCount).toBeGreaterThan(0);
  });
});

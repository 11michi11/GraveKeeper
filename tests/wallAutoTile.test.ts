import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  type GraveyardMapData,
  type MapTile,
  type SmallStructureKind,
  type WallVariant,
} from '../src/data';
import {
  computeWallBlobIndex,
  computeWallBlobMask,
  isWallConnectableTile,
  resolveWallTextureKey,
  shouldUseOssuarySkullVariant,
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
 * - 'H' = structural WALL (hedge)
 * - 'C' = structural WALL (crypt_wall)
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
      } else if (ch === 'H') {
        tiles.push({ x, y, type: 'WALL', wallVariant: 'hedge' });
      } else if (ch === 'C') {
        tiles.push({ x, y, type: 'WALL', wallVariant: 'crypt_wall' });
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

  it('classifies connectable wall tiles properly including same-variant matching', () => {
    expect(isWallConnectableTile(null)).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'ALLEY' })).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'PLOT' })).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'WALL', wallVariant: 'hedge' })).toBe(true);
    expect(
      isWallConnectableTile({ x: 0, y: 0, type: 'WALL', wallVariant: 'hedge' }, 'hedge'),
    ).toBe(true);
    expect(
      isWallConnectableTile({ x: 0, y: 0, type: 'WALL', wallVariant: 'hedge' }, 'stone_wall'),
    ).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'WALL' }, 'stone_wall')).toBe(true);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'WALL' }, 'hedge')).toBe(false);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'GATE', zoneId: 2 })).toBe(true);
    expect(isWallConnectableTile({ x: 0, y: 0, type: 'GATE', zoneId: 2 }, 'hedge')).toBe(true);
    expect(
      isWallConnectableTile({
        x: 0,
        y: 0,
        type: 'WALL',
        wallVariant: 'stone_wall',
        smallStructure: 'statue',
      }),
    ).toBe(false);
    expect(
      isWallConnectableTile(
        {
          x: 0,
          y: 0,
          type: 'WALL',
          wallVariant: 'stone_wall',
          smallStructure: 'statue',
        },
        'stone_wall',
      ),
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

  it('connects Courtyard perimeter walls flanking the Zone 1 North Archway flush into the archway pillars', () => {
    const map = createGraveyardMap();

    const westWallMask = computeWallBlobMask(map, 45, 39);
    expect(westWallMask & WALL_BIT_W).toBe(WALL_BIT_W);
    expect(westWallMask & WALL_BIT_E).toBe(WALL_BIT_E);
    expect(computeWallBlobIndex(map, 45, 39)).toBe(WALL_BLOB_MASK_TO_INDEX.get(WALL_BIT_E | WALL_BIT_W));

    const eastWallMask = computeWallBlobMask(map, 50, 39);
    expect(eastWallMask & WALL_BIT_W).toBe(WALL_BIT_W);
    expect(eastWallMask & WALL_BIT_E).toBe(WALL_BIT_E);
    expect(computeWallBlobIndex(map, 50, 39)).toBe(WALL_BLOB_MASK_TO_INDEX.get(WALL_BIT_E | WALL_BIT_W));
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

  it('connects only same-variant structural walls and GATE tiles, never splicing mismatched variants', () => {
    // Mismatched neighbors ('hedge' surrounded by 'stone_wall' and 'crypt_wall') -> mask 0
    const mismatched = makeGridMap([
      '.#.',
      '#H#',
      '.C.',
    ]);
    expect(computeWallBlobMask(mismatched, 1, 1)).toBe(0);
    expect(computeWallBlobIndex(mismatched, 1, 1)).toBe(0);
    // Adjacent stone_wall on west also does not connect east to hedge
    expect(computeWallBlobMask(mismatched, 0, 1)).toBe(0);

    // Same-variant walls ('hedge' next to 'hedge') and 'hedge' next to GATE connect seamlessly
    const sameAndGate = makeGridMap([
      '....',
      'HHG#',
      '....',
    ]);
    expect(computeWallBlobMask(sameAndGate, 0, 1)).toBe(WALL_BIT_E);
    expect(computeWallBlobMask(sameAndGate, 1, 1)).toBe(WALL_BIT_W | WALL_BIT_E);
    expect(computeWallBlobMask(sameAndGate, 3, 1)).toBe(WALL_BIT_W);

    // Diagonal neighbor with a different variant is excluded from solid 2x2 fill
    const mixedCorner = makeGridMap([
      '....',
      '.HH.',
      '.H#.',
      '....',
    ]);
    expect(computeWallBlobMask(mixedCorner, 1, 1)).toBe(WALL_BIT_E | WALL_BIT_S);
    expect(computeWallBlobMask(mixedCorner, 2, 2)).toBe(0);
  });

  it('never splices differently-styled structural walls (e.g. Zone 1 hedges vs the Courtyard stone_wall perimeter) in createGraveyardMap()', () => {
    const map = createGraveyardMap();
    let checkedBoundaryPairs = 0;

    const isStructural = (t: { type: string; smallStructure?: unknown } | null | undefined) =>
      t?.type === 'WALL' && !t.smallStructure;

    // Adjacent areas share one boundary wall, so differing-variant structural neighbors only remain
    // at single-tile corner joins; the blob mask must still never connect across them.
    for (const tile of map.tiles) {
      const east = map.tiles[tile.y * map.width + tile.x + 1];
      const south = map.tiles[(tile.y + 1) * map.width + tile.x];
      if (tile.x + 1 < map.width && isStructural(tile) && isStructural(east) && tile.wallVariant !== east!.wallVariant) {
        checkedBoundaryPairs += 1;
        expect(computeWallBlobMask(map, tile.x, tile.y) & WALL_BIT_E).toBe(0);
        expect(computeWallBlobMask(map, tile.x + 1, tile.y) & WALL_BIT_W).toBe(0);
      }
      if (tile.y + 1 < map.height && isStructural(tile) && isStructural(south) && tile.wallVariant !== south!.wallVariant) {
        checkedBoundaryPairs += 1;
        expect(computeWallBlobMask(map, tile.x, tile.y) & WALL_BIT_S).toBe(0);
        expect(computeWallBlobMask(map, tile.x, tile.y + 1) & WALL_BIT_N).toBe(0);
      }
    }

    expect(checkedBoundaryPairs).toBeGreaterThan(0);
  });

  it('produces valid 0..46 indices for every structural wall in createGraveyardMap(), including vertical runs and never a solid 2x2 cluster', () => {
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
    // Every wall is one tile thick: a solid 2x2 cluster (corner masks 7/28/112/193) must never exist
    expect(solid2x2CornerCount).toBe(0);
  });

  it('spaces ossuary skull bays irregularly with strictly 1 or 2 plain tiles between consecutive skulls', () => {
    for (let y = 0; y < 96; y++) {
      let prevSkullX = -1;
      let sawOnePlainGap = false;
      let sawTwoPlainGap = false;

      for (let x = 0; x < 96; x++) {
        const isSkull = shouldUseOssuarySkullVariant(x, y);
        if (x > 0) {
          expect(isSkull && shouldUseOssuarySkullVariant(x - 1, y)).toBe(false);
        }
        if (isSkull) {
          if (prevSkullX !== -1) {
            const plainGap = x - prevSkullX - 1;
            expect(plainGap === 1 || plainGap === 2).toBe(true);
            if (plainGap === 1) sawOnePlainGap = true;
            if (plainGap === 2) sawTwoPlainGap = true;
          }
          prevSkullX = x;
        }
      }

      expect(sawOnePlainGap).toBe(true);
      expect(sawTwoPlainGap).toBe(true);
    }
  });

  it('resolves ossuary_wall to skull and plain sheets while mapping all other wall variants directly', () => {
    let skullCount = 0;
    let plainCount = 0;

    for (let x = 0; x < 26; x++) {
      const expected = shouldUseOssuarySkullVariant(x, 12)
        ? 'wall_ossuary_wall'
        : 'wall_ossuary_wall_plain';
      const resolved = resolveWallTextureKey('ossuary_wall', x, 12);
      expect(resolved).toBe(expected);
      if (resolved === 'wall_ossuary_wall') skullCount += 1;
      if (resolved === 'wall_ossuary_wall_plain') plainCount += 1;
    }

    expect(skullCount).toBeGreaterThan(0);
    expect(plainCount).toBeGreaterThan(0);

    const directVariants: readonly WallVariant[] = [
      'hedge',
      'stone_wall',
      'iron_fence',
      'garden_wall',
      'crypt_wall',
      'iron_grate',
      'catacomb_wall',
    ];
    for (const variant of directVariants) {
      for (let x = 0; x < 10; x++) {
        expect(resolveWallTextureKey(variant, x, 7)).toBe(`wall_${variant}`);
      }
    }
  });
});

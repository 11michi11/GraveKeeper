import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  getTileAt,
  type GraveyardMapData,
  type MapTile,
  type ZoneId,
} from '../src/data';
import {
  extractGateSpans,
  GATE_PILLAR_FRAMES,
  GATE_PILLAR_TEXTURE_KEY,
  getArchwayPillars,
  getGatePillars,
  resolveHorizontalPillarFrame,
  ZONE_1_ARCHWAY,
} from '../src/game/core/gateLayout';

function makeSyntheticGateMap(
  width: number,
  height: number,
  gates: ReadonlyArray<{ x: number; y: number; zoneId?: ZoneId }>,
): GraveyardMapData {
  const tiles: MapTile[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      tiles.push({ x, y, type: 'WALL', wallVariant: 'stone_wall' });
    }
  }
  for (const g of gates) {
    const idx = g.y * width + g.x;
    tiles[idx] =
      g.zoneId !== undefined
        ? { x: g.x, y: g.y, type: 'GATE', zoneId: g.zoneId, floorKind: 'path' }
        : { x: g.x, y: g.y, type: 'GATE', floorKind: 'path' };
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

describe('extractGateSpans', () => {
  it('groups contiguous orthogonal GATE tiles by zoneId and resolves orientation and textureKey', () => {
    const map = makeSyntheticGateMap(10, 8, [
      // 2-wide horizontal gate (zone 2)
      { x: 1, y: 1, zoneId: 2 },
      { x: 2, y: 1, zoneId: 2 },
      // 3-wide horizontal gate (zone 3)
      { x: 5, y: 1, zoneId: 3 },
      { x: 6, y: 1, zoneId: 3 },
      { x: 7, y: 1, zoneId: 3 },
      // 3-tall vertical gate (zone 4)
      { x: 2, y: 4, zoneId: 4 },
      { x: 2, y: 5, zoneId: 4 },
      { x: 2, y: 6, zoneId: 4 },
      // Adjacent different-zone gates must NOT merge
      { x: 5, y: 5, zoneId: 2 },
      { x: 6, y: 5, zoneId: 2 },
      { x: 7, y: 5, zoneId: 5 },
      { x: 8, y: 5, zoneId: 5 },
      // Gate missing zoneId must be ignored
      { x: 0, y: 7 },
    ]);

    const spans = extractGateSpans(map);
    expect(spans).toEqual([
      {
        id: 'gate_z2_1_1',
        zoneId: 2,
        orientation: 'horizontal',
        x: 1,
        y: 1,
        widthTiles: 2,
        heightTiles: 1,
        spanTiles: 2,
        textureKey: 'gate_locked_h2',
      },
      {
        id: 'gate_z3_5_1',
        zoneId: 3,
        orientation: 'horizontal',
        x: 5,
        y: 1,
        widthTiles: 3,
        heightTiles: 1,
        spanTiles: 3,
        textureKey: 'gate_locked_h3',
      },
      {
        id: 'gate_z4_2_4',
        zoneId: 4,
        orientation: 'vertical',
        x: 2,
        y: 4,
        widthTiles: 1,
        heightTiles: 3,
        spanTiles: 3,
        textureKey: 'gate_locked_v3',
      },
      {
        id: 'gate_z2_5_5',
        zoneId: 2,
        orientation: 'horizontal',
        x: 5,
        y: 5,
        widthTiles: 2,
        heightTiles: 1,
        spanTiles: 2,
        textureKey: 'gate_locked_h2',
      },
      {
        id: 'gate_z5_7_5',
        zoneId: 5,
        orientation: 'horizontal',
        x: 7,
        y: 5,
        widthTiles: 2,
        heightTiles: 1,
        spanTiles: 2,
        textureKey: 'gate_locked_h2',
      },
    ]);
  });

  it('extracts exactly 10 GateSpans from createGraveyardMap() covering all 23 GATE tiles cleanly', () => {
    const map = createGraveyardMap();
    const spans = extractGateSpans(map);

    expect(spans).toHaveLength(10);

    const h2 = spans.filter((s) => s.textureKey === 'gate_locked_h2');
    const h3 = spans.filter((s) => s.textureKey === 'gate_locked_h3');
    const v3 = spans.filter((s) => s.textureKey === 'gate_locked_v3');
    const singleTile = spans.filter((s) => s.spanTiles === 1);

    expect(h2).toHaveLength(7);
    expect(h3).toHaveLength(1);
    expect(v3).toHaveLength(2);
    expect(singleTile).toHaveLength(0);

    for (const s of h2) {
      expect(s.orientation).toBe('horizontal');
      expect(s.widthTiles).toBe(2);
      expect(s.heightTiles).toBe(1);
      expect(s.spanTiles).toBe(2);
    }
    for (const s of h3) {
      expect(s.orientation).toBe('horizontal');
      expect(s.widthTiles).toBe(3);
      expect(s.heightTiles).toBe(1);
      expect(s.spanTiles).toBe(3);
    }
    for (const s of v3) {
      expect(s.orientation).toBe('vertical');
      expect(s.widthTiles).toBe(1);
      expect(s.heightTiles).toBe(3);
      expect(s.spanTiles).toBe(3);
    }

    // Verify South Courtyard Zone 3 Gate is centered 2x1 at (47..48, 56)
    const southCourtyardGate = spans.find((s) => s.x === 47 && s.y === 56);
    expect(southCourtyardGate).toEqual({
      id: 'gate_z3_47_56',
      zoneId: 3,
      orientation: 'horizontal',
      x: 47,
      y: 56,
      widthTiles: 2,
      heightTiles: 1,
      spanTiles: 2,
      textureKey: 'gate_locked_h2',
    });

    // Verify deterministic IDs, uniqueness, exact 23 covered tiles, zero duplicates, and 1:1 match with map GATE tiles
    const seenIds = new Set<string>();
    const coveredTiles = new Set<string>();
    let totalCovered = 0;

    for (const span of spans) {
      expect(span.id).toBe(`gate_z${span.zoneId}_${span.x}_${span.y}`);
      expect(seenIds.has(span.id)).toBe(false);
      seenIds.add(span.id);

      for (let dy = 0; dy < span.heightTiles; dy++) {
        for (let dx = 0; dx < span.widthTiles; dx++) {
          const tx = span.x + dx;
          const ty = span.y + dy;
          const key = `${tx},${ty}`;
          expect(coveredTiles.has(key)).toBe(false);
          coveredTiles.add(key);
          totalCovered += 1;

          const tile = getTileAt(map, tx, ty);
          expect(tile?.type).toBe('GATE');
          expect(tile?.zoneId).toBe(span.zoneId);
        }
      }
    }

    const rawGateTiles = map.tiles.filter((t) => t.type === 'GATE');
    expect(totalCovered).toBe(23);
    expect(rawGateTiles).toHaveLength(23);
    for (const gt of rawGateTiles) {
      expect(coveredTiles.has(`${gt.x},${gt.y}`)).toBe(true);
    }
  });
});

describe('wall-matched gateway pillars', () => {
  const map = createGraveyardMap();
  const spans = extractGateSpans(map);
  const variantAt = (x: number, y: number) => getTileAt(map, x, y)?.wallVariant;

  it('exports the dedicated gate_pillars texture key and resolves all horizontal wall variants with stone_wall fallback', () => {
    expect(GATE_PILLAR_TEXTURE_KEY).toBe('gate_pillars');
    expect(resolveHorizontalPillarFrame('stone_wall')).toBe(GATE_PILLAR_FRAMES.stone_wall);
    expect(resolveHorizontalPillarFrame('garden_wall')).toBe(GATE_PILLAR_FRAMES.garden_wall);
    expect(resolveHorizontalPillarFrame('crypt_wall')).toBe(GATE_PILLAR_FRAMES.crypt_wall);
    expect(resolveHorizontalPillarFrame('ossuary_wall')).toBe(GATE_PILLAR_FRAMES.ossuary_wall);
    expect(resolveHorizontalPillarFrame('catacomb_wall')).toBe(GATE_PILLAR_FRAMES.catacomb_wall);

    // Safe fallback for non-gate variants
    expect(resolveHorizontalPillarFrame('hedge')).toBe(GATE_PILLAR_FRAMES.stone_wall);
    expect(resolveHorizontalPillarFrame('iron_fence')).toBe(GATE_PILLAR_FRAMES.stone_wall);
    expect(resolveHorizontalPillarFrame('iron_grate')).toBe(GATE_PILLAR_FRAMES.stone_wall);
  });

  it('gives every gate pillar the exact wallVariant and gate_pillars frame of the structural wall it touches', () => {
    const tuck = 40 / 128;

    for (const span of spans) {
      const [first, second] = getGatePillars(map, span);
      const vertical = span.orientation === 'vertical';
      const before = vertical ? ([span.x, span.y - 1] as const) : ([span.x - 1, span.y] as const);
      const after = vertical
        ? ([span.x, span.y + span.heightTiles] as const)
        : ([span.x + span.widthTiles, span.y] as const);

      for (const [x, y] of [before, after]) {
        expect(getTileAt(map, x, y)?.type).toBe('WALL');
        expect(getTileAt(map, x, y)?.smallStructure).toBeUndefined();
      }

      const firstVariant = variantAt(...before);
      const secondVariant = variantAt(...after);
      expect(first.wallVariant).toBe(firstVariant);
      expect(second.wallVariant).toBe(secondVariant);

      if (vertical) {
        expect(first).toEqual({
          x: span.x,
          y: span.y,
          wallVariant: 'stone_wall',
          frame: GATE_PILLAR_FRAMES.stone_wall_vertical_upper,
        });
        expect(second).toEqual({
          x: span.x,
          y: span.y + span.heightTiles - 1,
          wallVariant: 'stone_wall',
          frame: GATE_PILLAR_FRAMES.stone_wall_vertical_lower,
        });
      } else {
        expect(first.x).toBeCloseTo(span.x - tuck, 8);
        expect(first.y).toBe(span.y);
        expect(first.frame).toBe(resolveHorizontalPillarFrame(first.wallVariant));

        expect(second.x).toBeCloseTo(span.x + span.widthTiles - 1 + tuck, 8);
        expect(second.y).toBe(span.y);
        expect(second.frame).toBe(resolveHorizontalPillarFrame(second.wallVariant));
      }
    }
  });

  it('exercises all 5 horizontal pillar frames (0..4) across the 10 gates and archway, including mixed-wall gates', () => {
    const usedHorizontalFrames = new Set<number>();

    for (const span of spans.filter((s) => s.orientation === 'horizontal')) {
      for (const pillar of getGatePillars(map, span)) {
        usedHorizontalFrames.add(pillar.frame);
      }
    }
    for (const pillar of getArchwayPillars(map)) {
      usedHorizontalFrames.add(pillar.frame);
    }

    expect([...usedHorizontalFrames].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);

    // Explicitly verify mixed-wall Zone 1<->2 and Zone 1<->4 gates
    const z1ToZ2 = spans.find((s) => s.x === 59 && s.y === 39);
    expect(z1ToZ2).toBeDefined();
    const [z12Left, z12Right] = getGatePillars(map, z1ToZ2!);
    expect(z12Left.wallVariant).toBe('stone_wall');
    expect(z12Left.frame).toBe(GATE_PILLAR_FRAMES.stone_wall);
    expect(z12Right.wallVariant).toBe('garden_wall');
    expect(z12Right.frame).toBe(GATE_PILLAR_FRAMES.garden_wall);

    const z1ToZ4 = spans.find((s) => s.x === 35 && s.y === 39);
    expect(z1ToZ4).toBeDefined();
    const [z14Left, z14Right] = getGatePillars(map, z1ToZ4!);
    expect(z14Left.wallVariant).toBe('ossuary_wall');
    expect(z14Left.frame).toBe(GATE_PILLAR_FRAMES.ossuary_wall);
    expect(z14Right.wallVariant).toBe('stone_wall');
    expect(z14Right.frame).toBe(GATE_PILLAR_FRAMES.stone_wall);
  });

  it('frames the Zone 1 North Archway (46..49, 39) with two stone_wall frame-0 pillars tucked onto (45, 39) and (50, 39)', () => {
    expect(ZONE_1_ARCHWAY).toEqual({ x: 46, y: 39, widthTiles: 4 });
    expect(getTileAt(map, 45, 39)?.wallVariant).toBe('stone_wall');
    expect(getTileAt(map, 50, 39)?.wallVariant).toBe('stone_wall');

    const [left, right] = getArchwayPillars(map);
    const tuck = 40 / 128;

    expect(left.wallVariant).toBe('stone_wall');
    expect(left.frame).toBe(GATE_PILLAR_FRAMES.stone_wall);
    expect(left.x).toBeCloseTo(46 - tuck, 8);
    expect(left.y).toBe(39);

    expect(right.wallVariant).toBe('stone_wall');
    expect(right.frame).toBe(GATE_PILLAR_FRAMES.stone_wall);
    expect(right.x).toBeCloseTo(49 + tuck, 8);
    expect(right.y).toBe(39);
  });
});

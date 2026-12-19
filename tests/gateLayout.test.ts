import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  getTileAt,
  type GraveyardMapData,
  type MapTile,
  type ZoneId,
} from '../src/data';
import { extractGateSpans } from '../src/game/core/gateLayout';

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

  it('extracts exactly 10 GateSpans from createGraveyardMap() covering all 24 GATE tiles cleanly', () => {
    const map = createGraveyardMap();
    const spans = extractGateSpans(map);

    expect(spans).toHaveLength(10);

    const h2 = spans.filter((s) => s.textureKey === 'gate_locked_h2');
    const h3 = spans.filter((s) => s.textureKey === 'gate_locked_h3');
    const v3 = spans.filter((s) => s.textureKey === 'gate_locked_v3');
    const singleTile = spans.filter((s) => s.spanTiles === 1);

    expect(h2).toHaveLength(6);
    expect(h3).toHaveLength(2);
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

    // Verify deterministic IDs, uniqueness, exact 24 covered tiles, zero duplicates, and 1:1 match with map GATE tiles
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
    expect(totalCovered).toBe(24);
    expect(rawGateTiles).toHaveLength(24);
    for (const gt of rawGateTiles) {
      expect(coveredTiles.has(`${gt.x},${gt.y}`)).toBe(true);
    }
  });
});

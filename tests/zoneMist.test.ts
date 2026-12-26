import { describe, expect, it } from 'vitest';
import { createGraveyardMap, getTileAt, TILE_SIZE, type ZoneId } from '../src/data';
import { resolveWallFrame, resolveWallTextureKey } from '../src/game/core/wallAutoTile';
import {
  BAYER_4X4,
  buildMistNoiseFields,
  createZoneMistLevels,
  extractVoidMistRegion,
  extractZoneMistRegions,
  isZoneUnlocked,
  LOCKABLE_ZONE_IDS,
  sampleVoidSignedDist,
  sampleZoneSignedDist,
  stepZoneMistLevels,
  VOID_MIST_EDGE_BIAS_WORLD,
  ZONE_MIST_CONFIG,
  packMistDistanceFields,
  packMistNoise,
} from '../src/game/core/zoneMist';

describe('Zone Mist Core Configuration & Constants', () => {
  it('locks the approved Cold Slate mist configuration and 4x4 Bayer matrix', () => {
    expect(LOCKABLE_ZONE_IDS).toEqual([2, 3, 4, 5]);
    expect(VOID_MIST_EDGE_BIAS_WORLD).toBe(18);
    expect(ZONE_MIST_CONFIG.pixelSize).toBe(2);
    expect(ZONE_MIST_CONFIG.driftSpeed).toBe(1.5);
    expect(ZONE_MIST_CONFIG.ditherStrength).toBe(0.45);
    expect(ZONE_MIST_CONFIG.dissolveRate).toBe(0.62);
    expect(ZONE_MIST_CONFIG.noiseSize).toBe(128);
    expect(ZONE_MIST_CONFIG.palette).toEqual({
      deep: [40, 50, 66],
      mid: [62, 76, 96],
      bright: [92, 108, 132],
      crest: [126, 144, 168],
      mote: [216, 232, 248],
    });

    expect(BAYER_4X4).toHaveLength(16);
    expect([...BAYER_4X4].sort((a, b) => a - b)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
    ]);
  });
});

describe('Deterministic Tileable Domain-Warped Mist Noise Fields', () => {
  it('builds deterministic 128x128 fields in [0, 1] with genuine variance and seamless wrapping', () => {
    const first = buildMistNoiseFields();
    const second = buildMistNoiseFields();

    expect(first.size).toBe(128);
    expect(first.deep.length).toBe(128 * 128);
    expect(first.mid.length).toBe(128 * 128);
    expect(first.upper.length).toBe(128 * 128);

    // Determinism across calls
    expect(Array.from(first.deep)).toEqual(Array.from(second.deep));
    expect(Array.from(first.mid)).toEqual(Array.from(second.mid));
    expect(Array.from(first.upper)).toEqual(Array.from(second.upper));

    // Distinct seeds produce distinct fields
    expect(Array.from(first.deep)).not.toEqual(Array.from(first.mid));
    expect(Array.from(first.mid)).not.toEqual(Array.from(first.upper));

    const size = first.size;
    for (const layer of [first.deep, first.mid, first.upper]) {
      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      let sum = 0;
      let sumSq = 0;
      let nonFiniteCount = 0;

      for (let i = 0; i < layer.length; i++) {
        const v = layer[i]!;
        if (!Number.isFinite(v)) nonFiniteCount += 1;
        if (v < min) min = v;
        if (v > max) max = v;
        sum += v;
        sumSq += v * v;
      }

      expect(nonFiniteCount).toBe(0);
      expect(min).toBeGreaterThanOrEqual(0);
      expect(max).toBeLessThanOrEqual(1);

      const mean = sum / layer.length;
      const variance = sumSq / layer.length - mean * mean;
      expect(max - min).toBeGreaterThan(0.35);
      expect(variance).toBeGreaterThan(0.005);

      // Verify seamless X and Y wrap continuity against interior 1-pixel steps
      let interiorStepSum = 0;
      let wrapXStepSum = 0;
      let wrapYStepSum = 0;
      for (let y = 0; y < size; y++) {
        wrapXStepSum += Math.abs(layer[y * size]! - layer[y * size + (size - 1)]!);
        for (let x = 0; x < size - 1; x++) {
          interiorStepSum += Math.abs(layer[y * size + x]! - layer[y * size + x + 1]!);
        }
      }
      for (let x = 0; x < size; x++) {
        wrapYStepSum += Math.abs(layer[x]! - layer[(size - 1) * size + x]!);
      }

      const avgInteriorStep = interiorStepSum / (size * (size - 1));
      const avgWrapXStep = wrapXStepSum / size;
      const avgWrapYStep = wrapYStepSum / size;
      expect(avgWrapXStep).toBeLessThan(avgInteriorStep * 2.5);
      expect(avgWrapYStep).toBeLessThan(avgInteriorStep * 2.5);
    }
  });
});

describe('Per-Zone Mist Regions, Exact Signed Distance Fields & Protruding Elements', () => {
  const map = createGraveyardMap();
  const regions = extractZoneMistRegions(map);

  it('extracts all 4 lockable Zones with valid SDF dimensions, monuments, and wall crests', () => {
    expect(regions.size).toBe(4);
    expect([...regions.keys()].sort((a, b) => a - b)).toEqual([2, 3, 4, 5]);

    for (const zoneId of LOCKABLE_ZONE_IDS) {
      const region = regions.get(zoneId)!;
      expect(region).toBeDefined();
      expect(region.zoneId).toBe(zoneId);
      expect(region.sdfSubdiv).toBe(2);
      expect(region.sdfOriginTileX).toBe(region.minTileX - 2);
      expect(region.sdfOriginTileY).toBe(region.minTileY - 2);
      expect(region.sdfWidth).toBe((region.maxTileX - region.minTileX + 5) * 2 + 1);
      expect(region.sdfHeight).toBe((region.maxTileY - region.minTileY + 5) * 2 + 1);
      expect(region.signedDistWorld.length).toBe(region.sdfWidth * region.sdfHeight);

      expect(region.monuments.length).toBeGreaterThan(0);
      expect(region.wallCrests.length).toBeGreaterThan(0);

      for (const monument of region.monuments) {
        const tile = getTileAt(map, monument.x, monument.y);
        expect(tile?.zoneId).toBe(zoneId);
        expect(tile?.type).toBe('WALL');
        expect(tile?.smallStructure).toBe(monument.smallStructure);
      }

      for (const crest of region.wallCrests) {
        const tile = getTileAt(map, crest.x, crest.y);
        expect(tile?.zoneId).toBe(zoneId);
        expect(tile?.type).toBe('WALL');
        expect(tile?.smallStructure).toBeUndefined();
        expect(crest.textureKey).toBe(
          resolveWallTextureKey(tile!.wallVariant ?? 'stone_wall', crest.x, crest.y),
        );
        expect(crest.frame).toBe(
          resolveWallFrame(map, tile!.wallVariant ?? 'stone_wall', crest.x, crest.y),
        );
        expect(crest.frame).toBeGreaterThanOrEqual(0);
        expect(crest.frame).toBeLessThanOrEqual(46);
      }
    }
  });

  it('gives strictly positive signed distance inside every Zone PLOT/ALLEY and strictly negative in the Courtyard', () => {
    for (const zoneId of LOCKABLE_ZONE_IDS) {
      const region = regions.get(zoneId)!;
      let checkedInteriorCount = 0;

      for (const tile of map.tiles) {
        const worldX = (tile.x + 0.5) * TILE_SIZE;
        const worldY = (tile.y + 0.5) * TILE_SIZE;
        const sd = sampleZoneSignedDist(region, worldX, worldY);

        if (tile.zoneId === zoneId && (tile.type === 'PLOT' || tile.type === 'ALLEY')) {
          checkedInteriorCount += 1;
          expect(sd).toBeGreaterThanOrEqual(16);
        }

        if (
          tile.type === 'CHAPEL_FLOOR' ||
          tile.type === 'CHAPEL_BUILDING' ||
          tile.type === 'STATION'
        ) {
          expect(sd).toBeLessThanOrEqual(-32);
        }
      }

      expect(checkedInteriorCount).toBeGreaterThan(100);
    }

    // Verify exact boundary, gate midpoint, edge interior, and outside-box sentinel on Zone 2
    // Zone 2 west interior edge sits at tile x = 59 (worldX = 59 * 64), gate at x = 58
    const zone2 = regions.get(2)!;
    const midY = 48.5 * TILE_SIZE;
    expect(sampleZoneSignedDist(zone2, 59.0 * TILE_SIZE, midY)).toBeCloseTo(0, 4);
    expect(sampleZoneSignedDist(zone2, 59.5 * TILE_SIZE, midY)).toBeCloseTo(32, 4);
    expect(sampleZoneSignedDist(zone2, 60.5 * TILE_SIZE, midY)).toBeCloseTo(96, 4);
    expect(sampleZoneSignedDist(zone2, 58.5 * TILE_SIZE, midY)).toBeCloseTo(-32, 4);
    expect(sampleZoneSignedDist(zone2, 58.0 * TILE_SIZE, midY)).toBeCloseTo(-64, 4);
    expect(sampleZoneSignedDist(zone2, 0, 0)).toBe(-999);
  });

  it('computes exact signed distances around Zone 3 inverted-T concave corners', () => {
    const zone3 = regions.get(3)!;

    // (35, 60): outside Zone 3 vestibule (2.5 tiles west of x=38 and 2.5 tiles north of y=63)
    const outsideVestibule = sampleZoneSignedDist(zone3, 35.5 * TILE_SIZE, 60.5 * TILE_SIZE);
    expect(outsideVestibule).toBeCloseTo(-160, 4);

    // (45, 60): inside Zone 3 vestibule (3.5 tiles south of y=57)
    const insideVestibule = sampleZoneSignedDist(zone3, 45.5 * TILE_SIZE, 60.5 * TILE_SIZE);
    expect(insideVestibule).toBeCloseTo(224, 4);

    // (32, 70): inside Zone 3 lower hall (4.5 tiles east of x=28)
    const insideLowerHall = sampleZoneSignedDist(zone3, 32.5 * TILE_SIZE, 70.5 * TILE_SIZE);
    expect(insideLowerHall).toBeCloseTo(288, 4);

    // Directly straddling the concave corner vertex at (38, 63)
    expect(sampleZoneSignedDist(zone3, 37.5 * TILE_SIZE, 62.5 * TILE_SIZE)).toBeCloseTo(-32, 4);
    expect(sampleZoneSignedDist(zone3, 38.0 * TILE_SIZE, 63.0 * TILE_SIZE)).toBeCloseTo(0, 4);
    expect(sampleZoneSignedDist(zone3, 38.5 * TILE_SIZE, 63.5 * TILE_SIZE)).toBeCloseTo(
      Math.SQRT1_2 * TILE_SIZE,
      4,
    );
  });
});

describe('Permanent Outer VOID Mist Region', () => {
  const map = createGraveyardMap();

  it('extracts fast (< 150 ms) with full map SDF bounds and all envProps as protrudingProps', () => {
    const t0 = performance.now();
    const voidRegion = extractVoidMistRegion(map);
    const elapsedMs = performance.now() - t0;

    expect(elapsedMs).toBeLessThan(150);
    expect(voidRegion.sdfOriginTileX).toBe(0);
    expect(voidRegion.sdfOriginTileY).toBe(0);
    expect(voidRegion.sdfSubdiv).toBe(2);
    expect(voidRegion.sdfWidth).toBe(map.width * 2 + 1);
    expect(voidRegion.sdfHeight).toBe(map.height * 2 + 1);
    expect(voidRegion.signedDistWorld.length).toBe(voidRegion.sdfWidth * voidRegion.sdfHeight);
    expect(voidRegion.protrudingProps.length).toBe(map.envProps.length);
    expect(voidRegion.protrudingProps).toEqual(map.envProps);
  });

  it('guarantees >= +14 opaque mist across every VOID tile & out-of-bounds, and < -24 inside playable interior', () => {
    const voidRegion = extractVoidMistRegion(map);

    // Out-of-bounds overscan must return deep-inside sentinel (+999), never -999
    expect(sampleVoidSignedDist(voidRegion, -500, -500)).toBe(999);
    expect(sampleVoidSignedDist(voidRegion, -1, 48 * TILE_SIZE)).toBe(999);
    expect(sampleVoidSignedDist(voidRegion, map.width * TILE_SIZE + 100, 48 * TILE_SIZE)).toBe(999);
    expect(sampleVoidSignedDist(voidRegion, 48 * TILE_SIZE, map.height * TILE_SIZE + 100)).toBe(999);

    // Every single map border VOID tile must remain deep inside opaque mist (no fake edge cliff!)
    expect(sampleVoidSignedDist(voidRegion, 0, 0)).toBeGreaterThanOrEqual(14);
    expect(sampleVoidSignedDist(voidRegion, (map.width - 0.5) * TILE_SIZE, 0.5 * TILE_SIZE)).toBeGreaterThanOrEqual(14);
    expect(sampleVoidSignedDist(voidRegion, 0.5 * TILE_SIZE, (map.height - 0.5) * TILE_SIZE)).toBeGreaterThanOrEqual(14);

    let voidChecked = 0;
    let playableChecked = 0;

    for (const tile of map.tiles) {
      const wx = (tile.x + 0.5) * TILE_SIZE;
      const wy = (tile.y + 0.5) * TILE_SIZE;
      const sd = sampleVoidSignedDist(voidRegion, wx, wy);

      if (tile.type === 'VOID') {
        voidChecked += 1;
        expect(sd).toBeGreaterThanOrEqual(14);
      } else if (
        tile.type === 'CHAPEL_FLOOR' ||
        tile.type === 'CHAPEL_BUILDING' ||
        tile.type === 'STATION' ||
        (tile.zoneId === 1 && (tile.type === 'ALLEY' || tile.type === 'PLOT'))
      ) {
        playableChecked += 1;
        expect(sd).toBeLessThan(-24);
      }
    }

    expect(voidChecked).toBeGreaterThan(500);
    expect(playableChecked).toBeGreaterThan(100);
  });
});

describe('Zone Unlock Helper & Mist Dissolve / Relock State Machine', () => {
  it('evaluates Zone unlock state for Zone 1, progressive unlocks, and dev overrides', () => {
    expect(isZoneUnlocked(1, 1)).toBe(true);
    expect(isZoneUnlocked(2, 1)).toBe(false);
    expect(isZoneUnlocked(2, 2)).toBe(true);
    expect(isZoneUnlocked(3, 2)).toBe(false);
    expect(isZoneUnlocked(5, 5)).toBe(true);

    const devUnlocked = new Set<ZoneId>([4]);
    expect(isZoneUnlocked(3, 1, devUnlocked)).toBe(false);
    expect(isZoneUnlocked(4, 1, devUnlocked)).toBe(true);
    expect(isZoneUnlocked(5, 1, devUnlocked)).toBe(false);
  });

  it('dissolves smoothly from 1 to 0 in ~1.62s on unlock, relocks smoothly 0 to 1, and tracks anyVisible', () => {
    // Initially only Zone 1 unlocked -> Zones 2-5 at 1
    const levels = createZoneMistLevels(new Set<ZoneId>([1]));
    expect(levels).toEqual({ 2: 1, 3: 1, 4: 1, 5: 1 });

    // Unlock Zone 4 independently while Zones 2, 3, 5 stay locked
    const z4Unlocked = new Set<ZoneId>([1, 4]);
    const midUnlock = stepZoneMistLevels(levels, z4Unlocked, 0.8);
    // Input must not be mutated
    expect(levels[4]).toBe(1);
    expect(midUnlock.levels[4]).toBeCloseTo(1 - 0.8 * ZONE_MIST_CONFIG.dissolveRate, 6);
    expect(midUnlock.levels[2]).toBe(1);
    expect(midUnlock.levels[3]).toBe(1);
    expect(midUnlock.levels[5]).toBe(1);
    expect(midUnlock.anyVisible).toBe(true);

    // Continue stepping Zone 4 to 1.62s total -> reaches exact 0 while others remain 1
    const doneZ4 = stepZoneMistLevels(midUnlock.levels, z4Unlocked, 0.82);
    expect(doneZ4.levels[4]).toBe(0);
    expect(doneZ4.levels[2]).toBe(1);
    expect(doneZ4.levels[3]).toBe(1);
    expect(doneZ4.levels[5]).toBe(1);
    expect(doneZ4.anyVisible).toBe(true);

    // Relock Zone 4 smoothly from 0 -> 1 in ~1.62s
    const midRelock = stepZoneMistLevels(doneZ4.levels, new Set<ZoneId>([1]), 0.8);
    expect(midRelock.levels[4]).toBeCloseTo(0.8 * ZONE_MIST_CONFIG.dissolveRate, 6);
    expect(midRelock.anyVisible).toBe(true);

    const doneRelock = stepZoneMistLevels(midRelock.levels, new Set<ZoneId>([1]), 0.82);
    expect(doneRelock.levels[4]).toBe(1);
    expect(doneRelock.anyVisible).toBe(true);

    // Unlock all Zones -> dissolve smoothly in 60Hz ticks (~1.62s) until anyVisible becomes false
    const allUnlocked = new Set<ZoneId>([1, 2, 3, 4, 5]);
    let cur = doneRelock.levels;
    let visible = true;
    let elapsed = 0;
    const dt = 1 / 60;
    while (visible && elapsed < 3) {
      const stepped = stepZoneMistLevels(cur, allUnlocked, dt);
      cur = stepped.levels;
      visible = stepped.anyVisible;
      elapsed += dt;
    }

    expect(visible).toBe(false);
    expect(elapsed).toBeGreaterThan(1.55);
    expect(elapsed).toBeLessThan(1.66);

    const settled = stepZoneMistLevels(cur, allUnlocked, 0.05);
    expect(settled.levels).toEqual({ 2: 0, 3: 0, 4: 0, 5: 0 });
    expect(settled.anyVisible).toBe(false);
  });
});

describe('mist textures for the GPU', () => {
  it('keeps every distance the mist depends on within half a world pixel', () => {
    const map = createGraveyardMap();
    const voidRegion = extractVoidMistRegion(map);
    const regions = extractZoneMistRegions(map);
    const { zones234, voidZone5 } = packMistDistanceFields(voidRegion, regions);
    expect([zones234.width, zones234.height]).toEqual([voidRegion.sdfWidth, voidRegion.sdfHeight]);

    const clampByte = (v: number) => Math.max(-128, Math.min(127, v));
    const channels = [
      [zones234, 0, 2],
      [zones234, 1, 3],
      [zones234, 2, 4],
      [voidZone5, 1, 5],
    ] as const;
    let worst = 0;
    for (let y = 0; y < zones234.height; y++) {
      for (let x = 0; x < zones234.width; x++) {
        const i = (y * zones234.width + x) * 4;
        const voidSd = voidRegion.signedDistWorld[y * zones234.width + x]!;
        worst = Math.max(worst, Math.abs(voidZone5.pixels[i]! - 128 - clampByte(voidSd)));
        for (const [texture, channel, zoneId] of channels) {
          const sd = sampleZoneSignedDist(regions.get(zoneId)!, (x * TILE_SIZE) / 2, (y * TILE_SIZE) / 2);
          worst = Math.max(worst, Math.abs(texture.pixels[i + channel]! - 128 - clampByte(sd)));
        }
      }
    }
    expect(worst).toBeLessThanOrEqual(0.5);
  });

  it('packs the three noise layers into opaque color channels', () => {
    const noise = buildMistNoiseFields();
    const { pixels, width } = packMistNoise(noise);
    const at = 57 * width + 23;
    expect(Math.abs(pixels[at * 4]! / 255 - noise.deep[at]!)).toBeLessThan(0.003);
    expect(Math.abs(pixels[at * 4 + 1]! / 255 - noise.mid[at]!)).toBeLessThan(0.003);
    expect(Math.abs(pixels[at * 4 + 2]! / 255 - noise.upper[at]!)).toBeLessThan(0.003);
    expect(pixels[at * 4 + 3]).toBe(255);
  });
});

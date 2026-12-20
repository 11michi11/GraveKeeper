import { describe, expect, it } from 'vitest';
import { createGraveyardMap, TILE_SIZE, type ZoneId } from '../src/data';
import {
  collectStaticMapLightSources,
  createConsecratedGraveLightSource,
  createKeeperLanternSource,
  createLanternPostLightSource,
  createLightingState,
  evaluateLightFlicker,
  LIGHTING_PRESETS,
  LIGHTING_TRANSITION_DURATION_SEC,
  resolveTargetLightingMood,
  stepLightingState,
} from '../src/game/core/lighting';

describe('Lighting Mood Resolution & Presets', () => {
  it('resolves Day (< 20:00), Dusk (>= 20:00), Night phase, and explicit QA overrides', () => {
    expect(resolveTargetLightingMood('day', 8)).toBe('day');
    expect(resolveTargetLightingMood('day', 19.99)).toBe('day');
    expect(resolveTargetLightingMood('day', 20)).toBe('dusk');
    expect(resolveTargetLightingMood('day', 22)).toBe('dusk');
    expect(resolveTargetLightingMood('targeting', 12)).toBe('day');
    expect(resolveTargetLightingMood('targeting', 21)).toBe('dusk');
    expect(resolveTargetLightingMood('night', 10)).toBe('night');
    expect(resolveTargetLightingMood('night', 21)).toBe('night');

    // Custom duskStartHour threshold
    expect(resolveTargetLightingMood('day', 18, null, 18)).toBe('dusk');
    expect(resolveTargetLightingMood('day', 17.5, null, 18)).toBe('day');

    // QA override takes highest precedence
    expect(resolveTargetLightingMood('day', 8, 'night')).toBe('night');
    expect(resolveTargetLightingMood('night', 22, 'day')).toBe('day');
    expect(resolveTargetLightingMood('night', 22, 'dusk')).toBe('dusk');
  });

  it('defines monotonically darkening Day -> Dusk -> Night presets with increasing warm glow', () => {
    expect(LIGHTING_PRESETS.day.overlayAlpha).toBe(0);
    expect(LIGHTING_PRESETS.dusk.overlayAlpha).toBeGreaterThan(LIGHTING_PRESETS.day.overlayAlpha);
    expect(LIGHTING_PRESETS.night.overlayAlpha).toBeGreaterThan(LIGHTING_PRESETS.dusk.overlayAlpha);
    expect(LIGHTING_PRESETS.night.overlayAlpha).toBeLessThan(0.8);

    expect(LIGHTING_PRESETS.dusk.warmLightIntensity).toBeGreaterThan(
      LIGHTING_PRESETS.day.warmLightIntensity,
    );
    expect(LIGHTING_PRESETS.night.warmLightIntensity).toBeGreaterThan(
      LIGHTING_PRESETS.dusk.warmLightIntensity,
    );
    expect(LIGHTING_PRESETS.night.warmLightIntensity).toBe(1);
  });
});

describe('Smooth Lighting State Transitions & Flicker', () => {
  it('smoothly crossfades Day -> Dusk -> Night over ~1.5s without mutating input state', () => {
    const initial = createLightingState('day');
    expect(initial.mood).toBe('day');
    expect(initial.overlayAlpha).toBe(0);
    expect(initial.flickerPhaseSec).toBe(0);

    // Advance partway Day -> Dusk
    let state = stepLightingState(initial, 'dusk', 0.3);
    expect(initial.overlayAlpha).toBe(0);
    expect(state.mood).toBe('dusk');
    expect(state.overlayAlpha).toBeGreaterThan(0);
    expect(state.overlayAlpha).toBeLessThan(LIGHTING_PRESETS.dusk.overlayAlpha);
    expect(state.flickerPhaseSec).toBeCloseTo(0.3, 6);

    // Run 60Hz ticks up to LIGHTING_TRANSITION_DURATION_SEC (1.5s total)
    const dt = 1 / 60;
    let elapsed = 0.3;
    while (elapsed < LIGHTING_TRANSITION_DURATION_SEC) {
      state = stepLightingState(state, 'dusk', dt);
      elapsed += dt;
    }
    expect(state.overlayAlpha).toBeCloseTo(LIGHTING_PRESETS.dusk.overlayAlpha, 1);
    expect(state.warmLightIntensity).toBeCloseTo(LIGHTING_PRESETS.dusk.warmLightIntensity, 1);

    // Transition Dusk -> Night over 1.5s + settle
    for (let i = 0; i < 120; i++) {
      state = stepLightingState(state, 'night', dt);
    }
    expect(state.mood).toBe('night');
    expect(state.overlayR).toBeCloseTo(LIGHTING_PRESETS.night.overlayR, 0);
    expect(state.overlayG).toBeCloseTo(LIGHTING_PRESETS.night.overlayG, 0);
    expect(state.overlayB).toBeCloseTo(LIGHTING_PRESETS.night.overlayB, 0);
    expect(state.overlayAlpha).toBeCloseTo(LIGHTING_PRESETS.night.overlayAlpha, 2);
    expect(state.warmLightIntensity).toBeCloseTo(LIGHTING_PRESETS.night.warmLightIntensity, 2);
    expect(state.lightRadiusScale).toBeCloseTo(LIGHTING_PRESETS.night.lightRadiusScale, 2);
  });

  it('keeps evaluateLightFlicker deterministic and strictly bounded in [1 - amp, 1 + amp]', () => {
    const lantern = createKeeperLanternSource(100, 200);
    const minExpected = 1 - lantern.flickerAmp;
    const maxExpected = 1 + lantern.flickerAmp;

    let minSeen = Number.POSITIVE_INFINITY;
    let maxSeen = Number.NEGATIVE_INFINITY;

    for (let i = 0; i < 500; i++) {
      const t = i * 0.05;
      const val = evaluateLightFlicker(lantern, t);
      expect(val).toBeGreaterThanOrEqual(minExpected - 1e-9);
      expect(val).toBeLessThanOrEqual(maxExpected + 1e-9);
      expect(evaluateLightFlicker(lantern, t)).toBe(val);
      if (val < minSeen) minSeen = val;
      if (val > maxSeen) maxSeen = val;
    }

    expect(maxSeen - minSeen).toBeGreaterThan(lantern.flickerAmp * 0.8);
  });
});

describe('World Light Source Collection & Dynamic Factories', () => {
  const map = createGraveyardMap();

  it('collects Chapel windows, all 6 Courtyard lanterns, and only unlocked-Zone braziers', () => {
    const allBraziers = map.tiles.filter((t) => t.smallStructure === 'brazier');
    expect(allBraziers.length).toBeGreaterThan(0);

    const lockedBraziers = allBraziers.filter((t) => t.zoneId !== undefined && t.zoneId > 1);
    expect(lockedBraziers.length).toBeGreaterThan(0);

    const zone1Only = collectStaticMapLightSources(map, new Set<ZoneId>([1]));
    const chapelWindowsZ1 = zone1Only.filter((s) => s.kind === 'chapel_window');
    const courtyardLanternsZ1 = zone1Only.filter((s) => s.kind === 'courtyard_lantern');
    const braziersZ1 = zone1Only.filter((s) => s.kind === 'brazier');

    expect(chapelWindowsZ1.length).toBeGreaterThanOrEqual(3);
    expect(courtyardLanternsZ1.length).toBe(map.courtyardLanterns.length);
    expect(courtyardLanternsZ1.length).toBe(6);

    const expectedZ1Braziers = allBraziers.filter((t) => t.zoneId === 1).length;
    expect(braziersZ1.length).toBe(expectedZ1Braziers);

    const allUnlocked = collectStaticMapLightSources(map, new Set<ZoneId>([1, 2, 3, 4, 5]));
    const braziersAll = allUnlocked.filter((s) => s.kind === 'brazier');
    expect(braziersAll.length).toBe(allBraziers.length);
    expect(braziersAll.length).toBeGreaterThan(braziersZ1.length);
  });

  it('creates dynamic keeper lantern, consecrated grave candle, and lantern post sources', () => {
    const keeper = createKeeperLanternSource(320, 640);
    expect(keeper.kind).toBe('keeper_lantern');
    expect(keeper.worldX).toBe(320);
    expect(keeper.worldY).toBe(640);
    expect(keeper.radiusWorld).toBe(235);

    const grave = createConsecratedGraveLightSource('p_1', 10, 12);
    expect(grave.kind).toBe('consecrated_grave');
    expect(grave.worldX).toBe(10.5 * TILE_SIZE);
    expect(grave.worldY).toBe(12.5 * TILE_SIZE);
    expect(grave.radiusWorld).toBe(105);

    const post = createLanternPostLightSource('40_40', 40, 41);
    expect(post.kind).toBe('lantern_post');
    expect(post.worldX).toBe(40.5 * TILE_SIZE);
    expect(post.worldY).toBe(41.5 * TILE_SIZE);
    expect(post.radiusWorld).toBeCloseTo(2.6 * TILE_SIZE, 5);

    const customPost = createLanternPostLightSource('40_40', 40, 41, 3.2);
    expect(customPost.radiusWorld).toBeCloseTo(3.2 * TILE_SIZE, 5);
  });
});

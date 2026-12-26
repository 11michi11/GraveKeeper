import { describe, expect, it } from 'vitest';
import {
  getAutoZoom,
  getNextZoomLevel,
  getScreenPin,
  loadZoomLevel,
  MAX_ZOOM_LEVEL,
  MIN_ZOOM_LEVEL,
  saveZoomLevel,
  ZOOM_STORAGE_KEY,
} from '../src/game/core/cameraZoom';

const storageWith = (value: string | null) => ({ getItem: () => value });

describe('camera zoom', () => {
  it('shows about ten squares from top to bottom on phones and never exceeds 1', () => {
    expect(getAutoZoom(832, 354)).toBeCloseTo(0.54, 2);
    expect(getAutoZoom(568, 320)).toBeCloseTo(0.49, 2);
    expect(getAutoZoom(1280, 720)).toBe(1);
    expect(getAutoZoom(3440, 1277)).toBe(1);
    expect(getAutoZoom(0, 0)).toBe(1);
  });

  it('zooms about 10% per notch, wheel up closer, in and out alike', () => {
    expect(getNextZoomLevel(1, -100)).toBeCloseTo(1.1);
    expect(getNextZoomLevel(getNextZoomLevel(1, -100), 100)).toBeCloseTo(1);
    expect(getNextZoomLevel(1, -3, 1)).toBeCloseTo(getNextZoomLevel(1, -99));
    expect(getNextZoomLevel(1, -10000)).toBeCloseTo(1.1);
    expect(getNextZoomLevel(1, -1, 2)).toBeCloseTo(1.1);
    // Ten small trackpad events are one notch.
    let level = 1;
    for (let i = 0; i < 10; i++) level = getNextZoomLevel(level, -10);
    expect(level).toBeCloseTo(1.1);
  });

  it('holds the limits', () => {
    let level = 1;
    for (let i = 0; i < 20; i++) level = getNextZoomLevel(level, -100);
    expect(level).toBe(MAX_ZOOM_LEVEL);
    for (let i = 0; i < 20; i++) level = getNextZoomLevel(level, 100);
    expect(level).toBe(MIN_ZOOM_LEVEL);
  });

  it('keeps the level and ignores broken content', () => {
    const items = new Map<string, string>();
    saveZoomLevel(1.21, { setItem: (key, value) => void items.set(key, value) });
    expect(loadZoomLevel({ getItem: (key) => items.get(key) ?? null })).toBe(1.21);
    expect(items.has(ZOOM_STORAGE_KEY)).toBe(true);
    for (const broken of [null, '', 'abc', 'NaN', '-2', '{}']) {
      expect(loadZoomLevel(storageWith(broken))).toBe(1);
    }
    expect(loadZoomLevel(storageWith('9'))).toBe(MAX_ZOOM_LEVEL);
    expect(loadZoomLevel(null)).toBe(1);
    const failing = () => {
      throw new Error('blocked');
    };
    expect(loadZoomLevel({ getItem: failing })).toBe(1);
    expect(() => saveZoomLevel(1, { setItem: failing })).not.toThrow();
  });

  it('pins screen coordinates against the zoom around the middle', () => {
    for (const zoom of [0.49, 1, 1.5]) {
      const pin = getScreenPin(832, 354, zoom);
      // Phaser draws an object point at middle + (point - middle) * zoom.
      expect(416 + (pin.x + 100 * pin.scale - 416) * zoom).toBeCloseTo(100);
      expect(177 + (pin.y + 300 * pin.scale - 177) * zoom).toBeCloseTo(300);
    }
  });
});

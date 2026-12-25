import { describe, expect, it } from 'vitest';
import {
  FALL_MIN_STEP,
  FALL_TIME_JITTER,
  getFallPattern,
} from '../src/game/core/fallPattern';

/** The sizes the skills use, and a large one. */
const CASES: [count: number, durationSec: number][] = [
  [8, 0.08],
  [7, 0.1],
  [14, 0.52],
  [20, 3.7],
  [110, 2.9],
];

describe('getFallPattern', () => {
  it('gives the same landings on every call and uses no Math.random', () => {
    const random = Math.random;
    Math.random = () => {
      throw new Error('Math.random');
    };
    try {
      const first = getFallPattern(33, 1.5);
      expect(getFallPattern(33, 1.5)).toEqual(first);
    } finally {
      Math.random = random;
    }
  });

  it.each(CASES)('%i landings in %s s stay in the disc, spread in time and place', (count, sec) => {
    const pattern = getFallPattern(count, sec);
    expect(pattern).toHaveLength(count);
    const slot = sec / count;
    pattern.forEach((p, i) => {
      expect(Math.hypot(p.x, p.y)).toBeLessThanOrEqual(1);
      expect(p.timeSec).toBeGreaterThan(0);
      expect(p.timeSec).toBeLessThan(sec);
      const previous = pattern[i - 1];
      if (previous) {
        const gap = p.timeSec - previous.timeSec;
        expect(gap).toBeGreaterThanOrEqual(slot * (1 - 2 * FALL_TIME_JITTER) - 1e-9);
        expect(gap).toBeLessThanOrEqual(slot * (1 + 2 * FALL_TIME_JITTER) + 1e-9);
        expect(Math.hypot(p.x - previous.x, p.y - previous.y)).toBeGreaterThanOrEqual(
          FALL_MIN_STEP - 1e-9,
        );
      }
    });
  });

  it('spreads evenly over equal areas', () => {
    const pattern = getFallPattern(110, 2.9);
    const inner = pattern.filter((p) => Math.hypot(p.x, p.y) < Math.SQRT1_2).length;
    expect(inner / pattern.length).toBeGreaterThan(0.38);
    expect(inner / pattern.length).toBeLessThan(0.62);
    const sectors = [0, 0, 0, 0, 0, 0];
    for (const p of pattern) {
      const turn = (Math.atan2(p.y, p.x) / (Math.PI * 2) + 1) % 1;
      sectors[Math.floor(turn * 6)]! += 1;
    }
    for (const n of sectors) {
      expect(n).toBeGreaterThanOrEqual(12);
      expect(n).toBeLessThanOrEqual(25);
    }
    // No sweep: the first half of the rain already covers both halves of the circle.
    const early = pattern.slice(0, 55);
    for (const half of [early.filter((p) => p.x < 0), early.filter((p) => p.y < 0)]) {
      expect(half.length).toBeGreaterThan(16);
      expect(half.length).toBeLessThan(39);
    }
  });
});

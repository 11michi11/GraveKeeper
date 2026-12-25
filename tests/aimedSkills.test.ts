import { describe, expect, it } from 'vitest';
import { SKILLS } from '../src/data';
import {
  clampToRange,
  countTicksDue,
  getAimAngle,
  getTickDamage,
  isInCircle,
  isOnLine,
} from '../src/game/core/aimedSkills';

const ORIGIN = { x: 1000, y: 1000 };

describe('aimed skills', () => {
  it('keeps a target inside the range and does not move a near one', () => {
    expect(clampToRange('hallowed_chains', ORIGIN, { x: 1100, y: 1000 })).toEqual({
      x: 1100,
      y: 1000,
    });
    const far = clampToRange('hallowed_chains', ORIGIN, { x: 1000, y: 5000 });
    expect(far.x).toBeCloseTo(1000);
    expect(far.y).toBeCloseTo(1000 + SKILLS.hallowed_chains.rangePx);
  });

  it('aims from the chest and keeps the last angle on the chest itself', () => {
    expect(getAimAngle(ORIGIN, { x: 1300, y: 955 }, 2)).toBeCloseTo(0);
    expect(getAimAngle(ORIGIN, { x: 1002, y: 955 }, 2)).toBe(2);
  });

  it('counts a zombie whose shadow touches the circle', () => {
    expect(isInCircle(ORIGIN, 176, { x: 1190, y: 1000 }, 14)).toBe(true);
    expect(isInCircle(ORIGIN, 176, { x: 1191, y: 1000 }, 14)).toBe(false);
  });

  it('hits bodies along the line, not beside, behind or past its end', () => {
    const hits = (x: number, y: number, length = 832): boolean =>
      isOnLine(ORIGIN, 0, length, 32, { x, y }, 'shambler');
    expect(hits(1400, 1000)).toBe(true);
    expect(hits(1400, 1040)).toBe(true);
    expect(hits(1400, 1100)).toBe(false);
    expect(hits(900, 1000)).toBe(false);
    expect(hits(1400, 1000, 300)).toBe(false);
  });

  it('spreads damage over whole-number ticks that add up', () => {
    for (const [total, ticks] of [[220, 10], [275, 10], [162, 9], [203, 9]] as const) {
      const hits = Array.from({ length: ticks }, (_, i) => getTickDamage(total, ticks, i));
      expect(hits.reduce((sum, hit) => sum + hit, 0)).toBe(total);
      expect(hits.every(Number.isInteger)).toBe(true);
    }
  });
});

describe('countTicksDue', () => {
  it('lands every tick of an effect summed from frame times, and no extra one', () => {
    let ageSec = 0;
    for (let i = 0; i < 180; i++) ageSec += 1 / 60;
    expect(countTicksDue(ageSec, 0.3, 10)).toBe(10);
    expect(countTicksDue(ageSec, 0.5, 9)).toBe(6);
    expect(countTicksDue(0.29, 0.3, 10)).toBe(0);
    expect(countTicksDue(60, 0.3, 10)).toBe(10);
  });
});

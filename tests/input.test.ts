import { describe, expect, it } from 'vitest';
import {
  normalizeDigitalAxes,
  normalizeStickVector,
  STICK_DEADZONE,
  STICK_MAX_RADIUS,
  DAY_FIRE_HOLD_SEC,
  isMousePressFiring,
  isMouseReleaseSelecting,
  TAP_MAX_DRAG_PX,
} from '../src/input/inputMath';

describe('unified input vector math', () => {
  it('applies deadzone and clamps virtual stick vectors cleanly', () => {
    const insideDeadzone = normalizeStickVector(3, 2, STICK_MAX_RADIUS, STICK_DEADZONE);
    expect(insideDeadzone).toEqual({ x: 0, y: 0, magnitude: 0 });

    const fullRight = normalizeStickVector(200, 0, STICK_MAX_RADIUS, STICK_DEADZONE);
    expect(fullRight.x).toBeCloseTo(1, 4);
    expect(fullRight.y).toBeCloseTo(0, 4);
    expect(fullRight.magnitude).toBe(1);

    const midDiag = normalizeStickVector(40, 40, STICK_MAX_RADIUS, STICK_DEADZONE);
    expect(Math.hypot(midDiag.x, midDiag.y)).toBeLessThanOrEqual(1.0001);
    expect(midDiag.x).toBeCloseTo(midDiag.y, 4);
  });

  it('normalizes diagonal WASD input so diagonal speed matches cardinal speed', () => {
    const zero = normalizeDigitalAxes(0, 0);
    expect(zero).toEqual({ x: 0, y: 0 });

    const diag = normalizeDigitalAxes(1, -1);
    expect(Math.hypot(diag.x, diag.y)).toBeCloseTo(1, 5);
    expect(diag.x).toBeCloseTo(Math.SQRT1_2, 5);
    expect(diag.y).toBeCloseTo(-Math.SQRT1_2, 5);
  });
});

describe('shooting by Day with the mouse', () => {
  it('fires at once at Night and only after the hold time by Day', () => {
    expect(isMousePressFiring('night', false, 0)).toBe(true);
    expect(isMousePressFiring('day', false, DAY_FIRE_HOLD_SEC - 0.01)).toBe(false);
    expect(isMousePressFiring('day', false, DAY_FIRE_HOLD_SEC)).toBe(true);
    expect(isMousePressFiring('day', true, 5)).toBe(false);
  });

  it('selects on a short press, never after firing', () => {
    expect(isMouseReleaseSelecting('day', false, 0.1, 0, false)).toBe(true);
    expect(isMouseReleaseSelecting('day', false, DAY_FIRE_HOLD_SEC, 0, false)).toBe(false);
    expect(isMouseReleaseSelecting('day', false, 0.1, 0, true)).toBe(false);
    expect(isMouseReleaseSelecting('day', false, 0.1, TAP_MAX_DRAG_PX + 1, false)).toBe(false);
    expect(isMouseReleaseSelecting('night', false, 0.1, 0, false)).toBe(false);
  });

  it('places on any press length in Build Mode', () => {
    expect(isMouseReleaseSelecting('day', true, 2, 0, false)).toBe(true);
  });
});

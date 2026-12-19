import { describe, expect, it } from 'vitest';
import { DAY_END_HOUR, DAY_START_HOUR, TILE_SIZE, TOTAL_PLOTS } from '../src/data';
import {
  advanceClockForFuneral,
  canFitFuneralInDaylight,
  canStartNight,
  formatClockHours,
  getFuneralDurationHours,
  INTERACTION_RANGE_TILES,
  isDuskReached,
  isWithinInteractionRange,
  startNextDay,
} from '../src/game/core/dayLoop';

describe('daylight clock, tool duration, dusk, and interaction range', () => {
  it('computes funeral duration across all tool levels (clamped) and rare tools', () => {
    expect(getFuneralDurationHours(-3, null)).toBe(4.0);
    expect(getFuneralDurationHours(0, null)).toBe(4.0);
    expect(getFuneralDurationHours(1, null)).toBe(3.5);
    expect(getFuneralDurationHours(2, null)).toBe(3.0);
    expect(getFuneralDurationHours(3, null)).toBe(2.5);
    expect(getFuneralDurationHours(4, null)).toBe(2.0);
    expect(getFuneralDurationHours(99, null)).toBe(2.0);

    // Rare funeral tools reduce duration by 0.5h
    expect(getFuneralDurationHours(0, 'blessed_spade')).toBe(3.5);
    expect(getFuneralDurationHours(4, 'blessed_spade')).toBe(1.5);
    expect(getFuneralDurationHours(0, 'gilded_shovel')).toBe(3.5);
    expect(getFuneralDurationHours(4, 'gilded_shovel')).toBe(1.5);

    // Rare firearms do not modify funeral duration
    expect(getFuneralDurationHours(2, 'hellfire_blunderbuss')).toBe(3.0);
  });

  it('enforces strict 08:00-22:00 no-overtime daylight checks with exact 0.5h arithmetic', () => {
    expect(canFitFuneralInDaylight(8, 4.0)).toBe(true);
    expect(canFitFuneralInDaylight(18, 4.0)).toBe(true); // 18:00 + 4.0h = 22:00 exact
    expect(canFitFuneralInDaylight(18.5, 4.0)).toBe(false); // 22:30 rejected
    expect(canFitFuneralInDaylight(18.5, 3.5)).toBe(true); // 22:00 exact
    expect(canFitFuneralInDaylight(19.0, 3.5)).toBe(false); // 22:30 rejected
    expect(canFitFuneralInDaylight(20.0, 2.0)).toBe(true); // 22:00 exact
    expect(canFitFuneralInDaylight(20.5, 2.0)).toBe(false);

    expect(advanceClockForFuneral(8, 3.5)).toBe(11.5);
    expect(advanceClockForFuneral(18, 4.0)).toBe(DAY_END_HOUR);
    expect(() => advanceClockForFuneral(18.5, 4.0)).toThrow();
  });

  it('detects Dusk accurately based on remaining daylight vs current funeral duration', () => {
    expect(isDuskReached(18, 4.0)).toBe(false);
    expect(isDuskReached(20, 4.0)).toBe(true);
    expect(isDuskReached(18.5, 3.5)).toBe(false);
    expect(isDuskReached(19.0, 3.5)).toBe(true);
    expect(isDuskReached(22.0, 1.5)).toBe(true);
  });

  it('enforces mandatory 1-funeral check and waives it automatically at 100/100 filled plots', () => {
    expect(canStartNight(0, 0)).toBe(false);
    expect(canStartNight(0, 99)).toBe(false);
    expect(canStartNight(1, 1)).toBe(true);
    expect(canStartNight(3, 50)).toBe(true);

    // 100/100 filled plots: waived even with 0 funerals done today
    expect(canStartNight(0, TOTAL_PLOTS)).toBe(true);
    expect(canStartNight(0, 10, 10)).toBe(true);
  });

  it('transitions to next day cleanly via startNextDay', () => {
    const day2 = startNextDay(1, 0, 3);
    expect(day2).toEqual({
      dayNumber: 2,
      nightsSurvived: 1,
      clockHours: DAY_START_HOUR,
      funeralsDoneToday: 0,
      canStartNight: false,
    });

    const endgameDay = startNextDay(35, 34, TOTAL_PLOTS);
    expect(endgameDay).toEqual({
      dayNumber: 36,
      nightsSurvived: 35,
      clockHours: DAY_START_HOUR,
      funeralsDoneToday: 0,
      canStartNight: true,
    });
  });

  it('checks Euclidean interaction range for 1x1 plots and multi-square stations', () => {
    expect(INTERACTION_RANGE_TILES).toBe(2.5);
    const maxPx = INTERACTION_RANGE_TILES * TILE_SIZE; // 160 px

    // 1x1 plot at (10, 10) -> world rect [640..704, 640..704]
    // Standing inside plot rect (dist 0)
    expect(isWithinInteractionRange(10.5 * TILE_SIZE, 10.5 * TILE_SIZE, 10, 10)).toBe(true);
    // Standing right at 2.5 tiles east of east edge (704 + 160 = 864)
    expect(isWithinInteractionRange(11 * TILE_SIZE + maxPx, 10.5 * TILE_SIZE, 10, 10)).toBe(true);
    // Standing slightly beyond 2.5 tiles east
    expect(isWithinInteractionRange(11 * TILE_SIZE + maxPx + 2, 10.5 * TILE_SIZE, 10, 10)).toBe(
      false,
    );

    // 3x2 Blacksmith station at (39, 42) -> world rect [2496..2688, 2688..2816]
    // Adjacent to far right edge at x = 42 * 64 + 160, y = 43 * 64 -> dist = 160 <= 160
    expect(
      isWithinInteractionRange(42 * TILE_SIZE + maxPx, 43 * TILE_SIZE, 39, 42, 3, 2),
    ).toBe(true);
    // Diagonal corner check: (dx = 2 tiles, dy = 2 tiles) -> hypot = 2.828 tiles > 2.5 tiles
    expect(
      isWithinInteractionRange(
        42 * TILE_SIZE + 2 * TILE_SIZE,
        44 * TILE_SIZE + 2 * TILE_SIZE,
        39,
        42,
        3,
        2,
      ),
    ).toBe(false);
    // Diagonal corner inside: (dx = 1.5 tiles, dy = 2.0 tiles) -> hypot = 2.5 tiles exact
    expect(
      isWithinInteractionRange(
        42 * TILE_SIZE + 1.5 * TILE_SIZE,
        44 * TILE_SIZE + 2.0 * TILE_SIZE,
        39,
        42,
        3,
        2,
      ),
    ).toBe(true);

    // 2x2 Chapel Bell station at (55, 52) -> world rect [3520..3648, 3328..3456]
    expect(
      isWithinInteractionRange(55 * TILE_SIZE - maxPx, 53 * TILE_SIZE, 55, 52, 2, 2),
    ).toBe(true);
    expect(
      isWithinInteractionRange(55 * TILE_SIZE - maxPx - 1, 53 * TILE_SIZE, 55, 52, 2, 2),
    ).toBe(false);
  });

  it('formats fractional clock hours to HH:MM strings', () => {
    expect(formatClockHours(8)).toBe('08:00');
    expect(formatClockHours(9.5)).toBe('09:30');
    expect(formatClockHours(11.5)).toBe('11:30');
    expect(formatClockHours(18)).toBe('18:00');
    expect(formatClockHours(22)).toBe('22:00');
  });
});

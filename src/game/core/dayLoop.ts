import {
  DAY_END_HOUR,
  DAY_START_HOUR,
  DUSK_START_HOUR,
  FUNERAL_TOOLS,
  RARE_ITEMS,
  RARE_SPADE_HOURS_SAVED,
  TILE_SIZE,
  TOTAL_PLOTS,
  type RareToolId,
} from '../../data';

export { DUSK_START_HOUR };

export const INTERACTION_RANGE_TILES = 2.5;

export interface NextDayState {
  readonly dayNumber: number;
  readonly nightsSurvived: number;
  readonly clockHours: number;
  readonly funeralsDoneToday: number;
  readonly canStartNight: boolean;
}

/** A rare spade is used instead of the own one, so the own level then does not count. */
export function getFuneralDurationHours(
  funeralToolLevel: number,
  equippedRareTool: RareToolId | null,
): number {
  const level = equippedRareTool ? RARE_ITEMS[equippedRareTool].spadeLevel : funeralToolLevel;
  const clampedIndex = Math.max(0, Math.min(FUNERAL_TOOLS.length - 1, Math.floor(level)));
  const hours = FUNERAL_TOOLS[clampedIndex]!.hoursPerFuneral;

  return equippedRareTool ? hours - RARE_SPADE_HOURS_SAVED : hours;
}

export function canFitFuneralInDaylight(
  clockHours: number,
  durationHours: number,
): boolean {
  return clockHours + durationHours <= DAY_END_HOUR;
}

/**
 * Dusk begins at 20:00 (DUSK_START_HOUR) or whenever remaining daylight is
 * insufficient to fit another funeral before 22:00.
 * Night itself is never triggered automatically.
 */
export function isDuskReached(clockHours: number, durationHours = 0): boolean {
  return clockHours >= DUSK_START_HOUR || !canFitFuneralInDaylight(clockHours, durationHours);
}

export function advanceClockForFuneral(
  clockHours: number,
  durationHours: number,
): number {
  if (!canFitFuneralInDaylight(clockHours, durationHours)) {
    throw new Error(
      `Funeral duration (${durationHours}h) from ${formatClockHours(clockHours)} exceeds daylight end (${formatClockHours(DAY_END_HOUR)}).`,
    );
  }
  return clockHours + durationHours;
}

export function canStartNight(
  funeralsDoneToday: number,
  totalFilledPlots: number,
  totalPlots = TOTAL_PLOTS,
): boolean {
  return funeralsDoneToday >= 1 || totalFilledPlots >= totalPlots;
}

export function startNextDay(
  dayNumber: number,
  nightsSurvived: number,
  totalFilledPlots: number,
  totalPlots = TOTAL_PLOTS,
): NextDayState {
  return {
    dayNumber: dayNumber + 1,
    nightsSurvived: nightsSurvived + 1,
    clockHours: DAY_START_HOUR,
    funeralsDoneToday: 0,
    canStartNight: canStartNight(0, totalFilledPlots, totalPlots),
  };
}

export function isWithinInteractionRange(
  playerWorldX: number,
  playerWorldY: number,
  targetTileX: number,
  targetTileY: number,
  widthTiles = 1,
  heightTiles = 1,
  maxRangeTiles = INTERACTION_RANGE_TILES,
): boolean {
  const minX = targetTileX * TILE_SIZE;
  const maxX = (targetTileX + widthTiles) * TILE_SIZE;
  const minY = targetTileY * TILE_SIZE;
  const maxY = (targetTileY + heightTiles) * TILE_SIZE;

  const closestX = Math.max(minX, Math.min(maxX, playerWorldX));
  const closestY = Math.max(minY, Math.min(maxY, playerWorldY));

  const dist = Math.hypot(playerWorldX - closestX, playerWorldY - closestY);
  return dist <= maxRangeTiles * TILE_SIZE + 0.001;
}

export function formatClockHours(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(wholeHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

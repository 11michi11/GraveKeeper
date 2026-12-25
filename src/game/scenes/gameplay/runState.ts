import {
  KEEPER_BASE_STATS,
  type FacingDirection,
  type LightingMood,
  type Phase,
  type ZoneId,
} from '../../../data';
import { createInitialDayState, type DaySimulationState } from '../../core/graves';
import { isZoneUnlocked } from '../../core/zoneMist';

const ALL_ZONE_IDS: readonly ZoneId[] = [1, 2, 3, 4, 5];

export const FACING_ANGLES: Record<FacingDirection, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

export interface RunStats {
  totalFunerals: number;
  gravesConsecrated: number;
  zombiesSlain: number;
}

/** Everything about the current run that the scene modules share. Plain data only. */
export interface RunState {
  phase: Phase;
  day: DaySimulationState;
  /** Zones open by progress or a QA toggle; see refreshUnlockedZones. */
  unlockedZones: ReadonlySet<ZoneId>;
  keeper: { x: number; y: number; hp: number; mana: number; facing: FacingDirection };
  zombiesRemaining: number;
  stats: RunStats;
  // TEMPORARY QA: independent Zone unlock & lighting mood toggles for inspection
  devUnlockedZones: Set<ZoneId>;
  devLighting: LightingMood | null;
}

export function createRunState(): RunState {
  const run: RunState = {
    phase: 'day',
    day: createInitialDayState(),
    unlockedZones: new Set<ZoneId>(),
    keeper: {
      x: 0,
      y: 0,
      hp: KEEPER_BASE_STATS.baseHp,
      mana: KEEPER_BASE_STATS.baseMaxMana,
      facing: 'down',
    },
    zombiesRemaining: 0,
    stats: { totalFunerals: 0, gravesConsecrated: 0, zombiesSlain: 0 },
    devUnlockedZones: new Set<ZoneId>(),
    devLighting: null,
  };
  refreshUnlockedZones(run);
  return run;
}

/** Puts the run back to its first day, in place. The scene places the Keeper. */
export function resetRun(run: RunState): void {
  run.phase = 'day';
  run.day = createInitialDayState();
  run.keeper.hp = KEEPER_BASE_STATS.baseHp;
  run.keeper.mana = KEEPER_BASE_STATS.baseMaxMana;
  run.keeper.facing = 'down';
  run.zombiesRemaining = 0;
  run.stats = { totalFunerals: 0, gravesConsecrated: 0, zombiesSlain: 0 };
  run.devUnlockedZones.clear();
  run.devLighting = null;
  refreshUnlockedZones(run);
}

/** Call after the unlocked Zone or a QA toggle changes. */
export function refreshUnlockedZones(run: RunState): void {
  const unlocked = new Set<ZoneId>();
  for (const zoneId of ALL_ZONE_IDS) {
    if (isZoneUnlocked(zoneId, run.day.unlockedZone, run.devUnlockedZones)) {
      unlocked.add(zoneId);
    }
  }
  run.unlockedZones = unlocked;
}

export function getMaxUnlockedZone(run: RunState): ZoneId {
  let maxZone: ZoneId = run.day.unlockedZone;
  for (const zoneId of run.devUnlockedZones) {
    if (zoneId > maxZone) {
      maxZone = zoneId;
    }
  }
  return maxZone;
}

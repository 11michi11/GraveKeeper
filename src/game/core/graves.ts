import {
  DAY_START_HOUR,
  getZoneById,
  RARE_ITEMS,
  type PlotPlacement,
  type PlotTier,
  type RareItemId,
  type ZombieArchetypeId,
  type ZoneId,
} from '../../data';
import {
  advanceClockForFuneral,
  canFitFuneralInDaylight,
  getFuneralDurationHours,
  isDuskReached,
} from './dayLoop';
import {
  applyConsecrationEconomy,
  applyFuneralEconomy,
  getPlotTierConfig,
  type ResourceWallet,
} from './economy';

export interface GraveRecord {
  readonly plotId: string;
  readonly zoneId: ZoneId;
  readonly tileX: number;
  readonly tileY: number;
  readonly plotTier: PlotTier;
  readonly consecrated: boolean;
  readonly zombieArchetype: ZombieArchetypeId;
  readonly toolWeakeningPct: number;
}

export interface DaySimulationState {
  readonly dayNumber: number;
  readonly nightsSurvived: number;
  readonly clockHours: number;
  readonly funeralsDoneToday: number;
  readonly unlockedZone: ZoneId;
  readonly wallet: ResourceWallet;
  readonly funeralToolLevel: number;
  readonly equippedRareTool: RareItemId | null;
  readonly graves: ReadonlyMap<string, GraveRecord>;
}

export interface PerformFuneralOptions {
  readonly plotTier: PlotTier;
  readonly useRelic: boolean;
  readonly rng?: () => number;
}

export type PerformFuneralResult =
  | {
      readonly ok: true;
      readonly state: DaySimulationState;
      readonly grave: GraveRecord;
      readonly goldSpent: number;
      readonly goldEarned: number;
      readonly faithEarned: number;
      readonly relicsSpent: number;
      readonly durationHours: number;
      readonly unlockedNewZone: ZoneId | null;
      readonly duskNewlyReached: boolean;
    }
  | {
      readonly ok: false;
      readonly reason: string;
    };

export type ConsecrateGraveResult =
  | {
      readonly ok: true;
      readonly state: DaySimulationState;
      readonly grave: GraveRecord;
      readonly faithSpent: number;
      readonly relicsSpent: number;
    }
  | {
      readonly ok: false;
      readonly reason: string;
    };

const ARCHETYPE_ORDER: readonly ZombieArchetypeId[] = [
  'shambler',
  'ghoul',
  'blight_spitter',
  'dread_brute',
];

export function createInitialDayState(): DaySimulationState {
  return {
    dayNumber: 1,
    nightsSurvived: 0,
    clockHours: DAY_START_HOUR,
    funeralsDoneToday: 0,
    unlockedZone: 1,
    wallet: { gold: 0, faith: 0, relics: 0 },
    funeralToolLevel: 0,
    equippedRareTool: null,
    graves: new Map(),
  };
}

export function rollZoneZombieArchetype(
  zoneId: ZoneId,
  rng: () => number = Math.random,
): ZombieArchetypeId {
  const weights = getZoneById(zoneId).spawnWeights;
  let totalWeight = 0;
  let lastPositive: ZombieArchetypeId = 'shambler';

  for (const archetype of ARCHETYPE_ORDER) {
    const weight = weights[archetype];
    if (weight > 0) {
      totalWeight += weight;
      lastPositive = archetype;
    }
  }

  const clampedRoll = Math.max(0, Math.min(1 - Number.EPSILON, rng()));
  let cumulative = 0;

  for (const archetype of ARCHETYPE_ORDER) {
    const weight = weights[archetype];
    if (weight <= 0) {
      continue;
    }
    cumulative += weight;
    if (clampedRoll < cumulative / totalWeight) {
      return archetype;
    }
  }

  return lastPositive;
}

export function countZoneFilledPlots(
  graves: ReadonlyMap<string, GraveRecord>,
  zoneId: ZoneId,
): number {
  let count = 0;
  for (const grave of graves.values()) {
    if (grave.zoneId === zoneId) {
      count += 1;
    }
  }
  return count;
}

export function countRemainingPlotsInZone(
  graves: ReadonlyMap<string, GraveRecord>,
  zoneId: ZoneId,
): number {
  const zone = getZoneById(zoneId);
  return Math.max(0, zone.plotsAdded - countZoneFilledPlots(graves, zoneId));
}

export function countActiveUnconsecratedGraves(
  graves: ReadonlyMap<string, GraveRecord>,
): number {
  let count = 0;
  for (const grave of graves.values()) {
    if (!grave.consecrated) {
      count += 1;
    }
  }
  return count;
}

export function performFuneral(
  state: DaySimulationState,
  plot: PlotPlacement,
  options: PerformFuneralOptions,
): PerformFuneralResult {
  if (plot.zoneId > state.unlockedZone) {
    return {
      ok: false,
      reason: `Plot ${plot.plotId} is in locked Zone ${plot.zoneId}.`,
    };
  }

  if (state.graves.has(plot.plotId)) {
    return {
      ok: false,
      reason: `Plot ${plot.plotId} is already occupied.`,
    };
  }

  const tierConfig = getPlotTierConfig(options.plotTier);
  if (tierConfig.unlockZone > state.unlockedZone) {
    return {
      ok: false,
      reason: `${tierConfig.name} (Tier ${options.plotTier}) requires Zone ${tierConfig.unlockZone}.`,
    };
  }

  const durationHours = getFuneralDurationHours(
    state.funeralToolLevel,
    state.equippedRareTool,
  );
  if (!canFitFuneralInDaylight(state.clockHours, durationHours)) {
    return {
      ok: false,
      reason: `Not enough daylight remaining for a ${durationHours}h funeral.`,
    };
  }

  const econ = applyFuneralEconomy(
    state.wallet,
    plot.zoneId,
    options.plotTier,
    options.useRelic,
    state.equippedRareTool,
  );
  if (!econ.ok) {
    return econ;
  }

  const rareItem = state.equippedRareTool ? RARE_ITEMS[state.equippedRareTool] : null;
  const toolWeakeningPct =
    rareItem?.slot === 'funeral_tool' ? (rareItem.graveWeakeningPct ?? 0) : 0;

  const grave: GraveRecord = {
    plotId: plot.plotId,
    zoneId: plot.zoneId,
    tileX: plot.x,
    tileY: plot.y,
    plotTier: options.plotTier,
    consecrated: options.useRelic,
    zombieArchetype: rollZoneZombieArchetype(plot.zoneId, options.rng),
    toolWeakeningPct,
  };

  const nextGraves = new Map(state.graves);
  nextGraves.set(plot.plotId, grave);

  const wasDusk = isDuskReached(state.clockHours, durationHours);
  const nextClockHours = advanceClockForFuneral(state.clockHours, durationHours);
  const nextFuneralsDoneToday = state.funeralsDoneToday + 1;

  let nextUnlockedZone: ZoneId = state.unlockedZone;
  let unlockedNewZone: ZoneId | null = null;
  while (
    nextUnlockedZone < 5 &&
    countZoneFilledPlots(nextGraves, nextUnlockedZone) >=
      getZoneById(nextUnlockedZone).plotsAdded
  ) {
    nextUnlockedZone = (nextUnlockedZone + 1) as ZoneId;
    unlockedNewZone = nextUnlockedZone;
  }

  const duskNewlyReached = !wasDusk && isDuskReached(nextClockHours, durationHours);

  const nextState: DaySimulationState = {
    ...state,
    clockHours: nextClockHours,
    funeralsDoneToday: nextFuneralsDoneToday,
    unlockedZone: nextUnlockedZone,
    wallet: econ.wallet,
    graves: nextGraves,
  };

  return {
    ok: true,
    state: nextState,
    grave,
    goldSpent: econ.goldSpent,
    goldEarned: econ.goldEarned,
    faithEarned: econ.faithEarned,
    relicsSpent: econ.relicsSpent,
    durationHours,
    unlockedNewZone,
    duskNewlyReached,
  };
}

export function consecrateGrave(
  state: DaySimulationState,
  plotId: string,
  method: 'faith' | 'relic',
): ConsecrateGraveResult {
  const existing = state.graves.get(plotId);
  if (!existing) {
    return {
      ok: false,
      reason: `No grave exists at plot ${plotId}.`,
    };
  }

  if (existing.consecrated) {
    return {
      ok: false,
      reason: `Grave at plot ${plotId} is already consecrated.`,
    };
  }

  const econ = applyConsecrationEconomy(state.wallet, existing.zoneId, method);
  if (!econ.ok) {
    return econ;
  }

  const updatedGrave: GraveRecord = {
    ...existing,
    consecrated: true,
  };

  const nextGraves = new Map(state.graves);
  nextGraves.set(plotId, updatedGrave);

  const nextState: DaySimulationState = {
    ...state,
    wallet: econ.wallet,
    graves: nextGraves,
  };

  return {
    ok: true,
    state: nextState,
    grave: updatedGrave,
    faithSpent: econ.faithSpent,
    relicsSpent: econ.relicsSpent,
  };
}

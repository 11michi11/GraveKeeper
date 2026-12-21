import {
  SPAWN_CONFIG,
  ZOMBIE_ARCHETYPES,
  type RareItemId,
  type RecordsV1,
  type ZombieArchetypeId,
} from '../../data';

export const LOOT_PICKUP_RADIUS_PX = 42;
export const LOOT_MAGNET_SPEED_PX = 620;
export const HEALING_SOUL_HP = SPAWN_CONFIG.healingSoulRestoreHp;
export const RECORDS_STORAGE_KEY = 'gravekeeper_records_v1';

export type LootDropKind = 'relic' | 'healing_soul' | 'rare_item';

export interface LootDropSpec {
  readonly kind: LootDropKind;
  readonly rareItemId?: RareItemId;
}

export const ALL_RARE_ITEM_IDS: readonly RareItemId[] = [
  'blessed_spade',
  'gilded_shovel',
  'silver_revolver',
  'hellfire_blunderbuss',
  'sanctified_crossbow',
];

/** Rare items that must not drop again: already owned, or still lying on the ground. */
export function getUnavailableRareItems(
  ownedRareItems: ReadonlySet<RareItemId>,
  groundDrops: readonly LootDropSpec[],
): ReadonlySet<RareItemId> {
  const unavailable = new Set(ownedRareItems);
  for (const drop of groundDrops) {
    if (drop.rareItemId !== undefined) {
      unavailable.add(drop.rareItemId);
    }
  }
  return unavailable;
}

export function rollZombieLootDrops(
  archetypeId: ZombieArchetypeId,
  ownedRareItems: ReadonlySet<RareItemId>,
  rng: () => number = Math.random,
): readonly LootDropSpec[] {
  const { dropRates } = ZOMBIE_ARCHETYPES[archetypeId];
  const drops: LootDropSpec[] = [];

  if (rng() < dropRates.relic) {
    drops.push({ kind: 'relic' });
  }

  if (rng() < dropRates.healingSoul) {
    drops.push({ kind: 'healing_soul' });
  }

  if (rng() < dropRates.rareItem) {
    const unowned = ALL_RARE_ITEM_IDS.filter((id) => !ownedRareItems.has(id));
    if (unowned.length > 0) {
      const idx = Math.min(unowned.length - 1, Math.floor(rng() * unowned.length));
      drops.push({ kind: 'rare_item', rareItemId: unowned[idx] });
    } else {
      drops.push({ kind: 'relic' });
    }
  }

  return drops;
}

export function createDefaultRecords(): RecordsV1 {
  return {
    schemaVersion: 1,
    bestNightsSurvived: 0,
    totalRunsPlayed: 0,
  };
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function loadRecords(storage?: Pick<Storage, 'getItem'> | null): RecordsV1 {
  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return createDefaultRecords();
  }

  try {
    const raw = target.getItem(RECORDS_STORAGE_KEY);
    if (!raw) {
      return createDefaultRecords();
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) {
      return createDefaultRecords();
    }
    const candidate = parsed as Partial<RecordsV1>;
    const bestNightsSurvived =
      typeof candidate.bestNightsSurvived === 'number' &&
      Number.isFinite(candidate.bestNightsSurvived) &&
      candidate.bestNightsSurvived >= 0
        ? Math.floor(candidate.bestNightsSurvived)
        : 0;
    const totalRunsPlayed =
      typeof candidate.totalRunsPlayed === 'number' &&
      Number.isFinite(candidate.totalRunsPlayed) &&
      candidate.totalRunsPlayed >= 0
        ? Math.floor(candidate.totalRunsPlayed)
        : 0;

    return {
      schemaVersion: 1,
      bestNightsSurvived,
      totalRunsPlayed,
    };
  } catch {
    return createDefaultRecords();
  }
}

export function recordRunOutcome(
  nightsSurvived: number,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null,
): { readonly records: RecordsV1; readonly isNewBest: boolean } {
  const target = storage === undefined ? getDefaultStorage() : storage;
  const prev = loadRecords(target);
  const sanitizedNights = Math.max(0, Math.floor(nightsSurvived));
  const isNewBest = sanitizedNights > prev.bestNightsSurvived && sanitizedNights > 0;
  const records: RecordsV1 = {
    schemaVersion: 1,
    bestNightsSurvived: isNewBest ? sanitizedNights : prev.bestNightsSurvived,
    totalRunsPlayed: prev.totalRunsPlayed + 1,
  };

  if (target) {
    try {
      target.setItem(RECORDS_STORAGE_KEY, JSON.stringify(records));
    } catch {
      // Ignore quota / privacy mode storage errors gracefully.
    }
  }

  return { records, isNewBest };
}

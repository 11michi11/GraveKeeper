import {
  SPAWN_CONFIG,
  ZOMBIE_ARCHETYPES,
  RARE_ITEMS,
  type RareItemId,
  type RareToolId,
  type RecordsV1,
  type ZombieArchetypeId,
  type ZoneId,
} from '../../data';
import { isRareTool, type KeeperGear } from './gear';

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
  'relic_shovel',
  'pallbearer_spade',
  'saints_spade',
  'silver_revolver',
  'hellfire_blunderbuss',
  'sanctified_crossbow',
];

/** Rare spades that may drop: not owned, and their Zone is open. */
export function getRareSpadePool(
  gear: KeeperGear,
  unlockedZone: ZoneId,
): readonly RareToolId[] {
  return ALL_RARE_ITEM_IDS.filter(isRareTool).filter(
    (id) => !gear.ownedRareTools.includes(id) && RARE_ITEMS[id].unlockZone <= unlockedZone,
  );
}

/** Rare guns can always drop; a rare spade only from the pool and while it is not on the ground. */
export function getDroppableRareItems(
  rareSpadePool: readonly RareToolId[],
  groundDrops: readonly LootDropSpec[],
): readonly RareItemId[] {
  return ALL_RARE_ITEM_IDS.filter(
    (id) =>
      !isRareTool(id) ||
      (rareSpadePool.includes(id) && !groundDrops.some((drop) => drop.rareItemId === id)),
  );
}

export function rollZombieLootDrops(
  archetypeId: ZombieArchetypeId,
  droppableRareItems: readonly RareItemId[],
  rng: () => number = Math.random,
  relicDropBonus = 0,
): readonly LootDropSpec[] {
  const { dropRates } = ZOMBIE_ARCHETYPES[archetypeId];
  const drops: LootDropSpec[] = [];

  if (rng() < Math.min(1, dropRates.relic + relicDropBonus)) {
    drops.push({ kind: 'relic' });
  }

  if (rng() < dropRates.healingSoul) {
    drops.push({ kind: 'healing_soul' });
  }

  if (rng() < dropRates.rareItem) {
    const index = Math.floor(rng() * droppableRareItems.length);
    drops.push({ kind: 'rare_item', rareItemId: droppableRareItems[index] });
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

import { describe, expect, it } from 'vitest';
import type { RareItemId } from '../src/data';
import {
  ALL_RARE_ITEM_IDS,
  RECORDS_STORAGE_KEY,
  loadRecords,
  recordRunOutcome,
  getUnavailableRareItems,
  rollZombieLootDrops,
} from '../src/game/core/loot';

function createSequenceRng(values: readonly number[]): () => number {
  let index = 0;
  return () => {
    const val = values[index] ?? 0.99;
    index += 1;
    return val;
  };
}

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>();
  return {
    data,
    getItem(key: string): string | null {
      return data.has(key) ? data.get(key)! : null;
    },
    setItem(key: string, value: string): void {
      data.set(key, value);
    },
  };
}

describe('rollZombieLootDrops', () => {
  it('rolls relic, healing soul, and rare item independently without ever dropping gold', () => {
    // Dread brute rates: relic 0.4, healingSoul 0.22, rareItem 0.05
    const drops = rollZombieLootDrops(
      'dread_brute',
      new Set<RareItemId>(),
      createSequenceRng([0.1, 0.1, 0.01, 0.0]),
    );

    expect(drops).toEqual([
      { kind: 'relic' },
      { kind: 'healing_soul' },
      { kind: 'rare_item', rareItemId: ALL_RARE_ITEM_IDS[0] },
    ]);
    expect(drops.every((d) => ['relic', 'healing_soul', 'rare_item'].includes(d.kind))).toBe(true);
  });

  it('skips already-owned rare items and picks only unowned ones', () => {
    const owned = new Set<RareItemId>([
      'blessed_spade',
      'gilded_shovel',
      'silver_revolver',
      'hellfire_blunderbuss',
    ]);
    // Miss relic & soul, hit rareItem, pick index 0 from remaining [sanctified_crossbow]
    const drops = rollZombieLootDrops(
      'shambler',
      owned,
      createSequenceRng([0.99, 0.99, 0.001, 0.5]),
    );

    expect(drops).toEqual([{ kind: 'rare_item', rareItemId: 'sanctified_crossbow' }]);
  });

  it('never drops a second copy of a rare item that still lies on the ground', () => {
    const unavailable = getUnavailableRareItems(new Set(['blessed_spade']), [
      { kind: 'relic' },
      { kind: 'rare_item', rareItemId: 'silver_revolver' },
    ]);
    expect([...unavailable].sort()).toEqual(['blessed_spade', 'silver_revolver']);

    for (let i = 0; i < 100; i++) {
      const rolls = [0.99, 0.99, 0, i / 100];
      const drops = rollZombieLootDrops('dread_brute', unavailable, () => rolls.shift() ?? 0.99);
      expect(drops).toHaveLength(1);
      expect(['blessed_spade', 'silver_revolver']).not.toContain(drops[0]!.rareItemId);
    }
  });

  it('falls back to a guaranteed relic when all 5 rare items are already owned', () => {
    const allOwned = new Set<RareItemId>(ALL_RARE_ITEM_IDS);
    const drops = rollZombieLootDrops('dread_brute', allOwned, createSequenceRng([0.99, 0.99, 0.01]));

    expect(drops).toEqual([{ kind: 'relic' }]);
  });
});

describe('records persistence', () => {
  it('returns default records when storage is empty or corrupted', () => {
    const storage = createMemoryStorage();
    expect(loadRecords(storage)).toEqual({
      schemaVersion: 1,
      bestNightsSurvived: 0,
      totalRunsPlayed: 0,
    });

    storage.setItem(RECORDS_STORAGE_KEY, '{not-valid-json');
    expect(loadRecords(storage)).toEqual({
      schemaVersion: 1,
      bestNightsSurvived: 0,
      totalRunsPlayed: 0,
    });
  });

  it('tracks totalRunsPlayed, bestNightsSurvived, and isNewBest accurately', () => {
    const storage = createMemoryStorage();

    // Surviving 0 nights on first run does NOT count as a new best
    const run0 = recordRunOutcome(0, storage);
    expect(run0.isNewBest).toBe(false);
    expect(run0.records).toEqual({
      schemaVersion: 1,
      bestNightsSurvived: 0,
      totalRunsPlayed: 1,
    });

    // Surviving 3 nights beats 0 -> new best
    const run1 = recordRunOutcome(3, storage);
    expect(run1.isNewBest).toBe(true);
    expect(run1.records).toEqual({
      schemaVersion: 1,
      bestNightsSurvived: 3,
      totalRunsPlayed: 2,
    });

    // Matching or lower nights does not replace best or trigger isNewBest
    const run2 = recordRunOutcome(3, storage);
    expect(run2.isNewBest).toBe(false);
    expect(run2.records).toEqual({
      schemaVersion: 1,
      bestNightsSurvived: 3,
      totalRunsPlayed: 3,
    });

    const run3 = recordRunOutcome(2, storage);
    expect(run3.isNewBest).toBe(false);
    expect(run3.records).toEqual({
      schemaVersion: 1,
      bestNightsSurvived: 3,
      totalRunsPlayed: 4,
    });

    // Reloading reads persisted values
    expect(loadRecords(storage)).toEqual({
      schemaVersion: 1,
      bestNightsSurvived: 3,
      totalRunsPlayed: 4,
    });
  });
});

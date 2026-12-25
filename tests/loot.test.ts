import { describe, expect, it } from 'vitest';
import {
  ALL_RARE_ITEM_IDS,
  RECORDS_STORAGE_KEY,
  loadRecords,
  recordRunOutcome,
  getDroppableRareItems,
  getRareSpadePool,
  rollZombieLootDrops,
} from '../src/game/core/loot';
import { collectRareItem, createInitialGear } from '../src/game/core/gear';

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
      ALL_RARE_ITEM_IDS,
      createSequenceRng([0.1, 0.1, 0.01, 0.0]),
    );

    expect(drops).toEqual([
      { kind: 'relic' },
      { kind: 'healing_soul' },
      { kind: 'rare_item', rareItemId: ALL_RARE_ITEM_IDS[0] },
    ]);
    expect(drops.every((d) => ['relic', 'healing_soul', 'rare_item'].includes(d.kind))).toBe(true);
  });

  it('offers a rare spade only once its Zone is open and while it is not owned', () => {
    const gear = createInitialGear();
    expect(getRareSpadePool(gear, 1)).toEqual(['blessed_spade', 'gilded_shovel']);
    expect(getRareSpadePool(gear, 2)).toContain('relic_shovel');
    expect(getRareSpadePool(gear, 2)).not.toContain('pallbearer_spade');
    expect(getRareSpadePool(gear, 3)).toContain('pallbearer_spade');
    expect(getRareSpadePool(gear, 3)).not.toContain('saints_spade');
    expect(getRareSpadePool(gear, 4)).toHaveLength(5);
    const owner = collectRareItem(gear, 'saints_spade');
    expect(getRareSpadePool(owner, 5)).not.toContain('saints_spade');
  });

  it('adds the spade bonus to the Relic chance', () => {
    // Shambler relic rate 0.1
    const roll = (bonus: number) =>
      rollZombieLootDrops('shambler', ALL_RARE_ITEM_IDS, createSequenceRng([0.15]), bonus);
    expect(roll(0)).toEqual([]);
    expect(roll(0.1)).toEqual([{ kind: 'relic' }]);
  });

  it('drops rare guns again and again, but each rare spade only once', () => {
    const droppable = getDroppableRareItems(
      ['gilded_shovel'],
      [
        { kind: 'relic' },
        { kind: 'rare_item', rareItemId: 'silver_revolver' },
        { kind: 'rare_item', rareItemId: 'gilded_shovel' },
      ],
    );
    expect(droppable).toEqual(['silver_revolver', 'hellfire_blunderbuss', 'sanctified_crossbow']);

    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const drops = rollZombieLootDrops(
        'dread_brute',
        droppable,
        createSequenceRng([0.99, 0.99, 0, i / 100]),
      );
      expect(drops).toHaveLength(1);
      seen.add(drops[0]!.rareItemId!);
    }
    expect([...seen].sort()).toEqual([...droppable].sort());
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

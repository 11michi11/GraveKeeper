import { describe, expect, it } from 'vitest';
import { createInitialDayState } from '../src/game/core/graves';
import { describeGood, describeGun, describeItem, formatStat } from '../src/ui/itemInfo';

const run = () => createInitialDayState();
const texts = (stats: readonly Parameters<typeof formatStat>[0][]) => stats.map(formatStat);

describe('item info', () => {
  it('compares a gun with its next level', () => {
    const info = describeItem(run(), { kind: 'gun', gunId: run().guns[0]!.id }, true);
    expect([info.level, info.nextLevel]).toEqual([1, 2]);
    expect(texts(info.stats)).toEqual(['Damage 14 → 16', '3.2 shots/s', 'Range 10']);
  });

  it('has nothing to compare at the last level', () => {
    const state = { ...run(), guns: [{ id: 1, weaponId: 'revolver' as const, level: 5 }] };
    const info = describeItem(state, { kind: 'gun', gunId: 1 }, true);
    expect(info.nextLevel).toBeNull();
    expect(formatStat(info.stats[0]!)).toBe('Damage 22');
  });

  it('shows funeral hours of the own spade', () => {
    const info = describeItem(run(), { kind: 'own_spade' }, true);
    expect(texts(info.stats)).toEqual(['Funeral 4 h → 3.5 h']);
  });

  it('shows what a spike and a lantern upgrade changes', () => {
    const spikes = describeItem(
      run(),
      { kind: 'defense', defenseType: 'iron_spikes', level: 1 },
      true,
    );
    expect(texts(spikes.stats)).toEqual(['Damage 12 → 17', 'Lasts 20 → 28 hits']);
    const lantern = describeItem(
      run(),
      { kind: 'defense', defenseType: 'lantern_post', level: 1 },
      true,
    );
    expect(texts(lantern.stats)).toEqual(['Light 3 → 3.75 squares', 'Lasts 3 → 4 nights']);
  });

  it('describes a good at the level of the open Zone, without a comparison', () => {
    const spikes = describeGood({ kind: 'buy_defense', defenseType: 'iron_spikes' }, 3);
    expect([spikes.level, spikes.nextLevel]).toEqual([3, null]);
    expect(texts(spikes.stats)).toEqual(['Damage 22', 'Lasts 36 hits']);
    expect(describeGood({ kind: 'buy_potion', potionType: 'hp' }, 1).level).toBeNull();
  });

  it('keeps the one-line gun stats of the Keeper Screen', () => {
    expect(describeGun('blunderbuss', 1).stats).toBe('Damage 9 × 5 · 1.3 shots/s · Range 5.5');
  });
});

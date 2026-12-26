import { describe, expect, it } from 'vitest';
import { FIREARMS, RARE_ITEMS,
  SKILLS, type DefenseType, type FirearmId, type PotionType } from '../src/data';
import { createInitialDayState } from '../src/game/core/graves';
import { describeGood, describeItem, type StatLine } from '../src/ui/itemInfo';

const run = () => createInitialDayState();
/** A stat line as the screen shows it. */
const formatStat = ({ label, value, next, unit }: StatLine) =>
  [label, value, next && `→ ${next}`, unit].filter(Boolean).join(' ');
const texts = (stats: readonly StatLine[]) => stats.map(formatStat);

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

  it('has a picture for every item, skill, resource and pickup', () => {
    const defenses: DefenseType[] = ['iron_spikes', 'lantern_post'];
    const potions: PotionType[] = ['hp', 'mana'];
    const pictures = Object.keys(import.meta.glob('../public/assets/ui/icon_*.png'));
    const icons = new Set<string>([
      ...Object.keys(FIREARMS).map(
        (id) => describeGood({ kind: 'buy_weapon', weaponId: id as FirearmId }, 1).icon,
      ),
      ...defenses.map(
        (defenseType) => describeGood({ kind: 'buy_defense', defenseType }, 1).icon,
      ),
      ...potions.map((potionType) => describeGood({ kind: 'buy_potion', potionType }, 1).icon),
      describeItem(run(), { kind: 'own_spade' }).icon,
      ...Object.keys(RARE_ITEMS),
      ...Object.keys(SKILLS),
      ...['gold', 'faith', 'relic', 'healing_soul', 'rare_item', 'bile'],
    ]);
    expect(icons.size).toBe(32);
    expect(pictures.sort()).toEqual(
      [...icons].map((icon) => `../public/assets/ui/icon_${icon}.png`).sort(),
    );
  });

  it('shows every pellet of a blast', () => {
    const { stats } = describeGood({ kind: 'buy_weapon', weaponId: 'blunderbuss' }, 2);
    expect(texts(stats)).toEqual(['Damage 9 × 5', '1.3 shots/s', 'Range 5.5']);
  });
});

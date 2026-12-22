import { describe, expect, it } from 'vitest';
import { SKILL_LIST, type ShopAction, type SkillId, type ZoneId } from '../src/data';
import {
  collectRareItem,
  drinkPotion,
  getEquippedGun,
  getMaxMana,
} from '../src/game/core/gear';
import { createInitialDayState, type DaySimulationState } from '../src/game/core/graves';
import { applyGearAction } from '../src/game/core/loadout';
import { applyShopAction, getGunSellValue, getShopQuote } from '../src/game/core/shop';

function rich(): DaySimulationState {
  return {
    ...createInitialDayState(),
    wallet: { gold: 10000, faith: 10000, relics: 10 },
  };
}

function run(state: DaySimulationState, zone: ZoneId, ...actions: ShopAction[]) {
  let current = state;
  for (const action of actions) {
    const result = applyShopAction(current, action, zone);
    if (!result.ok) {
      throw new Error(`${action.kind}: ${result.reason}`);
    }
    current = result.state;
  }
  return current;
}

function reason(state: DaySimulationState, action: ShopAction, zone: ZoneId): string | null {
  const result = applyShopAction(state, action, zone);
  return result.ok ? null : result.reason;
}

describe('station shops', () => {
  it('sells any number of copies once their Zone is open, without equipping them', () => {
    const buy: ShopAction = { kind: 'buy_weapon', weaponId: 'blunderbuss' };
    expect(reason(rich(), buy, 1)).toBe('Opens in Zone 2');
    const bought = run(rich(), 2, buy, buy);
    expect(bought.wallet.gold).toBe(10000 - 320);
    expect(bought.guns.map(({ weaponId }) => weaponId)).toEqual([
      'revolver',
      'blunderbuss',
      'blunderbuss',
    ]);
    expect(new Set(bought.guns.map(({ id }) => id)).size).toBe(3);
    expect(getEquippedGun(bought).weaponId).toBe('revolver');
    expect(bought.hasUnseenGear).toBe(true);
    expect(reason(rich(), { kind: 'buy_weapon', weaponId: 'revolver' }, 5)).toBe('Not for sale');
    const poor = { ...createInitialDayState(), wallet: { gold: 159, faith: 0, relics: 0 } };
    expect(reason(poor, buy, 2)).toBe('Not enough Gold');
    expect(getShopQuote(poor, buy, 2)).toMatchObject({ cost: 160, canAfford: false });
  });

  it('keeps a separate level for every copy, capped by the open Zone', () => {
    const twoCopies = collectRareItem(collectRareItem(rich(), 'silver_revolver'), 'silver_revolver');
    const upgrade: ShopAction = { kind: 'upgrade_gun', gunId: twoCopies.guns[2]!.id };
    const state = run(twoCopies, 2, upgrade);
    expect(state.guns.map(({ level }) => level)).toEqual([1, 1, 2]);
    expect(reason(state, upgrade, 2)).toBe('Opens in Zone 3');
    expect(reason(state, { kind: 'upgrade_gun', gunId: 99 }, 5)).toBe('Not owned');
  });

  it('buys spare guns back for half of everything spent on them', () => {
    const bought = run(rich(), 5, { kind: 'buy_weapon', weaponId: 'crossbow' });
    const gunId = bought.guns[1]!.id;
    const upgraded = run(bought, 5, { kind: 'upgrade_gun', gunId }, { kind: 'upgrade_gun', gunId });
    expect(getGunSellValue(bought.guns[1]!)).toBe(140);
    expect(getGunSellValue(upgraded.guns[1]!)).toBe((280 + 120 + 220) / 2);
    expect(getGunSellValue({ id: 9, weaponId: 'hellfire_blunderbuss', level: 2 })).toBe(207);

    const sell: ShopAction = { kind: 'sell_gun', gunId };
    const sold = run(upgraded, 5, sell);
    expect(sold.wallet.gold).toBe(upgraded.wallet.gold + 310);
    expect(sold.guns).toHaveLength(1);
    expect(reason(sold, sell, 5)).toBe('Not owned');
  });

  it('never sells the gun in use or the starting Revolver', () => {
    const found = collectRareItem(rich(), 'sanctified_crossbow');
    const [revolver, rare] = found.guns;
    const equipped = applyGearAction(found, { kind: 'equip_gun', gunId: rare!.id })!;
    expect(getEquippedGun(equipped).weaponId).toBe('sanctified_crossbow');
    expect(reason(equipped, { kind: 'sell_gun', gunId: rare!.id }, 1)).toBe('In use');
    expect(reason(equipped, { kind: 'sell_gun', gunId: revolver!.id }, 1)).toBe('Cannot be sold');
    expect(applyGearAction(found, { kind: 'equip_gun', gunId: 99 })).toBeNull();
  });

  it('upgrades spades and equips only owned rare spades', () => {
    const state = run(rich(), 1, { kind: 'upgrade_spade' });
    expect(state.funeralToolLevel).toBe(1);
    expect(reason(state, { kind: 'upgrade_spade' }, 1)).toBe('Opens in Zone 2');
    const equip = { kind: 'equip_rare_tool', itemId: 'blessed_spade' } as const;
    expect(applyGearAction(state, equip)).toBeNull();
    const owner = collectRareItem(state, 'blessed_spade');
    expect(collectRareItem(owner, 'blessed_spade')).toBe(owner);
    const using = applyGearAction(owner, equip)!;
    expect(using.equippedRareTool).toBe('blessed_spade');
    expect(applyGearAction(using, { ...equip, itemId: null })!.equippedRareTool).toBeNull();
  });

  it('opens one Martial and one Spirit skill per Zone', () => {
    for (const zone of [1, 2, 3, 4, 5] as const) {
      const open = SKILL_LIST.filter(
        ({ id }) => reason(rich(), { kind: 'improve_skill', skillId: id }, zone) === null,
      );
      expect(open.filter((s) => s.branch === 'martial')).toHaveLength(zone);
      expect(open.filter((s) => s.branch === 'spirit')).toHaveLength(zone);
    }
  });

  it('puts a new skill into the first free slot and moves it between slots', () => {
    const learned = run(
      rich(),
      2,
      { kind: 'improve_skill', skillId: 'shovel_sweep' },
      { kind: 'improve_skill', skillId: 'hallowed_chains' },
      { kind: 'improve_skill', skillId: 'hallowed_chains' },
    );
    expect(learned.wallet).toMatchObject({ gold: 10000 - 45, faith: 10000 - 55 - 80 });
    expect(learned.skillLevels).toEqual({ shovel_sweep: 1, hallowed_chains: 2 });
    expect(learned.skillLoadout).toEqual(['shovel_sweep', 'hallowed_chains', null, null]);

    const place = (state: DaySimulationState, slotIndex: 0 | 1 | 2 | 3, skillId: SkillId) =>
      applyGearAction(state, { kind: 'place_skill', slotIndex, skillId });
    const moved = place(learned, 3, 'shovel_sweep')!;
    expect(moved.skillLoadout).toEqual([null, 'hallowed_chains', null, 'shovel_sweep']);
    const swapped = place(moved, 1, 'shovel_sweep')!;
    expect(swapped.skillLoadout).toEqual([null, 'shovel_sweep', null, 'hallowed_chains']);
    const cleared = place(swapped, 1, 'shovel_sweep')!;
    expect(cleared.skillLoadout).toEqual([null, null, null, 'hallowed_chains']);
    expect(place(moved, 0, 'evade_roll')).toBeNull();
  });

  it('stops skills at level 3 and Max Mana at 185', () => {
    const improve: ShopAction = { kind: 'improve_skill', skillId: 'shovel_sweep' };
    expect(reason(run(rich(), 1, improve, improve, improve), improve, 1)).toBe('Max level');
    const mana: ShopAction = { kind: 'upgrade_mana' };
    const full = run(rich(), 1, mana, mana, mana, mana, mana);
    expect(getMaxMana(full)).toBe(185);
    expect(full.wallet.faith).toBe(10000 - 480);
    expect(reason(full, mana, 1)).toBe('Max level');
  });

  it('trades Relics for Faith only after the altar is opened', () => {
    const sacrifice: ShopAction = { kind: 'sacrifice_relics', count: 3 };
    expect(reason(rich(), sacrifice, 1)).toBe('Locked');
    const state = run(rich(), 1, { kind: 'unlock_sacrificial_altar' }, sacrifice);
    expect(state.wallet).toMatchObject({ relics: 7, faith: 10000 - 40 + 75 });
    expect(reason(state, { kind: 'sacrifice_relics', count: 8 }, 1)).toBe('Not enough Relics');
  });

  it('never wastes a potion', () => {
    const state = run(rich(), 1, { kind: 'buy_potion', potionType: 'hp' });
    expect(drinkPotion(state, 'hp', 100, 100)).toBeNull();
    expect(drinkPotion(state, 'mana', 0, 60)).toBeNull();
    const drunk = drinkPotion(state, 'hp', 80, 100);
    expect(drunk?.value).toBe(100);
    expect(drunk?.gear.potions.hp).toBe(0);
  });
});

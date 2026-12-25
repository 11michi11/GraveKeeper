import { describe, expect, it } from 'vitest';
import {
  DEFENSE_LEVELS,
  SKILL_LIST,
  type DefenseType,
  type ItemRef,
  type ShopAction,
  type SkillId,
  type ZoneId,
} from '../src/data';
import {
  collectRareItem,
  drinkPotion,
  getEquippedGun,
  getMaxMana,
} from '../src/game/core/gear';
import { createInitialDayState, type DaySimulationState } from '../src/game/core/graves';
import { applyGearAction } from '../src/game/core/loadout';
import { getSellPrice } from '../src/game/core/inventory';
import { getRareSpadePool } from '../src/game/core/loot';
import { applyShopAction, getShopQuote } from '../src/game/core/shop';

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

const gun = (gunId: number): ItemRef => ({ kind: 'gun', gunId });
const sellItem = (item: ItemRef): ShopAction => ({ kind: 'sell_item', item });
const upgradeItem = (item: ItemRef): ShopAction => ({ kind: 'upgrade_item', item });
const OWN_SPADE: ItemRef = { kind: 'own_spade' };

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
    const upgrade = upgradeItem(gun(twoCopies.guns[2]!.id));
    const state = run(twoCopies, 2, upgrade);
    expect(state.guns.map(({ level }) => level)).toEqual([1, 1, 2]);
    expect(reason(state, upgrade, 2)).toBe('Opens in Zone 3');
    expect(reason(state, upgradeItem(gun(99)), 5)).toBe('Not owned');
  });

  it('buys spare guns back for half of everything spent on them', () => {
    const bought = run(rich(), 5, { kind: 'buy_weapon', weaponId: 'crossbow' });
    const gunId = bought.guns[1]!.id;
    const upgraded = run(bought, 5, upgradeItem(gun(gunId)), upgradeItem(gun(gunId)));
    expect(getSellPrice(bought, gun(gunId))).toBe(140);
    expect(getSellPrice(upgraded, gun(gunId))).toBe((280 + 120 + 220) / 2);
    const found = collectRareItem(rich(), 'hellfire_blunderbuss');
    const hellfire = gun(found.guns[1]!.id);
    expect(getSellPrice(run(found, 2, upgradeItem(hellfire)), hellfire)).toBe(207);

    const sell = sellItem(gun(gunId));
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
    expect(reason(equipped, sellItem(gun(rare!.id)), 1)).toBe('In use');
    expect(reason(equipped, sellItem(gun(revolver!.id)), 1)).toBe('Cannot be sold');
    expect(applyGearAction(found, { kind: 'equip_gun', gunId: 99 })).toBeNull();
  });

  it('upgrades spades and equips only owned rare spades', () => {
    const state = run(rich(), 1, upgradeItem(OWN_SPADE));
    expect(state.funeralToolLevel).toBe(1);
    expect(reason(state, upgradeItem(OWN_SPADE), 1)).toBe('Opens in Zone 2');
    const equip = { kind: 'equip_rare_tool', itemId: 'blessed_spade' } as const;
    expect(applyGearAction(state, equip)).toBeNull();
    const owner = collectRareItem(state, 'blessed_spade');
    expect(collectRareItem(owner, 'blessed_spade')).toBe(owner);
    const using = applyGearAction(owner, equip)!;
    expect(using.equippedRareTool).toBe('blessed_spade');
    expect(applyGearAction(using, { ...equip, itemId: null })!.equippedRareTool).toBeNull();
  });

  it('never sells starting items, whatever their level', () => {
    const state = run(rich(), 5, upgradeItem(gun(1)), upgradeItem(OWN_SPADE));
    expect(reason(state, sellItem(gun(1)), 5)).toBe('Cannot be sold');
    expect(reason(state, sellItem(OWN_SPADE), 5)).toBe('Cannot be sold');
    const rare = collectRareItem(state, 'blessed_spade');
    const using = applyGearAction(rare, { kind: 'equip_rare_tool', itemId: 'blessed_spade' })!;
    expect(reason(using, sellItem(OWN_SPADE), 5)).toBe('Cannot be sold');
    expect(reason(using, sellItem({ kind: 'rare_spade', itemId: 'blessed_spade' }), 5)).toBe(
      'In use',
    );
  });

  it('sells a rare spade for half its fixed value, after which it can drop again', () => {
    const values = {
      blessed_spade: 60,
      gilded_shovel: 100,
      relic_shovel: 160,
      pallbearer_spade: 240,
      saints_spade: 350,
    } as const;
    for (const [itemId, price] of Object.entries(values)) {
      const id = itemId as keyof typeof values;
      const item: ItemRef = { kind: 'rare_spade', itemId: id };
      const owner = collectRareItem(rich(), id);
      expect(reason(owner, upgradeItem(item), 5)).toBe('Cannot be upgraded');
      expect(getRareSpadePool(owner, 5)).not.toContain(id);
      const sold = run(owner, 1, sellItem(item));
      expect(sold.wallet.gold).toBe(10000 + price);
      expect(sold.ownedRareTools).toEqual([]);
      expect(getRareSpadePool(sold, 5)).toContain(id);
      expect(reason(sold, sellItem(item), 1)).toBe('Not owned');
    }
  });

  it('sells and buys spikes and lanterns at the shop price of their level', () => {
    const prices = { iron_spikes: [35, 55, 80, 110, 145], lantern_post: [50, 75, 105, 140, 180] };
    for (const [type, list] of Object.entries(prices)) {
      const defenseType = type as DefenseType;
      for (const level of DEFENSE_LEVELS) {
        const price = list[level - 1]!;
        const bought = run(rich(), level, { kind: 'buy_defense', defenseType });
        expect(bought.wallet.gold).toBe(10000 - price);
        expect(bought.defenseInventory[defenseType][level - 1]).toBe(1);
        const item: ItemRef = { kind: 'defense', defenseType, level };
        const sold = run(bought, level, sellItem(item));
        expect(sold.wallet.gold - bought.wallet.gold).toBe(Math.floor(price / 2));
        expect(reason(sold, sellItem(item), 5)).toBe('Not owned');
      }
    }
  });

  it('upgrades one piece of a stack, one level at a time, for the price difference', () => {
    const buy: ShopAction = { kind: 'buy_defense', defenseType: 'iron_spikes' };
    let state = run(rich(), 1, buy, buy);
    const at = (level: 1 | 2 | 3 | 4 | 5): ItemRef => ({
      kind: 'defense',
      defenseType: 'iron_spikes',
      level,
    });
    expect(reason(state, upgradeItem(at(1)), 1)).toBe('Opens in Zone 2');
    let gold = state.wallet.gold;
    state = run(state, 2, upgradeItem(at(1)));
    expect(state.defenseInventory.iron_spikes).toEqual([1, 1, 0, 0, 0]);
    expect(gold - state.wallet.gold).toBe(20);
    for (const [level, cost] of [[2, 25], [3, 30], [4, 35]] as const) {
      gold = state.wallet.gold;
      state = run(state, 5, upgradeItem(at(level)));
      expect(gold - state.wallet.gold).toBe(cost);
    }
    expect(state.defenseInventory.iron_spikes).toEqual([1, 0, 0, 0, 1]);
    expect(reason(state, upgradeItem(at(5)), 5)).toBe('Max level');
    expect(reason(state, upgradeItem(at(3)), 5)).toBe('Not owned');
  });

  it('sells potions one by one and never upgrades them', () => {
    const state = run(rich(), 1, { kind: 'buy_potion', potionType: 'mana' });
    const item: ItemRef = { kind: 'potion', potionType: 'mana' };
    expect(reason(state, upgradeItem(item), 5)).toBe('Cannot be upgraded');
    const sold = run(state, 1, sellItem(item));
    expect([sold.potions.mana, sold.wallet.gold - state.wallet.gold]).toEqual([0, 12]);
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

import { describe, expect, it } from 'vitest';
import { collectRareItem, addGun } from '../src/game/core/gear';
import { createInitialDayState, type DaySimulationState } from '../src/game/core/graves';
import { findItem, getInventory, getItemValue, getSellPrice } from '../src/game/core/inventory';

function mixed(): DaySimulationState {
  let state = createInitialDayState();
  state = addGun(state, 'blunderbuss'); // id 2
  state = addGun(state, 'crossbow'); // id 3
  state = addGun(state, 'crossbow'); // id 4
  state = collectRareItem(state, 'silver_revolver'); // id 5
  state = collectRareItem(state, 'saints_spade');
  state = collectRareItem(state, 'blessed_spade');
  return {
    ...state,
    funeralToolLevel: 2,
    guns: state.guns.map((gun) => (gun.id === 4 ? { ...gun, level: 3 } : gun)),
    potions: { hp: 2, mana: 1 },
    defenseInventory: { iron_spikes: [4, 0, 1, 0, 0], lantern_post: [0, 2, 0, 0, 0] },
  };
}

const keys = (state: DaySimulationState) => getInventory(state).map(({ key }) => key);

describe('inventory', () => {
  it('lists a new run: the gun and the own spade in use', () => {
    expect(getInventory(createInitialDayState())).toMatchObject([
      { key: 'gun:1', name: 'Revolver', level: 1, isInUse: true, zone: 1 },
      { key: 'own_spade', name: 'Rusty Spade', level: 0, isInUse: true, zone: 1 },
    ]);
  });

  it('orders items in use, rare, highest Zone, highest level, then supplies', () => {
    expect(keys(mixed())).toEqual([
      'gun:1',
      'own_spade',
      'rare_spade:saints_spade',
      'gun:5',
      'rare_spade:blessed_spade',
      'gun:4',
      'gun:3',
      'gun:2',
      'defense:iron_spikes:3',
      'defense:iron_spikes:1',
      'defense:lantern_post:2',
      'potion:hp',
      'potion:mana',
    ]);
  });

  it('puts the rare spade in use ahead and the own spade back among the others', () => {
    const state: DaySimulationState = {
      ...mixed(),
      equippedGunId: 3,
      equippedRareTool: 'blessed_spade',
    };
    expect(keys(state).slice(0, 8)).toEqual([
      'gun:3',
      'rare_spade:blessed_spade',
      'rare_spade:saints_spade',
      'gun:5',
      'gun:4',
      'own_spade',
      'gun:2',
      'gun:1',
    ]);
    expect(findItem(state, { kind: 'own_spade' })?.isInUse).toBe(false);
  });

  it('counts stacks, leaves empty ones out, and values every kind', () => {
    const state = mixed();
    const spikes = { kind: 'defense', defenseType: 'iron_spikes', level: 1 } as const;
    expect(findItem(state, spikes)?.count).toBe(4);
    expect(findItem(state, { ...spikes, level: 2 })).toBeNull();
    expect(getItemValue(state, spikes)).toBe(35);
    expect(getSellPrice(state, spikes)).toBe(17);
    expect(getItemValue(state, { kind: 'own_spade' })).toBe(80 + 180);
    expect(getItemValue(state, { kind: 'potion', potionType: 'hp' })).toBe(25);
    expect(getItemValue(state, { kind: 'gun', gunId: 4 })).toBe(280 + 120 + 220);
    expect(getSellPrice(state, { kind: 'gun', gunId: 5 })).toBe(100);
    expect(getSellPrice(state, { kind: 'gun', gunId: 2 })).toBe(80);
    expect(getSellPrice(state, { kind: 'rare_spade', itemId: 'saints_spade' })).toBe(350);
  });
});

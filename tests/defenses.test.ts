import { describe, expect, it } from 'vitest';
import { createGraveyardMap, type DefenseType } from '../src/data';
import {
  burnLanternsAtDawn,
  getDefenseMaxDurability,
  getDefensePower,
  isInsideLanternLight,
  wearDefenses,
} from '../src/game/core/defenses';
import {
  createInitialDayState,
  placeDefense,
  type DaySimulationState,
} from '../src/game/core/graves';

const map = createGraveyardMap();
const alley = map.tiles.filter((t) => t.type === 'ALLEY' && t.zoneId === 1);

function place(state: DaySimulationState, index: number, type: DefenseType) {
  const { x, y } = alley[index]!;
  const result = placeDefense(state, map, x, y, type);
  if (!result.ok) {
    throw new Error(result.reason);
  }
  return result;
}

const stocked: DaySimulationState = {
  ...createInitialDayState(),
  defenseInventory: { iron_spikes: 3, lantern_post: 3 },
};

describe('placed defenses', () => {
  it('scales with upgrades; durability only counts for newly placed ones', () => {
    const before = place(stocked, 0, 'iron_spikes');
    const upgraded: DaySimulationState = {
      ...before.state,
      defenseUpgrades: {
        iron_spikes: { durability: 3, power: 2 },
        lantern_post: { durability: 2, power: 5 },
      },
    };
    expect(getDefensePower(upgraded, 'iron_spikes')).toBe(17);
    expect(getDefensePower(upgraded, 'lantern_post')).toBe(384);
    expect(getDefenseMaxDurability(upgraded, 'lantern_post')).toBe(4);
    const after = place(upgraded, 1, 'iron_spikes');
    expect(after.defense.durability).toBe(36);
    expect(after.state.placedDefenses.get(before.defense.key)?.durability).toBe(20);
  });

  it('breaks spikes after 20 hits and frees the square', () => {
    const { state, defense } = place(stocked, 0, 'iron_spikes');
    const worn = wearDefenses(state, new Map([[defense.key, 19]]));
    expect(worn.destroyedKeys).toEqual([]);
    expect(worn.state.placedDefenses.get(defense.key)?.durability).toBe(1);
    const broken = wearDefenses(worn.state, new Map([[defense.key, 1]]));
    expect(broken.destroyedKeys).toEqual([defense.key]);
    expect(place(broken.state, 0, 'lantern_post').ok).toBe(true);
  });

  it('burns lanterns out after 3 nights and leaves spikes alone', () => {
    const spikes = place(stocked, 0, 'iron_spikes');
    const lantern = place(spikes.state, 1, 'lantern_post');
    let { state } = lantern;
    for (let night = 1; night <= 3; night++) {
      const dawn = burnLanternsAtDawn(state);
      expect(dawn.destroyedKeys).toEqual(night === 3 ? [lantern.defense.key] : []);
      state = dawn.state;
    }
    expect(state.placedDefenses.get(spikes.defense.key)?.durability).toBe(20);
  });

  it('knows which positions are inside the light', () => {
    const { defense } = place(stocked, 0, 'lantern_post');
    const x = (defense.tileX + 0.5) * 64;
    const y = (defense.tileY + 0.5) * 64;
    expect(isInsideLanternLight(x + 190, y, [defense], 192)).toBe(true);
    expect(isInsideLanternLight(x + 194, y, [defense], 192)).toBe(false);
    expect(isInsideLanternLight(x, y, [], 192)).toBe(false);
  });
});

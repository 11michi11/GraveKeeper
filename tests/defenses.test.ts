import { describe, expect, it } from 'vitest';
import { createGraveyardMap, DEFENSE_LEVELS, type DefenseType } from '../src/data';
import {
  burnLanternsAtDawn,
  getDefenseCount,
  getHighestDefenseLevel,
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
  defenseInventory: { iron_spikes: [3, 0, 0, 0, 0], lantern_post: [3, 0, 0, 0, 0] },
};

describe('placed defenses', () => {
  it('has damage, radius and durability for every level', () => {
    const table = (type: DefenseType) =>
      DEFENSE_LEVELS.map((level) => [
        getDefensePower(type, level),
        getDefenseMaxDurability(type, level),
      ]);
    expect(table('iron_spikes')).toEqual([
      [12, 20],
      [17, 28],
      [22, 36],
      [27, 44],
      [32, 52],
    ]);
    expect(table('lantern_post')).toEqual([
      [192, 3],
      [240, 4],
      [288, 5],
      [336, 6],
      [384, 7],
    ]);
  });

  it('places the highest owned level first, and placed pieces keep their level', () => {
    const mixed: DaySimulationState = {
      ...stocked,
      defenseInventory: { iron_spikes: [1, 0, 2, 0, 0], lantern_post: [0, 0, 0, 0, 0] },
    };
    expect(getDefenseCount(mixed.defenseInventory, 'iron_spikes')).toBe(3);
    expect(getHighestDefenseLevel(mixed.defenseInventory, 'lantern_post')).toBeNull();
    const first = place(mixed, 0, 'iron_spikes');
    expect(first.defense).toMatchObject({ level: 3, durability: 36, maxDurability: 36 });
    const second = place(first.state, 1, 'iron_spikes');
    const third = place(second.state, 2, 'iron_spikes');
    expect([second.defense.level, third.defense.level]).toEqual([3, 1]);
    expect(third.state.placedDefenses.get(first.defense.key)).toEqual(first.defense);
    expect(getDefenseCount(third.state.defenseInventory, 'iron_spikes')).toBe(0);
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
    expect(isInsideLanternLight(x + 190, y, [defense])).toBe(true);
    expect(isInsideLanternLight(x + 194, y, [defense])).toBe(false);
    expect(isInsideLanternLight(x, y, [])).toBe(false);
    expect(isInsideLanternLight(x + 286, y, [{ ...defense, level: 3 }])).toBe(true);
    expect(isInsideLanternLight(x + 290, y, [{ ...defense, level: 3 }])).toBe(false);
  });
});

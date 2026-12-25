import { DEFENSE_LEVELS, DEFENSES, TILE_SIZE, type DefenseLevel, type DefenseType } from '../../data';
import type { DaySimulationState, PlacedDefenseState } from './graves';

/** Held spikes and lanterns: a count per level, index 0 is level 1. */
export type DefenseInventory = Readonly<Record<DefenseType, readonly number[]>>;

export function createEmptyDefenseInventory(): DefenseInventory {
  return { iron_spikes: [0, 0, 0, 0, 0], lantern_post: [0, 0, 0, 0, 0] };
}

export function getDefenseStackCount(
  inventory: DefenseInventory,
  type: DefenseType,
  level: DefenseLevel,
): number {
  return inventory[type][level - 1] ?? 0;
}

export function getDefenseCount(inventory: DefenseInventory, type: DefenseType): number {
  return inventory[type].reduce((sum, count) => sum + count, 0);
}

export function getHighestDefenseLevel(
  inventory: DefenseInventory,
  type: DefenseType,
): DefenseLevel | null {
  return (
    [...DEFENSE_LEVELS].reverse().find((level) => getDefenseStackCount(inventory, type, level) > 0) ??
    null
  );
}

/** Adds or takes pieces of one level. */
export function changeDefenseStack(
  inventory: DefenseInventory,
  type: DefenseType,
  level: DefenseLevel,
  delta: number,
): DefenseInventory {
  return {
    ...inventory,
    [type]: inventory[type].map((count, i) => (i === level - 1 ? count + delta : count)),
  };
}

/** Durability of a newly placed defense: hits for spikes, nights for lanterns. */
export function getDefenseMaxDurability(type: DefenseType, level: DefenseLevel): number {
  const def = DEFENSES[type];
  return def.baseDurability + (level - 1) * def.durabilityPerLevel;
}

/** Damage per hit for spikes, light radius in pixels for lanterns. */
export function getDefensePower(type: DefenseType, level: DefenseLevel): number {
  const def = DEFENSES[type];
  return def.basePower + (level - 1) * def.powerPerLevel;
}

export interface DefenseWearResult {
  readonly state: DaySimulationState;
  /** Keys of the defenses that wore out and left their square. */
  readonly destroyedKeys: readonly string[];
}

/** Lowers the durability of placed defenses and removes the ones that reach zero. */
export function wearDefenses(
  state: DaySimulationState,
  wearByKey: ReadonlyMap<string, number>,
): DefenseWearResult {
  const placedDefenses = new Map(state.placedDefenses);
  const destroyedKeys: string[] = [];
  for (const [key, wear] of wearByKey) {
    const defense = placedDefenses.get(key);
    if (!defense || wear <= 0) {
      continue;
    }
    const durability = defense.durability - wear;
    if (durability > 0) {
      placedDefenses.set(key, { ...defense, durability });
    } else {
      placedDefenses.delete(key);
      destroyedKeys.push(key);
    }
  }
  return { state: { ...state, placedDefenses }, destroyedKeys };
}

/** Every lantern burns one night of oil at Dawn. */
export function burnLanternsAtDawn(state: DaySimulationState): DefenseWearResult {
  const wear = new Map<string, number>();
  for (const defense of state.placedDefenses.values()) {
    if (defense.type === 'lantern_post') {
      wear.set(defense.key, 1);
    }
  }
  return wearDefenses(state, wear);
}

export function isInsideLanternLight(
  worldX: number,
  worldY: number,
  lanterns: readonly PlacedDefenseState[],
): boolean {
  return lanterns.some(
    (lantern) =>
      Math.hypot(
        worldX - (lantern.tileX + 0.5) * TILE_SIZE,
        worldY - (lantern.tileY + 0.5) * TILE_SIZE,
      ) <= getDefensePower('lantern_post', lantern.level),
  );
}

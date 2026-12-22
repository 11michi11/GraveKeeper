import { DEFENSES, TILE_SIZE, type DefenseType } from '../../data';
import type { KeeperGear } from './gear';
import type { DaySimulationState, PlacedDefenseState } from './graves';

/** Durability of a newly placed defense: hits for spikes, nights for lanterns. */
export function getDefenseMaxDurability(gear: KeeperGear, type: DefenseType): number {
  const def = DEFENSES[type];
  return (
    def.baseDurability + (gear.defenseUpgrades[type].durability - 1) * def.durabilityPerLevel
  );
}

/** Damage per hit for spikes, light radius in pixels for lanterns. */
export function getDefensePower(gear: KeeperGear, type: DefenseType): number {
  const def = DEFENSES[type];
  return def.basePower + (gear.defenseUpgrades[type].power - 1) * def.powerPerLevel;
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
  radiusPx: number,
): boolean {
  return lanterns.some(
    (lantern) =>
      Math.hypot(
        worldX - (lantern.tileX + 0.5) * TILE_SIZE,
        worldY - (lantern.tileY + 0.5) * TILE_SIZE,
      ) <= radiusPx,
  );
}

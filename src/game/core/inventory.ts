import {
  DEFENSE_LEVELS,
  DEFENSES,
  FIREARMS,
  FUNERAL_TOOLS,
  POTIONS,
  RARE_ITEMS,
  type ItemRef,
  type OwnedGun,
  type ZoneId,
} from '../../data';
import { getDefenseStackCount } from './defenses';
import { getEquippedGun, resolveWeapon } from './gear';
import type { DaySimulationState } from './graves';

export interface InventoryItem {
  readonly ref: ItemRef;
  /** Unique and stable while the item exists. */
  readonly key: string;
  readonly name: string;
  /** Guns and defenses 1-5, spades their spade level 0-4, potions null. */
  readonly level: number | null;
  readonly count: number;
  readonly isInUse: boolean;
  readonly isRare: boolean;
  readonly zone: number;
}

export function getItemKey(ref: ItemRef): string {
  switch (ref.kind) {
    case 'gun':
      return `gun:${ref.gunId}`;
    case 'own_spade':
      return 'own_spade';
    case 'rare_spade':
      return `rare_spade:${ref.itemId}`;
    case 'defense':
      return `defense:${ref.defenseType}:${ref.level}`;
    case 'potion':
      return `potion:${ref.potionType}`;
  }
}

function toItem(
  ref: ItemRef,
  details: Omit<InventoryItem, 'ref' | 'key' | 'count' | 'isInUse' | 'isRare'> &
    Partial<Pick<InventoryItem, 'count' | 'isInUse' | 'isRare'>>,
): InventoryItem {
  return { ref, key: getItemKey(ref), count: 1, isInUse: false, isRare: false, ...details };
}

function gunItem(gun: OwnedGun, isInUse: boolean): InventoryItem {
  const { firearmId, rareId, name } = resolveWeapon(gun.weaponId);
  return toItem(
    { kind: 'gun', gunId: gun.id },
    {
      name,
      level: gun.level,
      isInUse,
      isRare: rareId !== null,
      zone: FIREARMS[firearmId].unlockZone,
    },
  );
}

/** Guns and spades, best first: in use (gun, then spade), rare, highest Zone, highest level. */
function getEquipment(state: DaySimulationState): InventoryItem[] {
  const equippedId = getEquippedGun(state).id;
  const guns = [...state.guns]
    .sort((a, b) => a.id - b.id)
    .map((gun) => gunItem(gun, gun.id === equippedId));
  const spade = FUNERAL_TOOLS[state.funeralToolLevel]!;
  const ownSpade = toItem(
    { kind: 'own_spade' },
    {
      name: spade.name,
      level: spade.level,
      isInUse: state.equippedRareTool === null,
      zone: spade.unlockZone,
    },
  );
  const rareSpades = [...state.ownedRareTools]
    .map((itemId) => RARE_ITEMS[itemId])
    .sort((a, b) => a.spadeLevel - b.spadeLevel)
    .map(({ id, name, spadeLevel, unlockZone }) =>
      toItem(
        { kind: 'rare_spade', itemId: id },
        {
          name,
          level: spadeLevel,
          isInUse: state.equippedRareTool === id,
          isRare: true,
          zone: unlockZone,
        },
      ),
    );

  const useRank = (item: InventoryItem) => (item.isInUse ? (item.ref.kind === 'gun' ? 2 : 1) : 0);
  // The sort is stable, so ties keep the order above: guns by id, then spades.
  return [...guns, ownSpade, ...rareSpades].sort(
    (a, b) =>
      useRank(b) - useRank(a) ||
      Number(b.isRare) - Number(a.isRare) ||
      b.zone - a.zone ||
      b.level! - a.level!,
  );
}

/** Spikes and lanterns by level, then potions; empty stacks are left out. */
function getSupplies(state: DaySimulationState): InventoryItem[] {
  const defenses = (['iron_spikes', 'lantern_post'] as const).flatMap((defenseType) =>
    [...DEFENSE_LEVELS].reverse().map((level) =>
      toItem(
        { kind: 'defense', defenseType, level },
        {
          name: DEFENSES[defenseType].name,
          level,
          count: getDefenseStackCount(state.defenseInventory, defenseType, level),
          // The shop sells a level in the Zone of the same number.
          zone: level as ZoneId,
        },
      ),
    ),
  );
  const potions = (['hp', 'mana'] as const).map((potionType) =>
    toItem(
      { kind: 'potion', potionType },
      { name: POTIONS[potionType].name, level: null, count: state.potions[potionType], zone: 1 },
    ),
  );
  return [...defenses, ...potions].filter(({ count }) => count > 0);
}

/** Everything the Keeper owns, in the order the inventory shows it. */
export function getInventory(state: DaySimulationState): readonly InventoryItem[] {
  return [...getEquipment(state), ...getSupplies(state)];
}

export function findItem(state: DaySimulationState, ref: ItemRef): InventoryItem | null {
  const key = getItemKey(ref);
  return getInventory(state).find((item) => item.key === key) ?? null;
}

function sum(costs: readonly number[]): number {
  return costs.reduce((total, cost) => total + cost, 0);
}

/** Purchase price (or the fixed value of a dropped item) plus all upgrades paid, for one piece. */
export function getItemValue(state: DaySimulationState, ref: ItemRef): number {
  switch (ref.kind) {
    case 'gun': {
      const gun = state.guns.find(({ id }) => id === ref.gunId);
      if (!gun) {
        return 0;
      }
      const { firearmId, rareId } = resolveWeapon(gun.weaponId);
      const { buyCost, upgradeCosts } = FIREARMS[firearmId];
      const base = rareId ? RARE_ITEMS[rareId].value : buyCost;
      return base + sum(upgradeCosts.slice(0, gun.level - 1));
    }
    case 'own_spade':
      return sum(FUNERAL_TOOLS.slice(0, state.funeralToolLevel + 1).map((tool) => tool.goldCost));
    case 'rare_spade':
      return RARE_ITEMS[ref.itemId].value;
    case 'defense':
      return DEFENSES[ref.defenseType].prices[ref.level - 1]!;
    case 'potion':
      return POTIONS[ref.potionType].goldCost;
  }
}

export function getSellPrice(state: DaySimulationState, ref: ItemRef): number {
  return Math.floor(getItemValue(state, ref) / 2);
}

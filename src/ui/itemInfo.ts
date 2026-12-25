/** Texts and numbers of items, for tiles and item dialogs. Pure: no rules, no UI. */
import {
  DEFENSES,
  FIREARMS,
  FUNERAL_TOOLS,
  POTIONS,
  RARE_ITEMS,
  TILE_SIZE,
  type DefenseLevel,
  type DefenseType,
  type ItemRef,
  type PotionType,
  type ShopAction,
  type WeaponId,
  type ZoneId,
} from '../data';
import { getFuneralDurationHours } from '../game/core/dayLoop';
import { getDefenseMaxDurability, getDefensePower } from '../game/core/defenses';
import { resolveWeapon } from '../game/core/gear';
import type { DaySimulationState } from '../game/core/graves';

export interface StatLine {
  readonly label?: string;
  readonly value: string;
  /** The value after one upgrade; set only where it is compared. */
  readonly next?: string;
  readonly unit?: string;
}

export interface ItemInfo {
  readonly name: string;
  readonly level: number | null;
  /** The level after one upgrade, when compared and there is one. */
  readonly nextLevel: number | null;
  readonly description: string;
  readonly stats: readonly StatLine[];
}

export type BuyAction = Extract<
  ShopAction,
  { kind: 'buy_weapon' | 'buy_potion' | 'buy_defense' }
>;

const DEFENSE_COPY: Record<DefenseType, string> = {
  iron_spikes: 'Hurt and slow (35%) zombies that walk over them. Each hit wears them down.',
  lantern_post: 'Zombies in its light are 20% slower and take 20% more damage.',
};

const MAX_ITEM_LEVEL = 5;

export function formatStat({ label, value, next, unit }: StatLine): string {
  return [label, value, next === undefined ? undefined : `→ ${next}`, unit]
    .filter((part) => part !== undefined)
    .join(' ');
}

/** One line of stats; `next` is left out when there is no level to compare with. */
function line(
  label: string | undefined,
  value: (level: number) => string,
  level: number,
  nextLevel: number | null,
  unit?: string,
): StatLine {
  return {
    label,
    value: value(level),
    next: nextLevel === null ? undefined : value(nextLevel),
    unit,
  };
}

function gunInfo(weaponId: WeaponId, level: number, compare: boolean): ItemInfo {
  const { firearmId, rareId, name } = resolveWeapon(weaponId);
  const def = FIREARMS[firearmId];
  const nextLevel = compare && level < MAX_ITEM_LEVEL ? level + 1 : null;
  const pellets = def.pellets > 1 ? ` × ${def.pellets}` : '';
  const damage = (at: number) =>
    `${Math.round(def.baseDamage * (1 + (at - 1) * def.upgradeDamagePctPerLevel))}${pellets}`;
  return {
    name,
    level,
    nextLevel,
    description: rareId ? RARE_ITEMS[rareId].description : def.description,
    stats: [
      line('Damage', damage, level, nextLevel),
      { value: `${def.fireRatePerSec}`, unit: 'shots/s' },
      { label: 'Range', value: `${def.rangePx / TILE_SIZE}` },
    ],
  };
}

function defenseInfo(type: DefenseType, level: DefenseLevel, compare: boolean): ItemInfo {
  const nextLevel = compare && level < MAX_ITEM_LEVEL ? level + 1 : null;
  const power = (at: number) => getDefensePower(type, at as DefenseLevel);
  const lasts = (at: number) => `${getDefenseMaxDurability(type, at as DefenseLevel)}`;
  return {
    name: DEFENSES[type].name,
    level,
    nextLevel,
    description: DEFENSE_COPY[type],
    stats:
      type === 'iron_spikes'
        ? [
            line('Damage', (at) => `${power(at)}`, level, nextLevel),
            line('Lasts', lasts, level, nextLevel, 'hits'),
          ]
        : [
            line('Light', (at) => `${power(at) / TILE_SIZE}`, level, nextLevel, 'squares'),
            line('Lasts', lasts, level, nextLevel, 'nights'),
          ],
  };
}

function potionInfo(type: PotionType): ItemInfo {
  const restores = `${POTIONS[type].restoreAmount} ${type === 'hp' ? 'HP' : 'Mana'}`;
  return {
    name: POTIONS[type].name,
    level: null,
    nextLevel: null,
    description: `Drink it at night to restore ${restores} at once.`,
    stats: [],
  };
}

/** An owned item; `compare` adds the values after one upgrade. */
export function describeItem(
  state: DaySimulationState,
  ref: ItemRef,
  compare = false,
): ItemInfo {
  switch (ref.kind) {
    case 'gun': {
      const gun = state.guns.find(({ id }) => id === ref.gunId)!;
      return gunInfo(gun.weaponId, gun.level, compare);
    }
    case 'own_spade': {
      const level = state.funeralToolLevel;
      const nextLevel = compare && FUNERAL_TOOLS[level + 1] ? level + 1 : null;
      return {
        name: FUNERAL_TOOLS[level]!.name,
        level,
        nextLevel,
        description: 'A better spade makes every funeral shorter, so more fit into one day.',
        stats: [
          line('Funeral', (at) => `${FUNERAL_TOOLS[at]!.hoursPerFuneral} h`, level, nextLevel),
        ],
      };
    }
    case 'rare_spade': {
      const { name, description, spadeLevel } = RARE_ITEMS[ref.itemId];
      return {
        name,
        level: spadeLevel,
        nextLevel: null,
        description,
        stats: [
          {
            label: 'Funeral',
            value: `${getFuneralDurationHours(state.funeralToolLevel, ref.itemId)} h`,
          },
        ],
      };
    }
    case 'defense':
      return defenseInfo(ref.defenseType, ref.level, compare);
    case 'potion':
      return potionInfo(ref.potionType);
  }
}

/** Something the shop sells; spikes and lanterns come at the level of the open Zone. */
export function describeGood(action: BuyAction, zone: ZoneId): ItemInfo {
  switch (action.kind) {
    case 'buy_weapon':
      return gunInfo(action.weaponId, 1, false);
    case 'buy_potion':
      return potionInfo(action.potionType);
    case 'buy_defense':
      return defenseInfo(action.defenseType, zone, false);
  }
}

/** Name, description and one line of numbers of a gun, for the Keeper Screen. */
export function describeGun(weaponId: WeaponId, level: number) {
  const { name, description, stats } = gunInfo(weaponId, level, false);
  return { name, description, stats: stats.map(formatStat).join(' · ') };
}

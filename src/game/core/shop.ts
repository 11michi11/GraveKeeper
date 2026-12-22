import {
  DEFENSES,
  FIREARMS,
  FUNERAL_TOOLS,
  KEEPER_BASE_STATS,
  MAX_SKILL_LEVEL,
  POTIONS,
  RARE_ITEMS,
  SACRIFICIAL_ALTAR_CONFIG,
  SKILLS,
  type OwnedGun,
  type ShopAction,
  type SkillLoadout,
  type ZoneId,
} from '../../data';
import { addGun, resolveWeapon } from './gear';
import type { DaySimulationState } from './graves';

export type ShopCurrency = 'gold' | 'faith' | 'relics';

export interface ShopQuote {
  readonly cost: number;
  readonly currency: ShopCurrency;
  /** Why the action is impossible regardless of money, e.g. `Opens in Zone 3`. */
  readonly blocked: string | null;
  readonly canAfford: boolean;
}

export type ShopResult =
  | { readonly ok: true; readonly state: DaySimulationState; readonly message: string }
  | { readonly ok: false; readonly reason: string };

const CURRENCY_NAMES: Record<ShopCurrency, string> = {
  gold: 'Gold',
  faith: 'Faith',
  relics: 'Relics',
};

export function formatPrice(quote: ShopQuote): string {
  return `${quote.cost} ${CURRENCY_NAMES[quote.currency]}`;
}

/** Gold the Blacksmith pays for a gun: half of everything spent on it. */
export function getGunSellValue({ weaponId, level }: OwnedGun): number {
  const { firearmId, rareId } = resolveWeapon(weaponId);
  const { buyCost, upgradeCosts } = FIREARMS[firearmId];
  const spentOnUpgrades = upgradeCosts.slice(0, level - 1).reduce((sum, cost) => sum + cost, 0);
  const baseValue = rareId ? (RARE_ITEMS[rareId].sellGold ?? 0) : buyCost / 2;
  return Math.floor(baseValue + spentOnUpgrades / 2);
}

function opensIn(unlockZone: number, zone: ZoneId): string | null {
  return unlockZone > zone ? `Opens in Zone ${unlockZone}` : null;
}

/** Levels are bought one by one; level `n` opens with Zone `n`. */
function upgradePrice(
  level: number,
  costs: readonly number[],
  zone: ZoneId,
): { cost: number; blocked: string | null } {
  const cost = costs[level - 1];
  return cost === undefined
    ? { cost: 0, blocked: 'Max level' }
    : { cost, blocked: opensIn(level + 1, zone) };
}

function getPrice(
  state: DaySimulationState,
  action: ShopAction,
  zone: ZoneId,
): { cost: number; blocked: string | null; currency?: ShopCurrency } {
  switch (action.kind) {
    case 'buy_weapon': {
      const { buyCost, unlockZone } = FIREARMS[action.weaponId];
      return {
        cost: buyCost,
        blocked: buyCost === 0 ? 'Not for sale' : opensIn(unlockZone, zone),
      };
    }
    case 'upgrade_gun': {
      const gun = state.guns.find(({ id }) => id === action.gunId);
      return gun
        ? upgradePrice(gun.level, FIREARMS[resolveWeapon(gun.weaponId).firearmId].upgradeCosts, zone)
        : { cost: 0, blocked: 'Not owned' };
    }
    case 'sell_gun': {
      const gun = state.guns.find(({ id }) => id === action.gunId);
      if (!gun) {
        return { cost: 0, blocked: 'Not owned' };
      }
      // The free starting Revolver stays, so the Keeper always has a gun.
      if (gun.weaponId === 'revolver') {
        return { cost: 0, blocked: 'Cannot be sold' };
      }
      return { cost: 0, blocked: gun.id === state.equippedGunId ? 'In use' : null };
    }
    case 'upgrade_spade': {
      const next = FUNERAL_TOOLS[state.funeralToolLevel + 1];
      return next
        ? { cost: next.goldCost, blocked: opensIn(next.unlockZone, zone) }
        : { cost: 0, blocked: 'Max level' };
    }
    case 'buy_potion':
      return { cost: POTIONS[action.potionType].goldCost, blocked: null };
    case 'buy_defense':
      return { cost: DEFENSES[action.defenseType].buyCost, blocked: null };
    case 'upgrade_defense':
      return upgradePrice(
        state.defenseUpgrades[action.defenseType][action.track],
        DEFENSES[action.defenseType].upgradeCosts,
        zone,
      );
    case 'improve_skill': {
      const def = SKILLS[action.skillId];
      const level = state.skillLevels[action.skillId] ?? 0;
      const costs = [def.learnCost, ...def.upgradeCosts];
      return {
        cost: costs[level] ?? 0,
        blocked: level >= MAX_SKILL_LEVEL ? 'Max level' : opensIn(def.unlockZone, zone),
        currency: def.currency,
      };
    }
    case 'upgrade_mana': {
      const cost = KEEPER_BASE_STATS.maxManaUpgradeCosts[state.maxManaLevel];
      return { cost: cost ?? 0, blocked: cost ? null : 'Max level', currency: 'faith' };
    }
    case 'unlock_sacrificial_altar':
      return {
        cost: SACRIFICIAL_ALTAR_CONFIG.unlockFaithCost,
        blocked: state.sacrificialAltarUnlocked ? 'Unlocked' : null,
        currency: 'faith',
      };
    case 'sacrifice_relics':
      return {
        cost: Math.max(1, Math.floor(action.count)),
        blocked: state.sacrificialAltarUnlocked ? null : 'Locked',
        currency: 'relics',
      };
  }
}

/** Price and availability of one station action. The UI and the purchase use the same quote. */
export function getShopQuote(
  state: DaySimulationState,
  action: ShopAction,
  zone: ZoneId,
): ShopQuote {
  const { cost, blocked, currency = 'gold' } = getPrice(state, action, zone);
  return { cost, currency, blocked, canAfford: state.wallet[currency] >= cost };
}

function applyEffect(
  state: DaySimulationState,
  action: ShopAction,
): { state: DaySimulationState; message: string } {
  switch (action.kind) {
    case 'buy_weapon':
      return {
        state: addGun(state, action.weaponId),
        message: `${FIREARMS[action.weaponId].name} bought`,
      };
    case 'upgrade_gun': {
      const guns = state.guns.map((gun) =>
        gun.id === action.gunId ? { ...gun, level: gun.level + 1 } : gun,
      );
      const { weaponId, level } = guns.find(({ id }) => id === action.gunId)!;
      return {
        state: { ...state, guns },
        message: `${resolveWeapon(weaponId).name} is now level ${level}`,
      };
    }
    case 'sell_gun': {
      const gun = state.guns.find(({ id }) => id === action.gunId)!;
      const gold = getGunSellValue(gun);
      return {
        state: {
          ...state,
          guns: state.guns.filter(({ id }) => id !== gun.id),
          wallet: { ...state.wallet, gold: state.wallet.gold + gold },
        },
        message: `${resolveWeapon(gun.weaponId).name} sold for ${gold} Gold`,
      };
    }
    case 'upgrade_spade': {
      const funeralToolLevel = state.funeralToolLevel + 1;
      return {
        state: { ...state, funeralToolLevel },
        message: `${FUNERAL_TOOLS[funeralToolLevel]!.name}: funerals are faster now`,
      };
    }
    case 'buy_potion':
      return {
        state: {
          ...state,
          potions: { ...state.potions, [action.potionType]: state.potions[action.potionType] + 1 },
        },
        message: `${POTIONS[action.potionType].name} bought`,
      };
    case 'buy_defense':
      return {
        state: {
          ...state,
          defenseInventory: {
            ...state.defenseInventory,
            [action.defenseType]: state.defenseInventory[action.defenseType] + 1,
          },
        },
        message: `${DEFENSES[action.defenseType].name} bought`,
      };
    case 'upgrade_defense': {
      const levels = state.defenseUpgrades[action.defenseType];
      const level = levels[action.track] + 1;
      return {
        state: {
          ...state,
          defenseUpgrades: {
            ...state.defenseUpgrades,
            [action.defenseType]: { ...levels, [action.track]: level },
          },
        },
        message: `${DEFENSES[action.defenseType].name} upgraded`,
      };
    }
    case 'improve_skill': {
      const level = (state.skillLevels[action.skillId] ?? 0) + 1;
      const { name } = SKILLS[action.skillId];
      const isNew = level === 1;
      const freeSlot = isNew ? state.skillLoadout.indexOf(null) : -1;
      return {
        state: {
          ...state,
          skillLevels: { ...state.skillLevels, [action.skillId]: level },
          skillLoadout: state.skillLoadout.map((id, i) =>
            i === freeSlot ? action.skillId : id,
          ) as unknown as SkillLoadout,
          hasUnseenGear: state.hasUnseenGear || isNew,
        },
        message: isNew ? `${name} learned` : `${name} is now level ${level}`,
      };
    }
    case 'upgrade_mana':
      return {
        state: { ...state, maxManaLevel: state.maxManaLevel + 1 },
        message: `Max Mana +${KEEPER_BASE_STATS.maxManaPerLevel}`,
      };
    case 'unlock_sacrificial_altar':
      return {
        state: { ...state, sacrificialAltarUnlocked: true },
        message: 'The Sacrificial Altar is open',
      };
    case 'sacrifice_relics': {
      const faith = Math.max(1, Math.floor(action.count)) * SACRIFICIAL_ALTAR_CONFIG.faithPerRelic;
      return {
        state: { ...state, wallet: { ...state.wallet, faith: state.wallet.faith + faith } },
        message: `+${faith} Faith`,
      };
    }
  }
}

/** Performs one station action: checks it, takes the price, and applies the effect. */
export function applyShopAction(
  state: DaySimulationState,
  action: ShopAction,
  zone: ZoneId,
): ShopResult {
  const quote = getShopQuote(state, action, zone);
  if (quote.blocked !== null) {
    return { ok: false, reason: quote.blocked };
  }
  if (!quote.canAfford) {
    return { ok: false, reason: `Not enough ${CURRENCY_NAMES[quote.currency]}` };
  }
  const wallet = {
    ...state.wallet,
    [quote.currency]: state.wallet[quote.currency] - quote.cost,
  };
  return { ok: true, ...applyEffect({ ...state, wallet }, action) };
}

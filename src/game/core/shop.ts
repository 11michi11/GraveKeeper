import {
  DEFENSES,
  FIREARMS,
  FUNERAL_TOOLS,
  KEEPER_BASE_STATS,
  MAX_SKILL_LEVEL,
  POTIONS,
  SACRIFICIAL_ALTAR_CONFIG,
  SKILLS,
  type DefenseLevel,
  type ItemRef,
  type ShopAction,
  type SkillLoadout,
  type ZoneId,
} from '../../data';
import { changeDefenseStack } from './defenses';
import { addGun, resolveWeapon } from './gear';
import type { DaySimulationState } from './graves';
import { findItem, getSellPrice } from './inventory';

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

/** Why one piece of the item cannot be sold, or null. */
function getSaleBlock(state: DaySimulationState, ref: ItemRef): string | null {
  const item = findItem(state, ref);
  if (!item) {
    return 'Not owned';
  }
  // The starting items stay, so the Keeper always has a gun and a spade.
  const isStartingItem =
    ref.kind === 'own_spade' ||
    (ref.kind === 'gun' &&
      state.guns.some(({ id, weaponId }) => id === ref.gunId && weaponId === 'revolver'));
  if (isStartingItem) {
    return 'Cannot be sold';
  }
  return item.isInUse ? 'In use' : null;
}

function getUpgradePrice(
  state: DaySimulationState,
  ref: ItemRef,
  zone: ZoneId,
): { cost: number; blocked: string | null } {
  if (!findItem(state, ref)) {
    return { cost: 0, blocked: 'Not owned' };
  }
  switch (ref.kind) {
    case 'gun': {
      const gun = state.guns.find(({ id }) => id === ref.gunId)!;
      return upgradePrice(
        gun.level,
        FIREARMS[resolveWeapon(gun.weaponId).firearmId].upgradeCosts,
        zone,
      );
    }
    case 'own_spade': {
      const next = FUNERAL_TOOLS[state.funeralToolLevel + 1];
      return next
        ? { cost: next.goldCost, blocked: opensIn(next.unlockZone, zone) }
        : { cost: 0, blocked: 'Max level' };
    }
    case 'defense': {
      // An upgrade costs the difference between the two shop prices.
      const { prices } = DEFENSES[ref.defenseType];
      const steps = prices.slice(1).map((price, i) => price - prices[i]!);
      return upgradePrice(ref.level, steps, zone);
    }
    case 'rare_spade':
    case 'potion':
      return { cost: 0, blocked: 'Cannot be upgraded' };
  }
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
    case 'sell_item':
      return { cost: 0, blocked: getSaleBlock(state, action.item) };
    case 'upgrade_item':
      return getUpgradePrice(state, action.item, zone);
    case 'buy_potion':
      return { cost: POTIONS[action.potionType].goldCost, blocked: null };
    case 'buy_defense':
      // The shop sells one version: the level of the open Zone.
      return { cost: DEFENSES[action.defenseType].prices[zone - 1]!, blocked: null };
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

/** Takes one piece away and pays for it. */
function sellItem(
  state: DaySimulationState,
  ref: ItemRef,
): { state: DaySimulationState; message: string } {
  const { name } = findItem(state, ref)!;
  const gold = getSellPrice(state, ref);
  const paid = { ...state, wallet: { ...state.wallet, gold: state.wallet.gold + gold } };
  const message = `${name} sold for ${gold} Gold`;
  switch (ref.kind) {
    case 'gun':
      return { state: { ...paid, guns: paid.guns.filter(({ id }) => id !== ref.gunId) }, message };
    case 'rare_spade':
      // No longer owned, so it can drop again.
      return {
        state: {
          ...paid,
          ownedRareTools: paid.ownedRareTools.filter((id) => id !== ref.itemId),
        },
        message,
      };
    case 'defense':
      return {
        state: {
          ...paid,
          defenseInventory: changeDefenseStack(
            paid.defenseInventory,
            ref.defenseType,
            ref.level,
            -1,
          ),
        },
        message,
      };
    case 'potion':
      return {
        state: {
          ...paid,
          potions: { ...paid.potions, [ref.potionType]: paid.potions[ref.potionType] - 1 },
        },
        message,
      };
    case 'own_spade':
      throw new Error('The own spade cannot be sold');
  }
}

/** Raises one piece by one level. */
function upgradeItem(
  state: DaySimulationState,
  ref: ItemRef,
): { state: DaySimulationState; message: string } {
  switch (ref.kind) {
    case 'gun': {
      const guns = state.guns.map((gun) =>
        gun.id === ref.gunId ? { ...gun, level: gun.level + 1 } : gun,
      );
      const { weaponId, level } = guns.find(({ id }) => id === ref.gunId)!;
      return {
        state: { ...state, guns },
        message: `${resolveWeapon(weaponId).name} is now level ${level}`,
      };
    }
    case 'own_spade': {
      const funeralToolLevel = state.funeralToolLevel + 1;
      return {
        state: { ...state, funeralToolLevel },
        message: `${FUNERAL_TOOLS[funeralToolLevel]!.name}: funerals are faster now`,
      };
    }
    case 'defense': {
      const level = (ref.level + 1) as DefenseLevel;
      const taken = changeDefenseStack(state.defenseInventory, ref.defenseType, ref.level, -1);
      return {
        state: {
          ...state,
          defenseInventory: changeDefenseStack(taken, ref.defenseType, level, 1),
        },
        message: `${DEFENSES[ref.defenseType].name} is now level ${level}`,
      };
    }
    case 'rare_spade':
    case 'potion':
      throw new Error(`${ref.kind} cannot be upgraded`);
  }
}

function applyEffect(
  state: DaySimulationState,
  action: ShopAction,
  zone: ZoneId,
): { state: DaySimulationState; message: string } {
  switch (action.kind) {
    case 'buy_weapon':
      return {
        state: addGun(state, action.weaponId),
        message: `${FIREARMS[action.weaponId].name} bought`,
      };
    case 'sell_item':
      return sellItem(state, action.item);
    case 'upgrade_item':
      return upgradeItem(state, action.item);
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
          defenseInventory: changeDefenseStack(
            state.defenseInventory,
            action.defenseType,
            zone,
            1,
          ),
        },
        message: `${DEFENSES[action.defenseType].name} bought`,
      };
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
  return { ok: true, ...applyEffect({ ...state, wallet }, action, zone) };
}

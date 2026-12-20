import {
  getZoneById,
  PLOT_TIERS,
  RARE_ITEMS,
  type ConsecrationMethod,
  type PlotTier,
  type PlotTierDefinition,
  type RareItemId,
  type ZoneId,
} from '../../data';

export interface ResourceWallet {
  gold: number;
  faith: number;
  relics: number;
}

export interface FuneralPayout {
  goldReward: number;
  faithReward: number;
}

export type ApplyFuneralEconomyResult =
  | {
      ok: true;
      wallet: ResourceWallet;
      goldSpent: number;
      goldEarned: number;
      faithSpent: number;
      faithEarned: number;
      relicsSpent: number;
    }
  | {
      ok: false;
      reason: string;
    };

export type ApplyConsecrationEconomyResult =
  | {
      ok: true;
      wallet: ResourceWallet;
      faithSpent: number;
      relicsSpent: number;
    }
  | {
      ok: false;
      reason: string;
    };

export function getPlotTierConfig(tier: PlotTier): PlotTierDefinition {
  return PLOT_TIERS[tier];
}

export function calculateFuneralPayout(
  zoneId: ZoneId,
  equippedRareTool: RareItemId | null,
): FuneralPayout {
  const zone = getZoneById(zoneId);
  const rareItem = equippedRareTool ? RARE_ITEMS[equippedRareTool] : null;
  const bonusPct =
    rareItem?.slot === 'funeral_tool' ? (rareItem.funeralRewardBonusPct ?? 0) : 0;
  const multiplier = 1 + bonusPct;

  return {
    goldReward: Math.round(zone.funeralGoldReward * multiplier),
    faithReward: Math.round(zone.funeralFaithReward * multiplier),
  };
}

export function canAffordPlotTier(gold: number, tier: PlotTier): boolean {
  return gold >= getPlotTierConfig(tier).goldCost;
}

export function canAffordConsecration(
  wallet: ResourceWallet,
  zoneId: ZoneId,
  method: 'faith' | 'relic',
): boolean {
  if (method === 'relic') {
    return wallet.relics >= 1;
  }
  return wallet.faith >= getZoneById(zoneId).consecrateFaithCost;
}

export function canAffordFuneralOptions(
  wallet: ResourceWallet,
  zoneId: ZoneId,
  tier: PlotTier,
  consecrationMethod: ConsecrationMethod,
): boolean {
  if (!canAffordPlotTier(wallet.gold, tier)) {
    return false;
  }
  if (consecrationMethod === 'faith') {
    return canAffordConsecration(wallet, zoneId, 'faith');
  }
  if (consecrationMethod === 'relic') {
    return canAffordConsecration(wallet, zoneId, 'relic');
  }
  return true;
}

/**
 * Applies funeral costs and rewards while strictly enforcing the Global Upfront
 * Resource Rule: the player must already possess all required Gold, Faith, and/or
 * Relics before the funeral executes. Rewards never offset same-action costs.
 */
export function applyFuneralEconomy(
  wallet: ResourceWallet,
  zoneId: ZoneId,
  tier: PlotTier,
  consecrationMethod: ConsecrationMethod,
  equippedRareTool: RareItemId | null,
): ApplyFuneralEconomyResult {
  const tierConfig = getPlotTierConfig(tier);

  if (!canAffordPlotTier(wallet.gold, tier)) {
    return {
      ok: false,
      reason: `Not enough Gold for ${tierConfig.name} (requires ${tierConfig.goldCost} Gold, have ${wallet.gold}).`,
    };
  }

  let faithSpent = 0;
  let relicsSpent = 0;

  if (consecrationMethod === 'faith') {
    const faithCost = getZoneById(zoneId).consecrateFaithCost;
    if (wallet.faith < faithCost) {
      return {
        ok: false,
        reason: `Not enough Faith to consecrate during funeral (requires ${faithCost} Faith, have ${wallet.faith}).`,
      };
    }
    faithSpent = faithCost;
  } else if (consecrationMethod === 'relic') {
    if (wallet.relics < 1) {
      return {
        ok: false,
        reason: 'Not enough Relics to consecrate during funeral (requires 1 Relic).',
      };
    }
    relicsSpent = 1;
  }

  const { goldReward, faithReward } = calculateFuneralPayout(zoneId, equippedRareTool);
  const goldSpent = tierConfig.goldCost;

  return {
    ok: true,
    wallet: {
      gold: wallet.gold - goldSpent + goldReward,
      faith: wallet.faith - faithSpent + faithReward,
      relics: wallet.relics - relicsSpent,
    },
    goldSpent,
    goldEarned: goldReward,
    faithSpent,
    faithEarned: faithReward,
    relicsSpent,
  };
}

export function applyConsecrationEconomy(
  wallet: ResourceWallet,
  zoneId: ZoneId,
  method: 'faith' | 'relic',
): ApplyConsecrationEconomyResult {
  if (method === 'relic') {
    if (!canAffordConsecration(wallet, zoneId, 'relic')) {
      return {
        ok: false,
        reason: 'Not enough Relics to consecrate grave (requires 1 Relic).',
      };
    }

    return {
      ok: true,
      wallet: {
        gold: wallet.gold,
        faith: wallet.faith,
        relics: wallet.relics - 1,
      },
      faithSpent: 0,
      relicsSpent: 1,
    };
  }

  const faithCost = getZoneById(zoneId).consecrateFaithCost;
  if (!canAffordConsecration(wallet, zoneId, 'faith')) {
    return {
      ok: false,
      reason: `Not enough Faith to consecrate Zone ${zoneId} grave (requires ${faithCost} Faith, have ${wallet.faith}).`,
    };
  }

  return {
    ok: true,
    wallet: {
      gold: wallet.gold,
      faith: wallet.faith - faithCost,
      relics: wallet.relics,
    },
    faithSpent: faithCost,
    relicsSpent: 0,
  };
}

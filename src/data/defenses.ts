import type { DefenseType, PlotTier, PotionType, SectionId } from './types';

export interface PlotTierDefinition {
  tier: PlotTier;
  name: string;
  unlockSection: SectionId;
  goldCost: number;
  hpWeakeningPct: number;
  dmgWeakeningPct: number;
}

export interface DefenseDefinition {
  type: DefenseType;
  name: string;
  buyCost: number;
  baseDurability: number;
  durabilityPerLevel: number;
  durabilityUnit: 'hits' | 'nights';
  basePower: number;
  powerPerLevel: number;
  slowPct: number;
  damageAmpPct: number;
  tickIntervalSec?: number;
  upgradeCosts: readonly [number, number, number, number];
}

export interface PotionDefinition {
  type: PotionType;
  name: string;
  goldCost: number;
  restoreAmount: number;
}

export const PLOT_TIERS: Record<PlotTier, PlotTierDefinition> = {
  1: {
    tier: 1,
    name: 'Earth Grave',
    unlockSection: 1,
    goldCost: 0,
    hpWeakeningPct: 0,
    dmgWeakeningPct: 0,
  },
  2: {
    tier: 2,
    name: 'Stone Tomb',
    unlockSection: 1,
    goldCost: 25,
    hpWeakeningPct: 0.2,
    dmgWeakeningPct: 0.15,
  },
  3: {
    tier: 3,
    name: 'Reinforced Crypt',
    unlockSection: 2,
    goldCost: 60,
    hpWeakeningPct: 0.4,
    dmgWeakeningPct: 0.3,
  },
};

export const SACRIFICIAL_ALTAR_CONFIG = {
  unlockFaithCost: 40,
  faithPerRelic: 25,
} as const;

export const DEFENSES: Record<DefenseType, DefenseDefinition> = {
  iron_spikes: {
    type: 'iron_spikes',
    name: 'Iron Spikes',
    buyCost: 35,
    baseDurability: 20,
    durabilityPerLevel: 8,
    durabilityUnit: 'hits',
    basePower: 12,
    powerPerLevel: 5,
    slowPct: 0.35,
    damageAmpPct: 0,
    tickIntervalSec: 0.6,
    upgradeCosts: [70, 140, 240, 380],
  },
  lantern_post: {
    type: 'lantern_post',
    name: 'Lantern Post',
    buyCost: 50,
    baseDurability: 3,
    durabilityPerLevel: 1,
    durabilityUnit: 'nights',
    basePower: 192,
    powerPerLevel: 48,
    slowPct: 0.2,
    damageAmpPct: 0.2,
    upgradeCosts: [85, 165, 275, 420],
  },
};

export const POTIONS: Record<PotionType, PotionDefinition> = {
  hp: {
    type: 'hp',
    name: 'HP Potion',
    goldCost: 25,
    restoreAmount: 45,
  },
  mana: {
    type: 'mana',
    name: 'Mana Potion',
    goldCost: 25,
    restoreAmount: 45,
  },
};

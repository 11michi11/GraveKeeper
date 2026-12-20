import type { DefenseType, PlotTier, PotionType, ZoneId } from './types';

export interface PlotTierDefinition {
  readonly tier: PlotTier;
  readonly name: string;
  readonly unlockZone: ZoneId;
  readonly goldCost: number;
  readonly hpWeakeningPct: number;
  readonly dmgWeakeningPct: number;
  readonly speedWeakeningPct: number;
  readonly weakeningLabel: string;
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
    unlockZone: 1,
    goldCost: 0,
    hpWeakeningPct: 0,
    dmgWeakeningPct: 0,
    speedWeakeningPct: 0,
    weakeningLabel: 'Standard burial',
  },
  2: {
    tier: 2,
    name: 'Stone Headstone',
    unlockZone: 2,
    goldCost: 25,
    hpWeakeningPct: 0.15,
    dmgWeakeningPct: 0.1,
    speedWeakeningPct: 0.08,
    weakeningLabel: 'Slightly weakens the risen dead',
  },
  3: {
    tier: 3,
    name: 'Stone Tomb',
    unlockZone: 3,
    goldCost: 55,
    hpWeakeningPct: 0.3,
    dmgWeakeningPct: 0.2,
    speedWeakeningPct: 0.16,
    weakeningLabel: 'Considerably weakens the risen dead',
  },
  4: {
    tier: 4,
    name: 'Reinforced Crypt',
    unlockZone: 4,
    goldCost: 95,
    hpWeakeningPct: 0.45,
    dmgWeakeningPct: 0.3,
    speedWeakeningPct: 0.24,
    weakeningLabel: 'Significantly weakens the risen dead',
  },
  5: {
    tier: 5,
    name: 'Hallowed Vault',
    unlockZone: 5,
    goldCost: 150,
    hpWeakeningPct: 0.6,
    dmgWeakeningPct: 0.4,
    speedWeakeningPct: 0.32,
    weakeningLabel: 'Massively weakens the risen dead',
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

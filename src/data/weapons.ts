import type { FirearmId, RareItemId, SectionId } from './types';

export interface FirearmDefinition {
  id: FirearmId;
  name: string;
  unlockSection: SectionId;
  buyCost: number;
  baseDamage: number;
  pellets: number;
  spreadDeg: number;
  fireRatePerSec: number;
  rangePx: number;
  projectileSpeedPx: number;
  pierceCount: number;
  knockbackPx: number;
  upgradeDamagePctPerLevel: number;
  upgradeCosts: readonly [number, number, number, number];
}

export interface FuneralToolLevel {
  level: number;
  name: string;
  unlockSection: SectionId;
  goldCost: number;
  hoursPerFuneral: number;
}

export interface RareItemDefinition {
  id: RareItemId;
  name: string;
  slot: 'funeral_tool' | 'firearm';
  baseFirearmId?: FirearmId;
  description: string;
  funeralTimeDeltaHours?: number;
  graveWeakeningPct?: number;
  funeralRewardBonusPct?: number;
  bonusVsHeavyPct?: number;
  burnDps?: number;
  burnDurationSec?: number;
  knockbackBonusPct?: number;
  extraPierce?: number;
  lanternLightBonusPct?: number;
}

export const KEEPER_BASE_STATS = {
  baseHp: 100,
  moveSpeedPx: 288,
  baseMaxMana: 60,
  maxManaPerLevel: 25,
  maxManaUpgradeCosts: [25, 50, 85, 130, 190] as const,
} as const;

export const FIREARMS: Record<FirearmId, FirearmDefinition> = {
  revolver: {
    id: 'revolver',
    name: 'Revolver',
    unlockSection: 1,
    buyCost: 0,
    baseDamage: 14,
    pellets: 1,
    spreadDeg: 2,
    fireRatePerSec: 3.2,
    rangePx: 640,
    projectileSpeedPx: 980,
    pierceCount: 0,
    knockbackPx: 36,
    upgradeDamagePctPerLevel: 0.15,
    upgradeCosts: [65, 130, 220, 340],
  },
  blunderbuss: {
    id: 'blunderbuss',
    name: 'Blunderbuss',
    unlockSection: 2,
    buyCost: 160,
    baseDamage: 9,
    pellets: 5,
    spreadDeg: 36,
    fireRatePerSec: 1.3,
    rangePx: 352,
    projectileSpeedPx: 820,
    pierceCount: 0,
    knockbackPx: 84,
    upgradeDamagePctPerLevel: 0.15,
    upgradeCosts: [95, 175, 280, 410],
  },
  crossbow: {
    id: 'crossbow',
    name: 'Crossbow',
    unlockSection: 3,
    buyCost: 280,
    baseDamage: 34,
    pellets: 1,
    spreadDeg: 0,
    fireRatePerSec: 1.5,
    rangePx: 832,
    projectileSpeedPx: 1200,
    pierceCount: 2,
    knockbackPx: 52,
    upgradeDamagePctPerLevel: 0.15,
    upgradeCosts: [120, 220, 340, 480],
  },
};

export const FUNERAL_TOOLS: readonly FuneralToolLevel[] = [
  { level: 0, name: 'Rusty Spade', unlockSection: 1, goldCost: 0, hoursPerFuneral: 4.0 },
  { level: 1, name: 'Iron Spade', unlockSection: 1, goldCost: 80, hoursPerFuneral: 3.5 },
  { level: 2, name: 'Tempered Shovel', unlockSection: 2, goldCost: 180, hoursPerFuneral: 3.0 },
  { level: 3, name: 'Master Grave-Spade', unlockSection: 3, goldCost: 340, hoursPerFuneral: 2.5 },
  {
    level: 4,
    name: "Undertaker's Reliquary Spade",
    unlockSection: 4,
    goldCost: 550,
    hoursPerFuneral: 2.0,
  },
] as const;

export const RARE_ITEMS: Record<RareItemId, RareItemDefinition> = {
  blessed_spade: {
    id: 'blessed_spade',
    name: 'Blessed Spade',
    slot: 'funeral_tool',
    description: '-0.5h funeral duration; graves dug with it spawn zombies with -15% HP.',
    funeralTimeDeltaHours: -0.5,
    graveWeakeningPct: 0.15,
  },
  gilded_shovel: {
    id: 'gilded_shovel',
    name: "Gilded Undertaker's Shovel",
    slot: 'funeral_tool',
    description: '-0.5h funeral duration; +20% Gold and Faith earned from funerals.',
    funeralTimeDeltaHours: -0.5,
    funeralRewardBonusPct: 0.2,
  },
  silver_revolver: {
    id: 'silver_revolver',
    name: 'Silver-Lined Revolver',
    slot: 'firearm',
    baseFirearmId: 'revolver',
    description: '+25% bonus damage against Dread Brutes and Blight Spitters.',
    bonusVsHeavyPct: 0.25,
  },
  hellfire_blunderbuss: {
    id: 'hellfire_blunderbuss',
    name: 'Hellfire Blunderbuss',
    slot: 'firearm',
    baseFirearmId: 'blunderbuss',
    description: 'Pellets ignite undead for 6 DPS (2s) and deal +30% knockback.',
    burnDps: 6,
    burnDurationSec: 2.0,
    knockbackBonusPct: 0.3,
  },
  sanctified_crossbow: {
    id: 'sanctified_crossbow',
    name: 'Sanctified Crossbow',
    slot: 'firearm',
    baseFirearmId: 'crossbow',
    description: 'Bolts pierce +2 extra enemies and deal +20% damage inside Lantern light.',
    extraPierce: 2,
    lanternLightBonusPct: 0.2,
  },
};

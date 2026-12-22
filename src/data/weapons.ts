import type { FirearmId, RareItemId, ZoneId } from './types';

export interface FirearmDefinition {
  id: FirearmId;
  name: string;
  description: string;
  unlockZone: ZoneId;
  buyCost: number;
  baseDamage: number;
  pellets: number;
  spreadDeg: number;
  fireRatePerSec: number;
  rangePx: number;
  projectileSpeedPx: number;
  pierceCount: number;
  /** Push per shot; pellets share it equally. */
  knockbackPx: number;
  upgradeDamagePctPerLevel: number;
  upgradeCosts: readonly [number, number, number, number];
}

export interface FuneralToolLevel {
  level: number;
  name: string;
  unlockZone: ZoneId;
  goldCost: number;
  hoursPerFuneral: number;
}

export interface RareItemDefinition {
  id: RareItemId;
  name: string;
  slot: 'funeral_tool' | 'firearm';
  baseFirearmId?: FirearmId;
  /** Rare guns: what the Blacksmith pays for a level 1 copy. */
  sellGold?: number;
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
    description: 'Reliable all-rounder: accurate, quick shots at medium range.',
    unlockZone: 1,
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
    description: 'Wide blast of 5 pellets that pushes back. Best up close.',
    unlockZone: 2,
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
    description: 'Strong long-range bolt that passes through 2 enemies.',
    unlockZone: 3,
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
  { level: 0, name: 'Rusty Spade', unlockZone: 1, goldCost: 0, hoursPerFuneral: 4.0 },
  { level: 1, name: 'Iron Spade', unlockZone: 1, goldCost: 80, hoursPerFuneral: 3.5 },
  { level: 2, name: 'Tempered Shovel', unlockZone: 2, goldCost: 180, hoursPerFuneral: 3.0 },
  { level: 3, name: 'Master Grave-Spade', unlockZone: 3, goldCost: 340, hoursPerFuneral: 2.5 },
  {
    level: 4,
    name: "Undertaker's Reliquary Spade",
    unlockZone: 4,
    goldCost: 550,
    hoursPerFuneral: 2.0,
  },
] as const;

export const RARE_ITEMS: Record<RareItemId, RareItemDefinition> = {
  blessed_spade: {
    id: 'blessed_spade',
    name: 'Blessed Spade',
    slot: 'funeral_tool',
    description: 'Funerals take 0.5 h less, and zombies from graves dug with it have 15% less health.',
    funeralTimeDeltaHours: -0.5,
    graveWeakeningPct: 0.15,
  },
  gilded_shovel: {
    id: 'gilded_shovel',
    name: "Gilded Undertaker's Shovel",
    slot: 'funeral_tool',
    description: 'Funerals take 0.5 h less and pay 20% more Gold and Faith.',
    funeralTimeDeltaHours: -0.5,
    funeralRewardBonusPct: 0.2,
  },
  silver_revolver: {
    id: 'silver_revolver',
    name: 'Silver-Lined Revolver',
    slot: 'firearm',
    baseFirearmId: 'revolver',
    description: '25% more damage to Dread Brutes and Blight Spitters.',
    sellGold: 100,
    bonusVsHeavyPct: 0.25,
  },
  hellfire_blunderbuss: {
    id: 'hellfire_blunderbuss',
    name: 'Hellfire Blunderbuss',
    slot: 'firearm',
    baseFirearmId: 'blunderbuss',
    description: 'Sets zombies on fire (6 damage per second for 2 s) and pushes 30% harder.',
    sellGold: 160,
    burnDps: 6,
    burnDurationSec: 2.0,
    knockbackBonusPct: 0.3,
  },
  sanctified_crossbow: {
    id: 'sanctified_crossbow',
    name: 'Sanctified Crossbow',
    slot: 'firearm',
    baseFirearmId: 'crossbow',
    description: 'Bolts pass through 4 enemies and deal 20% more damage in lantern light.',
    sellGold: 220,
    extraPierce: 2,
    lanternLightBonusPct: 0.2,
  },
};

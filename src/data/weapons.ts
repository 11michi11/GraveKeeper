import type { FirearmId, RareFirearmId, RareItemId, RareToolId, ZoneId } from './types';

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
  /** For item boxes, where the full name is too long. */
  shortName?: string;
  unlockZone: ZoneId;
  goldCost: number;
  hoursPerFuneral: number;
}

export interface RareItemDefinition {
  id: RareItemId;
  name: string;
  /** For item boxes, where the full name is too long. */
  shortName?: string;
  slot: 'funeral_tool' | 'firearm';
  baseFirearmId?: FirearmId;
  /** What the item is worth; dropped items have this instead of a purchase price. */
  value: number;
  description: string;
  /** Rare spades: how much weaker zombies from graves dug with it are. */
  graveHpWeakeningPct?: number;
  graveDmgWeakeningPct?: number;
  graveSpeedWeakeningPct?: number;
  /** Added to the Relic drop chance of those zombies. */
  relicDropBonus?: number;
  funeralRewardBonusPct?: number;
  bonusVsHeavyPct?: number;
  burnDps?: number;
  burnDurationSec?: number;
  knockbackBonusPct?: number;
  extraPierce?: number;
  lanternLightBonusPct?: number;
}

export interface RareSpadeDefinition extends RareItemDefinition {
  id: RareToolId;
  slot: 'funeral_tool';
  /** The own spade level it is a variant of. */
  spadeLevel: 0 | 1 | 2 | 3 | 4;
  /** It drops only once this Zone is open. */
  unlockZone: ZoneId;
}

/** A rare spade's funerals are this much shorter than those of its spade level. */
export const RARE_SPADE_HOURS_SAVED = 0.5;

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
  {
    level: 3,
    name: 'Master Grave-Spade',
    shortName: 'Master Spade',
    unlockZone: 3,
    goldCost: 340,
    hoursPerFuneral: 2.5,
  },
  {
    level: 4,
    name: "Undertaker's Reliquary Spade",
    shortName: 'Reliquary Spade',
    unlockZone: 4,
    goldCost: 550,
    hoursPerFuneral: 2.0,
  },
] as const;

export const RARE_ITEMS: Record<RareToolId, RareSpadeDefinition> &
  Record<RareFirearmId, RareItemDefinition> = {
  blessed_spade: {
    id: 'blessed_spade',
    name: 'Blessed Spade',
    slot: 'funeral_tool',
    spadeLevel: 0,
    unlockZone: 1,
    value: 120,
    description: 'Zombies from its graves have 15% less health.',
    graveHpWeakeningPct: 0.15,
  },
  gilded_shovel: {
    id: 'gilded_shovel',
    name: "Gilded Undertaker's Shovel",
    shortName: 'Gilded Shovel',
    slot: 'funeral_tool',
    spadeLevel: 1,
    unlockZone: 1,
    value: 200,
    description: 'Its funerals pay 20% more Gold and Faith.',
    funeralRewardBonusPct: 0.2,
  },
  relic_shovel: {
    id: 'relic_shovel',
    name: "Relic Hunter's Shovel",
    shortName: 'Relic Shovel',
    slot: 'funeral_tool',
    spadeLevel: 2,
    unlockZone: 2,
    value: 320,
    description: 'Zombies from its graves drop Relics more often.',
    relicDropBonus: 0.1,
  },
  pallbearer_spade: {
    id: 'pallbearer_spade',
    name: "Pallbearer's Grave-Spade",
    shortName: 'Pallbearer Spade',
    slot: 'funeral_tool',
    spadeLevel: 3,
    unlockZone: 3,
    value: 480,
    description: 'Zombies from its graves are 15% slower.',
    graveSpeedWeakeningPct: 0.15,
  },
  saints_spade: {
    id: 'saints_spade',
    name: "Saint's Reliquary Spade",
    shortName: "Saint's Spade",
    slot: 'funeral_tool',
    spadeLevel: 4,
    unlockZone: 4,
    value: 700,
    description: 'Zombies from its graves have 15% less health and deal 15% less damage.',
    graveHpWeakeningPct: 0.15,
    graveDmgWeakeningPct: 0.15,
  },
  silver_revolver: {
    id: 'silver_revolver',
    name: 'Silver-Lined Revolver',
    shortName: 'Silver Revolver',
    slot: 'firearm',
    baseFirearmId: 'revolver',
    description: '25% more damage to Dread Brutes and Blight Spitters.',
    value: 200,
    bonusVsHeavyPct: 0.25,
  },
  hellfire_blunderbuss: {
    id: 'hellfire_blunderbuss',
    name: 'Hellfire Blunderbuss',
    slot: 'firearm',
    baseFirearmId: 'blunderbuss',
    description: 'Sets zombies on fire (6 damage per second for 2 s) and pushes 30% harder.',
    value: 320,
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
    value: 440,
    extraPierce: 2,
    lanternLightBonusPct: 0.2,
  },
};

import type { ZombieArchetypeId } from './types';

export interface ZombieArchetypeDefinition {
  id: ZombieArchetypeId;
  name: string;
  baseHp: number;
  speedPx: number;
  damage: number;
  attackCooldownSec: number;
  attackRangePx: number;
  projectileSpeedPx?: number;
  knockbackResistance: number;
  dropRates: {
    relic: number;
    healingSoul: number;
    rareItem: number;
  };
}

export const SPAWN_CONFIG = {
  clusterMinSize: 3,
  clusterMaxSize: 6,
  burstIntervalSec: 4.5,
  earlyBurstThresholdAlive: 3,
  telegraphDurationSec: 1.5,
  minStatMultiplierFloor: 0.35,
  healingSoulRestoreHp: 15,
} as const;

export const ZOMBIE_ARCHETYPES: Record<ZombieArchetypeId, ZombieArchetypeDefinition> = {
  shambler: {
    id: 'shambler',
    name: 'Shambler',
    baseHp: 36,
    speedPx: 145,
    damage: 10,
    attackCooldownSec: 1.0,
    attackRangePx: 48,
    knockbackResistance: 0,
    dropRates: {
      relic: 0.1,
      healingSoul: 0.08,
      rareItem: 0.005,
    },
  },
  ghoul: {
    id: 'ghoul',
    name: 'Ghoul',
    baseHp: 24,
    speedPx: 240,
    damage: 8,
    attackCooldownSec: 0.85,
    attackRangePx: 44,
    knockbackResistance: 0,
    dropRates: {
      relic: 0.12,
      healingSoul: 0.1,
      rareItem: 0.008,
    },
  },
  blight_spitter: {
    id: 'blight_spitter',
    name: 'Blight Spitter',
    baseHp: 32,
    speedPx: 135,
    damage: 12,
    attackCooldownSec: 2.2,
    attackRangePx: 384,
    projectileSpeedPx: 320,
    knockbackResistance: 0.1,
    dropRates: {
      relic: 0.18,
      healingSoul: 0.12,
      rareItem: 0.015,
    },
  },
  dread_brute: {
    id: 'dread_brute',
    name: 'Dread Brute',
    baseHp: 115,
    speedPx: 105,
    damage: 22,
    attackCooldownSec: 1.4,
    attackRangePx: 56,
    knockbackResistance: 0.5,
    dropRates: {
      relic: 0.4,
      healingSoul: 0.22,
      rareItem: 0.05,
    },
  },
};

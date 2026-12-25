import type { SkillBranch, SkillId, SkillTargeting, ZoneId } from './types';

export const MAX_SKILL_LEVEL = 3;

export interface SkillDefinition {
  id: SkillId;
  name: string;
  branch: SkillBranch;
  unlockZone: ZoneId;
  targeting: SkillTargeting;
  currency: 'gold' | 'faith';
  learnCost: number;
  upgradeCosts: readonly [number, number];
  cooldownSec: number;
  manaCost: number;
  rangePx: number;
  /** Radius of a circle, or half the width of an aimed line. */
  radiusPx: number;
  basePower: number;
  durationSec: number;
  /** Push per hit, on the same scale as `FirearmDefinition.knockbackPx`. */
  knockbackPx?: number;
  description: string;
  /** What levels 2 and 3 add, as shown to the player. */
  upgradeNotes: readonly [string, string];
  /** Damage per second to held zombies at levels 1-3 (Hallowed Chains). */
  holdDps?: readonly [number, number, number];
  /** Stun on impact and burning ground afterwards (Divine Judgment). */
  stunSec?: number;
  groundDps?: number;
}

export const SKILLS: Record<SkillId, SkillDefinition> = {
  shovel_sweep: {
    id: 'shovel_sweep',
    name: 'Shovel Sweep',
    branch: 'martial',
    unlockZone: 1,
    targeting: 'instant',
    currency: 'gold',
    learnCost: 45,
    upgradeCosts: [75, 140],
    cooldownSec: 4.0,
    manaCost: 0,
    rangePx: 128,
    radiusPx: 128,
    basePower: 24,
    durationSec: 0.2,
    knockbackPx: 190,
    description: 'Wide shovel swing in front of you: 24 damage and a strong push.',
    upgradeNotes: ['+25% damage', '+25% damage'],
  },
  evade_roll: {
    id: 'evade_roll',
    name: 'Evade Roll',
    branch: 'martial',
    unlockZone: 2,
    targeting: 'instant',
    currency: 'gold',
    learnCost: 110,
    upgradeCosts: [150, 240],
    cooldownSec: 5.5,
    manaCost: 0,
    rangePx: 224,
    radiusPx: 0,
    basePower: 0,
    durationSec: 0.35,
    description: 'Quick roll through zombies. Nothing can hurt you during it.',
    upgradeNotes: ['ready 1 s sooner', 'ready 1 s sooner'],
  },
  fan_volley: {
    id: 'fan_volley',
    name: 'Fan Volley',
    branch: 'martial',
    unlockZone: 3,
    targeting: 'instant',
    currency: 'gold',
    learnCost: 210,
    upgradeCosts: [260, 380],
    cooldownSec: 7.0,
    manaCost: 10,
    rangePx: 480,
    radiusPx: 0,
    basePower: 18,
    durationSec: 0.25,
    knockbackPx: 30,
    description: 'Burst of 7 shots in a wide fan, 18 damage each.',
    upgradeNotes: ['+25% damage', '+25% damage'],
  },
  gravebreaker_shot: {
    id: 'gravebreaker_shot',
    name: 'Gravebreaker Shot',
    branch: 'martial',
    unlockZone: 4,
    targeting: 'pause_line',
    currency: 'gold',
    learnCost: 340,
    upgradeCosts: [400, 560],
    cooldownSec: 9.5,
    manaCost: 15,
    rangePx: 896,
    radiusPx: 20,
    basePower: 95,
    durationSec: 0.25,
    knockbackPx: 190,
    description: 'Aimed shot through every zombie in line: 95 damage and a push nothing resists.',
    upgradeNotes: ['+25% damage', '+25% damage'],
  },
  lead_tempest: {
    id: 'lead_tempest',
    name: 'Lead Tempest',
    branch: 'martial',
    unlockZone: 5,
    targeting: 'pause_aoe',
    currency: 'gold',
    learnCost: 520,
    upgradeCosts: [600, 820],
    cooldownSec: 14.0,
    manaCost: 20,
    rangePx: 640,
    radiusPx: 224,
    basePower: 220,
    durationSec: 3.0,
    knockbackPx: 30,
    description: '3 s hail of silver in a large circle: 220 damage in total and heavy pushes.',
    upgradeNotes: ['+25% damage', '+25% damage'],
  },
  sanctuary_ward: {
    id: 'sanctuary_ward',
    name: 'Sanctuary Ward',
    branch: 'spirit',
    unlockZone: 1,
    targeting: 'instant',
    currency: 'faith',
    learnCost: 25,
    upgradeCosts: [45, 80],
    cooldownSec: 10.0,
    manaCost: 20,
    rangePx: 0,
    radiusPx: 0,
    basePower: 35,
    durationSec: 10.0,
    description:
      'Holy shield that absorbs 35 damage, and 20% faster steps, for 10 s. The wait starts when the shield is gone.',
    upgradeNotes: ['+25% shield and time', '+25% shield and time'],
  },
  hallowed_chains: {
    id: 'hallowed_chains',
    name: 'Hallowed Chains',
    branch: 'spirit',
    unlockZone: 2,
    targeting: 'pause_aoe',
    currency: 'faith',
    learnCost: 55,
    upgradeCosts: [80, 130],
    cooldownSec: 9.0,
    manaCost: 25,
    rangePx: 560,
    radiusPx: 176,
    basePower: 0,
    durationSec: 2.5,
    description: 'Holds every zombie in a circle for 2.5 s, then slows them by 40% for 3 s.',
    upgradeNotes: ['holds 3 s', 'holds 3.5 s, 20 damage per second'],
    holdDps: [0, 0, 20],
  },
  consecrated_bolt: {
    id: 'consecrated_bolt',
    name: 'Consecrated Bolt',
    branch: 'spirit',
    unlockZone: 3,
    targeting: 'pause_line',
    currency: 'faith',
    learnCost: 105,
    upgradeCosts: [145, 220],
    cooldownSec: 8.0,
    manaCost: 30,
    rangePx: 832,
    radiusPx: 32,
    basePower: 80,
    durationSec: 0.3,
    description: 'Aimed holy beam through zombies and walls: 80 damage.',
    upgradeNotes: ['+25% damage', '+25% damage'],
  },
  lantern_flare: {
    id: 'lantern_flare',
    name: 'Lantern Flare',
    branch: 'spirit',
    unlockZone: 4,
    targeting: 'pause_aoe',
    currency: 'faith',
    learnCost: 175,
    upgradeCosts: [230, 330],
    cooldownSec: 11.0,
    manaCost: 35,
    rangePx: 600,
    radiusPx: 192,
    basePower: 36,
    durationSec: 4.5,
    description: 'Burning circle for 4.5 s: 36 damage per second, and zombies hit 25% weaker.',
    upgradeNotes: ['+25% damage', '+25% damage'],
  },
  divine_judgment: {
    id: 'divine_judgment',
    name: 'Divine Judgment',
    branch: 'spirit',
    unlockZone: 5,
    targeting: 'pause_aoe',
    currency: 'faith',
    learnCost: 280,
    upgradeCosts: [360, 500],
    cooldownSec: 16.0,
    manaCost: 50,
    rangePx: 680,
    radiusPx: 256,
    basePower: 180,
    durationSec: 4.0,
    description: 'Pillar of dawn: 180 damage, a 2 s stun, then burning ground for 4 s.',
    upgradeNotes: ['+25% damage', '+25% damage'],
    stunSec: 2.0,
    groundDps: 40,
  },
};

export const SKILL_LIST: readonly SkillDefinition[] = Object.values(SKILLS);

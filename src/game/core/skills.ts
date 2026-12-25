import { SKILLS, type SkillId } from '../../data';

const POWER_PER_LEVEL = 0.25;
const EVADE_COOLDOWN_PER_LEVEL_SEC = 1;
const CHAINS_HOLD_PER_LEVEL_SEC = 0.5;
const SHOVEL_ARC_HALF_RAD = (70 * Math.PI) / 180;
/** Zombies this close are hit by the shovel even slightly behind the swing. */
const SHOVEL_CONTACT_PX = 28;

/** Sanctuary Ward: movement speed while the ward lasts. */
export const WARD_SPEED_MULT = 1.2;
export const FAN_VOLLEY_SHOTS = 7;
const FAN_VOLLEY_SPREAD_RAD = Math.PI / 3;
/** Hallowed Chains: the slow that follows the hold. */
export const CHAINS_SLOW_PCT = 0.4;
export const CHAINS_SLOW_SEC = 3;
/** Lantern Flare: how much weaker hits and bile are inside it. */
export const FLARE_WEAKEN_PCT = 0.25;

/** Damage factor of skill level 1-3. */
export function getPowerMult(level: number): number {
  return 1 + Math.max(0, level - 1) * POWER_PER_LEVEL;
}

/** What a zombie's hit or bile does while the zombie is weakened. */
export function weakenDamage(damage: number, isWeakened: boolean): number {
  return isWeakened ? Math.round(damage * (1 - FLARE_WEAKEN_PCT)) : damage;
}

export interface SkillStats {
  /** Damage, or shield strength for Sanctuary Ward. */
  readonly power: number;
  readonly cooldownSec: number;
  readonly manaCost: number;
  readonly durationSec: number;
}

/** Final numbers of a skill at level 1-3. */
export function getSkillStats(skillId: SkillId, level: number): SkillStats {
  const def = SKILLS[skillId];
  const extraLevels = Math.max(0, level - 1);
  const isEvade = skillId === 'evade_roll';
  const isChains = skillId === 'hallowed_chains';
  const isWard = skillId === 'sanctuary_ward';
  return {
    power: Math.round(def.basePower * getPowerMult(level)),
    cooldownSec: def.cooldownSec - (isEvade ? extraLevels * EVADE_COOLDOWN_PER_LEVEL_SEC : 0),
    manaCost: def.manaCost,
    durationSec:
      def.durationSec * (1 + (isWard ? extraLevels * POWER_PER_LEVEL : 0)) +
      (isChains ? extraLevels * CHAINS_HOLD_PER_LEVEL_SEC : 0),
  };
}

/** Everything skills change on the Keeper during one night. */
export interface SkillRuntime {
  readonly cooldowns: Readonly<Partial<Record<SkillId, number>>>;
  readonly shieldHp: number;
  readonly wardRemainingSec: number;
  readonly dashRemainingSec: number;
  /** Dash velocity in pixels per second. */
  readonly dashVx: number;
  readonly dashVy: number;
}

export const IDLE_SKILL_RUNTIME: SkillRuntime = {
  cooldowns: {},
  shieldHp: 0,
  wardRemainingSec: 0,
  dashRemainingSec: 0,
  dashVx: 0,
  dashVy: 0,
};

export function isAnySkillActive(runtime: SkillRuntime): boolean {
  return (
    runtime.wardRemainingSec > 0 ||
    runtime.dashRemainingSec > 0 ||
    Object.keys(runtime.cooldowns).length > 0
  );
}

/** The ward's cooldown starts when its shield is gone, not with the cast. */
const WARD_COOLDOWN = { sanctuary_ward: SKILLS.sanctuary_ward.cooldownSec } as const;

/** Seconds until a skill can be used again; stays at its full cooldown while the shield holds. */
export function getWaitSec(runtime: SkillRuntime, skillId: SkillId): number {
  return skillId === 'sanctuary_ward' && runtime.shieldHp > 0
    ? WARD_COOLDOWN.sanctuary_ward
    : (runtime.cooldowns[skillId] ?? 0);
}

export function stepSkillRuntime(runtime: SkillRuntime, dtSec: number): SkillRuntime {
  if (!isAnySkillActive(runtime)) {
    return runtime;
  }
  const cooldowns: Partial<Record<SkillId, number>> = {};
  for (const [id, remaining] of Object.entries(runtime.cooldowns) as [SkillId, number][]) {
    if (remaining > dtSec) {
      cooldowns[id] = remaining - dtSec;
    }
  }
  const wardRemainingSec = Math.max(0, runtime.wardRemainingSec - dtSec);
  const isShieldOver = runtime.shieldHp > 0 && wardRemainingSec === 0;
  return {
    ...runtime,
    cooldowns: isShieldOver ? { ...cooldowns, ...WARD_COOLDOWN } : cooldowns,
    wardRemainingSec,
    shieldHp: isShieldOver ? 0 : runtime.shieldHp,
    dashRemainingSec: Math.max(0, runtime.dashRemainingSec - dtSec),
  };
}

export type SkillCastCheck = 'ready' | 'cooldown' | 'mana';

export function checkSkillCast(
  runtime: SkillRuntime,
  skillId: SkillId,
  mana: number,
): SkillCastCheck {
  if (getWaitSec(runtime, skillId) > 0) {
    return 'cooldown';
  }
  return mana >= SKILLS[skillId].manaCost ? 'ready' : 'mana';
}

/** Starts the cooldown and any effect on the Keeper. `dashAngleRad` is used by Evade Roll. */
export function startSkill(
  runtime: SkillRuntime,
  skillId: SkillId,
  level: number,
  dashAngleRad: number,
): SkillRuntime {
  const stats = getSkillStats(skillId, level);
  if (skillId === 'sanctuary_ward') {
    return { ...runtime, shieldHp: stats.power, wardRemainingSec: stats.durationSec };
  }
  const next = {
    ...runtime,
    cooldowns: { ...runtime.cooldowns, [skillId]: stats.cooldownSec },
  };
  if (skillId === 'evade_roll') {
    const speedPx = SKILLS.evade_roll.rangePx / stats.durationSec;
    return {
      ...next,
      dashRemainingSec: stats.durationSec,
      dashVx: Math.cos(dashAngleRad) * speedPx,
      dashVy: Math.sin(dashAngleRad) * speedPx,
    };
  }
  return next;
}

/** The holy shield takes damage first; the rest reaches the Keeper's HP. */
export function absorbDamage(
  runtime: SkillRuntime,
  damage: number,
): { readonly runtime: SkillRuntime; readonly hpDamage: number } {
  const absorbed = Math.min(runtime.shieldHp, damage);
  if (absorbed <= 0) {
    return { runtime, hpDamage: damage };
  }
  const shieldHp = runtime.shieldHp - absorbed;
  const cooldowns =
    shieldHp > 0 ? runtime.cooldowns : { ...runtime.cooldowns, ...WARD_COOLDOWN };
  return { runtime: { ...runtime, shieldHp, cooldowns }, hpDamage: damage - absorbed };
}

/** Whether a zombie at the given offset from the Keeper is hit by a shovel swing. */
export function isInShovelArc(
  offsetX: number,
  offsetY: number,
  aimAngleRad: number,
  zombieRadiusPx: number,
): boolean {
  const distance = Math.hypot(offsetX, offsetY);
  if (distance <= SHOVEL_CONTACT_PX) {
    return true;
  }
  if (distance - zombieRadiusPx > SKILLS.shovel_sweep.rangePx) {
    return false;
  }
  const diff = Math.atan2(offsetY, offsetX) - aimAngleRad;
  return Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) <= SHOVEL_ARC_HALF_RAD;
}

/** Direction of each Fan Volley shot, from one edge of the fan to the other. */
export function getFanVolleyAngle(aimAngleRad: number, shotIndex: number): number {
  return aimAngleRad + FAN_VOLLEY_SPREAD_RAD * (shotIndex / (FAN_VOLLEY_SHOTS - 1) - 0.5);
}

import { describe, expect, it } from 'vitest';
import {
  absorbDamage,
  checkSkillCast,
  FAN_VOLLEY_SHOTS,
  getFanVolleyAngle,
  getPowerMult,
  getSkillStats,
  getWaitSec,
  IDLE_SKILL_RUNTIME,
  isInShovelArc,
  startSkill,
  stepSkillRuntime,
  weakenDamage,
} from '../src/game/core/skills';

describe('skills', () => {
  it('scales with levels as agreed', () => {
    expect([1, 2, 3].map((l) => getSkillStats('shovel_sweep', l).power)).toEqual([24, 30, 36]);
    expect([1, 2, 3].map((l) => getSkillStats('sanctuary_ward', l).power)).toEqual([35, 44, 53]);
    expect([1, 2, 3].map((l) => getSkillStats('evade_roll', l).cooldownSec)).toEqual([
      5.5, 4.5, 3.5,
    ]);
    expect([1, 2, 3].map((l) => getSkillStats('hallowed_chains', l).durationSec)).toEqual([
      2.5, 3, 3.5,
    ]);
    expect(getSkillStats('fan_volley', 3).cooldownSec).toBe(7);
  });

  it('checks cooldown before Mana and becomes ready again', () => {
    expect(checkSkillCast(IDLE_SKILL_RUNTIME, 'sanctuary_ward', 19)).toBe('mana');
    expect(checkSkillCast(IDLE_SKILL_RUNTIME, 'sanctuary_ward', 20)).toBe('ready');
    let runtime = startSkill(IDLE_SKILL_RUNTIME, 'shovel_sweep', 1, 0);
    expect(checkSkillCast(runtime, 'shovel_sweep', 0)).toBe('cooldown');
    expect(checkSkillCast(runtime, 'evade_roll', 0)).toBe('ready');
    runtime = stepSkillRuntime(runtime, 3.9);
    expect(checkSkillCast(runtime, 'shovel_sweep', 0)).toBe('cooldown');
    runtime = stepSkillRuntime(runtime, 0.2);
    expect(checkSkillCast(runtime, 'shovel_sweep', 0)).toBe('ready');
    expect(stepSkillRuntime(runtime, 1)).toBe(runtime);
  });

  it('lets the ward absorb damage until it is used up or runs out', () => {
    const warded = startSkill(IDLE_SKILL_RUNTIME, 'sanctuary_ward', 1, 0);
    const first = absorbDamage(warded, 22);
    expect(first.hpDamage).toBe(0);
    const second = absorbDamage(first.runtime, 22);
    expect(second.hpDamage).toBe(9);
    expect(second.runtime.shieldHp).toBe(0);
    expect(stepSkillRuntime(warded, 9.9).shieldHp).toBe(35);
    expect(stepSkillRuntime(warded, 10).shieldHp).toBe(0);
    expect(absorbDamage(IDLE_SKILL_RUNTIME, 10).hpDamage).toBe(10);
  });

  it('lets the ward last longer with each level', () => {
    expect([1, 2, 3].map((l) => getSkillStats('sanctuary_ward', l).durationSec)).toEqual([
      10, 12.5, 15,
    ]);
  });

  it('starts the cooldown of the ward when its shield is gone', () => {
    const warded = startSkill(IDLE_SKILL_RUNTIME, 'sanctuary_ward', 1, 0);
    expect(warded.cooldowns.sanctuary_ward).toBeUndefined();
    expect(checkSkillCast(warded, 'sanctuary_ward', 99)).toBe('cooldown');

    const timeOver = stepSkillRuntime(warded, 10);
    expect(getWaitSec(timeOver, 'sanctuary_ward')).toBe(10);
    expect(checkSkillCast(stepSkillRuntime(timeOver, 10), 'sanctuary_ward', 99)).toBe('ready');

    // Broken: the wait starts at once and is not restarted when the speed runs out.
    const broken = absorbDamage(stepSkillRuntime(warded, 4), 50).runtime;
    expect(getWaitSec(broken, 'sanctuary_ward')).toBe(10);
    expect(broken.wardRemainingSec).toBe(6);
    expect(getWaitSec(stepSkillRuntime(broken, 7), 'sanctuary_ward')).toBe(3);
  });

  it('rolls 224 px in 0.35 s', () => {
    const runtime = startSkill(IDLE_SKILL_RUNTIME, 'evade_roll', 1, Math.PI / 2);
    expect(runtime.dashVx * 0.35).toBeCloseTo(0, 6);
    expect(runtime.dashVy * 0.35).toBeCloseTo(224, 6);
    expect(stepSkillRuntime(runtime, 0.35).dashRemainingSec).toBe(0);
  });

  it('swings the shovel across 140 degrees in front, also around the angle wrap', () => {
    expect(isInShovelArc(120, 0, 0, 16)).toBe(true);
    expect(isInShovelArc(150, 0, 0, 16)).toBe(false);
    expect(isInShovelArc(20, 90, 0, 16)).toBe(false);
    expect(isInShovelArc(40, 90, 0, 16)).toBe(true);
    expect(isInShovelArc(-90, 0, 0, 16)).toBe(false);
    expect(isInShovelArc(-20, 0, 0, 16)).toBe(true);
    expect(isInShovelArc(-90, -20, Math.PI - 0.1, 16)).toBe(true);
  });

  it('spreads the volley evenly over 60 degrees', () => {
    const angles = Array.from({ length: FAN_VOLLEY_SHOTS }, (_, i) => getFanVolleyAngle(1, i));
    expect(angles[0]).toBeCloseTo(1 - Math.PI / 6, 6);
    expect(angles[3]).toBeCloseTo(1, 6);
    expect(angles[6]).toBeCloseTo(1 + Math.PI / 6, 6);
  });
});

describe('aimed skill effects', () => {
  it('scales damage by a quarter per level and weakens hits in a flare', () => {
    expect([1, 2, 3].map(getPowerMult)).toEqual([1, 1.25, 1.5]);
    expect(weakenDamage(22, false)).toBe(22);
    expect(weakenDamage(22, true)).toBe(17);
    expect(weakenDamage(12, true)).toBe(9);
  });
});

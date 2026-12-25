/** The four instant skills: numbers, cooldown, Mana, refusal. */
import { SKILLS, type SkillId } from '../../../../src/data';
import type { Scenario, Sim } from '../harness';

const LOADOUT = ['shovel_sweep', 'fan_volley', 'evade_roll', 'sanctuary_ward'] as const;

function setLevels(sim: Sim, level: number) {
  sim.give({
    skillLevels: Object.fromEntries(LOADOUT.map((id) => [id, level])),
    skillLoadout: [...LOADOUT],
  });
}

/** A new night, facing right. */
function fresh(sim: Sim, x = 0) {
  sim.beginNight();
  sim.placeKeeper(x);
  sim.scene.facing = 'right';
}

const scenario: Scenario = async (sim) => {
  const use = (skillId: SkillId) => {
    sim.go({ type: 'USE_SKILL', slotIndex: LOADOUT.indexOf(skillId as (typeof LOADOUT)[number]) as 0 });
    sim.frame();
  };
  const cooldown = (skillId: SkillId) => sim.scene.skillRuntime.cooldowns[skillId] ?? 0;
  const lost = (zombie: any) => zombie.stats.maxHp - zombie.hp;
  const target = (dx: number) => sim.spawn('dread_brute', dx, 0, { still: true, harmless: true, hp: 1000 });
  setLevels(sim, 1);

  // Shovel Sweep.
  fresh(sim);
  const front = target(90);
  const far = target(190);
  const behind = target(-90);
  const startX = front.x;
  use('shovel_sweep');
  sim.near('sweep cooldown', cooldown('shovel_sweep'), SKILLS.shovel_sweep.cooldownSec, 0.05);
  sim.step(0.5);
  sim.equal('sweep damage front / far / behind', [lost(front), lost(far), lost(behind)], [24, 0, 0]);
  sim.check('sweep pushes', front.x - startX > 20, front.x - startX);
  sim.equal('sweep is free', sim.scene.keeperMana, 60);
  sim.check('slot not ready on cooldown', !sim.hud().skillSlots[0].isReady);
  front.x = sim.scene.playerX + 90;
  use('shovel_sweep');
  sim.equal('no second sweep on cooldown', lost(front), 24);
  sim.step(3.6);
  sim.check('slot ready again', sim.hud().skillSlots[0].isReady);

  setLevels(sim, 2);
  fresh(sim);
  const upgraded = target(90);
  use('shovel_sweep');
  sim.equal('sweep Lv 2 damage', lost(upgraded), 30);
  setLevels(sim, 1);

  // Fan Volley.
  fresh(sim);
  const close = target(70);
  const bullets = new Set<unknown>();
  sim.go({ type: 'USE_SKILL', slotIndex: 1 });
  sim.step(0.6, () => sim.bullets.forEach((b: unknown) => bullets.add(b)));
  sim.equal('volley shots', bullets.size, 7);
  sim.check('volley damage comes in 18s', lost(close) >= 18 && lost(close) % 18 === 0, lost(close));
  sim.equal('volley Mana', sim.scene.keeperMana, 60 - SKILLS.fan_volley.manaCost);
  sim.near('volley cooldown', cooldown('fan_volley'), SKILLS.fan_volley.cooldownSec - 0.6, 0.05);

  fresh(sim);
  sim.scene.keeperMana = 9;
  use('fan_volley');
  sim.equal('refused without Mana: shots, Mana, cooldown', [sim.bullets.length, sim.scene.keeperMana, cooldown('fan_volley')], [0, 9, 0]);
  sim.equal('refusal toast', sim.toast()?.text, 'Not enough Mana');

  // Evade Roll: a brute follows the Keeper and swings on every frame.
  fresh(sim, -250);
  const chaser = target(-200);
  chaser.stats = { ...chaser.stats, damage: 22 };
  const follow = () => {
    chaser.x = sim.scene.playerX + 30;
    chaser.attackCooldownSec = 0;
  };
  const from = sim.keeperX();
  follow();
  use('evade_roll');
  sim.step(SKILLS.evade_roll.durationSec - 2 / 60, follow);
  sim.equal('nothing hurts during the roll', sim.hud().hp, 100);
  sim.step(2 / 60);
  sim.near('roll distance', sim.keeperX() - from, SKILLS.evade_roll.rangePx, 12);
  sim.step(0.1, follow);
  sim.equal('hurt again after the roll', sim.hud().hp, 78);
  sim.near('roll cooldown', cooldown('evade_roll'), SKILLS.evade_roll.cooldownSec - 0.45, 0.1);
  setLevels(sim, 2);
  fresh(sim);
  use('evade_roll');
  sim.near('roll Lv 2 cooldown', cooldown('evade_roll'), SKILLS.evade_roll.cooldownSec - 1, 0.05);
  setLevels(sim, 1);

  // Sanctuary Ward.
  fresh(sim);
  const hitter = target(30);
  hitter.stats = { ...hitter.stats, damage: 22 };
  hitter.attackCooldownSec = 9;
  use('sanctuary_ward');
  sim.equal('ward shield and Mana', [sim.hud().shieldHp, sim.scene.keeperMana], [35, 40]);
  const hit = () => {
    hitter.x = sim.scene.playerX + 30;
    hitter.attackCooldownSec = 0;
    sim.frame();
    hitter.attackCooldownSec = 9;
  };
  hit();
  sim.equal('first hit stays in the shield', [sim.hud().hp, sim.hud().shieldHp], [100, 13]);
  sim.step(0.7); // past the hit protection
  hit();
  sim.equal('second hit breaks through', [sim.hud().hp, sim.hud().shieldHp], [91, 0]);
  sim.near('a broken ward starts its cooldown', cooldown('sanctuary_ward'), 10, 0.05);

  const walkSpeed = (warded: boolean) => {
    fresh(sim, -250);
    if (warded) use('sanctuary_ward');
    const x = sim.keeperX();
    sim.input({ move: { x: 1, y: 0 } });
    sim.step(0.5);
    sim.input({});
    return (sim.keeperX() - x) / 0.5;
  };
  sim.near('ward walking speed', walkSpeed(true) / walkSpeed(false), 1.2, 0.01);
  fresh(sim);
  use('sanctuary_ward');
  sim.step(SKILLS.sanctuary_ward.durationSec - 0.2);
  sim.equal('ward holds until its end', [sim.hud().shieldHp, cooldown('sanctuary_ward') ?? 0], [35, 0]);
  sim.step(0.3);
  sim.equal('ward runs out', sim.hud().shieldHp, 0);
  await sim.snapshot('skills');
};

export default scenario;

/** Hallowed Chains: hold, slow, Lv 3 damage, no push, held zombies still attack. */
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const cast = (level: number, dx: number) => {
    const { x, y } = sim.keeper();
    const target = sim.centre.x + dx;
    sim.scene.aimedCast = {
      skillId: 'hallowed_chains',
      level,
      originX: x,
      originY: y,
      x: target,
      y: sim.centre.y,
      angleRad: Math.atan2(sim.centre.y - y + 30, target - x),
    };
    sim.frame();
  };
  const lost = (z: any) => z.stats.maxHp - z.hp;
  const fresh = () => {
    sim.beginNight();
    sim.placeKeeper(-280);
  };

  // Hold and slow, measured on a walking zombie next to an untouched one.
  fresh();
  const walker = sim.spawn('shambler', 230, 0, { harmless: true, hp: 1000 });
  const speedOver = (seconds: number) => {
    const from = walker.x;
    sim.step(seconds);
    return (from - walker.x) / seconds;
  };
  const full = speedOver(0.5);
  const atCast = walker.x;
  cast(1, 200);
  sim.step(2.4);
  sim.near('held for 2.5 s', walker.x, atCast, 0.01);
  sim.check('a held zombie stands frozen', walker.sprite.anims.isPaused);
  sim.step(0.2);
  sim.check('walking again, animated', !walker.sprite.anims.isPaused && walker.x < atCast);
  sim.near('slowed by 40%', speedOver(2.6) / full, 0.6, 0.03);
  sim.step(0.3);
  sim.near('full speed after 3 s', speedOver(0.5) / full, 1, 0.03);
  sim.equal('no damage at Lv 1', lost(walker), 0);

  // Lv 2 holds 3 s; Lv 3 holds 3.5 s and hits three times for 20.
  for (const [level, hold] of [[2, 3], [3, 3.5]] as const) {
    fresh();
    const z = sim.spawn('shambler', 100, 0, { harmless: true, hp: 1000 });
    const from = z.x;
    cast(level, 100);
    sim.step(hold - 0.1);
    sim.near(`Lv ${level} holds ${hold} s`, z.x, from, 0.01);
    sim.step(0.2);
    sim.check(`Lv ${level} lets go after ${hold} s`, z.x < from, from - z.x);
    sim.step(3);
    sim.equal(`Lv ${level} total damage`, lost(z), level === 3 ? 60 : 0);
  }
  fresh();
  const ticked = sim.spawn('shambler', 100, 0, { still: true, harmless: true, hp: 1000 });
  cast(3, 100);
  sim.step(0.9);
  sim.equal('no hit before 1 s', lost(ticked), 0);
  sim.step(0.2);
  sim.equal('first hit at 1 s', lost(ticked), 20);

  // Only those inside at the cast; no push; teeth still work.
  fresh();
  const biter = sim.spawn('dread_brute', -240, 0, { still: true, hp: 1000 });
  const outside = sim.spawn('shambler', 90, 0, { still: true, harmless: true, hp: 1000 });
  const held = sim.spawn('shambler', -150, 0, { still: true, harmless: true, hp: 1000 });
  cast(3, -240);
  sim.equal('outside is not caught', outside.holdSec, 0);
  const late = sim.spawn('shambler', -310, 60, { harmless: true, hp: 1000 });
  const x = held.x;
  sim.night.horde.push(held, 0, 190);
  biter.attackCooldownSec = 0;
  sim.step(1.1);
  sim.equal('held zombie cannot be pushed', held.x, x);
  sim.check('held zombie still attacks', sim.hud().hp < 100, sim.hud().hp);
  sim.equal('walking in later is not caught', [late.holdSec, lost(late), lost(outside)], [0, 0, 0]);
  await sim.snapshot('held');

  sim.beginNight();
  sim.equal('cleared with a new night', sim.night.areaSkills.areas.length, 0);
};

export default scenario;

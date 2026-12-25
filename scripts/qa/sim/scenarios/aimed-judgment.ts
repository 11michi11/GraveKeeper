/** Divine Judgment: the pillar at 0.6 s, the stun and the consecrated ground. */
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const cast = (level: number, dx: number) => {
    const { x, y } = sim.keeper();
    const target = sim.centre.x + dx;
    sim.scene.aimedCast = {
      skillId: 'divine_judgment',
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
  /** From the frame of the cast to the frame in which the pillar strikes, 0.6 s after it. */
  const strike = () => sim.step(35 / 60);
  const put = (dx: number, dy = 0) =>
    sim.spawn('shambler', dx, dy, { still: true, harmless: true, hp: 2000 });
  const fresh = () => {
    sim.beginNight();
    sim.setKeeper({ hp: 100 });
    sim.placeKeeper(-280);
  };

  fresh();
  const inside = put(100);
  const outside = put(100 + 330);
  cast(1, 100);
  sim.step(34 / 60);
  sim.equal('nothing before the pillar', [lost(inside), inside.stunSec], [0, 0]);
  sim.frame();
  sim.equal('pillar at 0.6 s: inside / outside', [lost(inside), lost(outside)], [180, 0]);
  sim.check('the pillar stuns', inside.stunSec > 1.9, inside.stunSec);
  const walker = put(160, 80);
  put(20, -60);
  sim.equal('walking in later is not stunned', walker.stunSec, 0);
  sim.step(0.15);
  await sim.snapshot('pillar');
  sim.step(1);
  await sim.snapshot('ground');
  sim.step(3);
  sim.equal('Lv 1 total / walked in later', [lost(inside), lost(walker)], [340, 160]);
  sim.equal('cleared', sim.night.areaSkills.areas.length, 0);

  fresh();
  const upgraded = put(100);
  cast(3, 100);
  sim.step(4.7);
  sim.equal('Lv 3 total', lost(upgraded), 510);

  // Those inside at the strike count, not those inside at the cast.
  fresh();
  const leaver = put(100);
  const comer = put(-300);
  cast(1, 100);
  sim.step(0.3);
  [leaver.x, comer.x] = [comer.x, leaver.x];
  strike();
  sim.equal('walked out / in before the pillar', [lost(leaver), leaver.stunSec > 0, lost(comer), comer.stunSec > 0], [0, false, 180, true]);

  // Stunned zombies neither walk nor bite nor spit.
  fresh();
  const biter = sim.spawn('dread_brute', -240, 0, { hp: 2000 });
  const walking = sim.spawn('shambler', 100, 0, { harmless: true, hp: 2000 });
  const spitter = sim.spawn('blight_spitter', -40, 90, { still: true, hp: 2000 });
  biter.attackCooldownSec = 9;
  spitter.attackCooldownSec = 9;
  cast(1, -80);
  sim.step(0.5);
  spitter.attackCooldownSec = 0;
  sim.frame();
  sim.check('spitter is winding up', spitter.spitWindupSec > 0, spitter.spitWindupSec);
  sim.step(4 / 60);
  biter.attackCooldownSec = 0;
  const x = walking.x;
  let orbs = 0;
  sim.step(1.9, () => (orbs = Math.max(orbs, sim.bile.length)));
  sim.equal('stunned: no walking, biting or spitting', [walking.x, sim.hud().hp, orbs], [x, 100, 0]);
  sim.check('stunned zombies stand frozen', walking.sprite.anims.isPaused);
  sim.step(0.3);
  sim.check('they recover after 2 s', walking.x < x && sim.hud().hp < 100, [x - walking.x, sim.hud().hp]);
};

export default scenario;

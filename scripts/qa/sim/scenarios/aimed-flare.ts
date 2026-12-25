/** Lantern Flare: landing, burn ticks, late walkers, weakened hits and bile, walls, end of night. */
import { TILE_SIZE } from '../../../../src/data';
import { isPointBlockedForProjectile } from '../../../../src/game/core/collision';
import type { Scenario, Sim } from '../harness';

/** An alley square below another one with cover between them. */
function acrossWall(sim: Sim) {
  const zones = new Set([1 as const]);
  const centre = (tile: any) => ({ x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE });
  const alleys = sim.map.tiles.filter((t: any) => t.type === 'ALLEY' && t.zoneId === 1);
  for (const a of alleys) {
    for (const b of alleys) {
      if (a.x !== b.x || b.y - a.y < 2 || b.y - a.y > 4) continue;
      const blocked = Array.from({ length: b.y - a.y - 1 }, (_, i) => a.y + 1 + i).every((y) => {
        const p = centre({ x: a.x, y });
        return isPointBlockedForProjectile(sim.map, p.x, p.y, 1, zones);
      });
      if (blocked) return { above: centre(a), below: centre(b) };
    }
  }
  throw new Error('No two alley squares with cover between them');
}

const scenario: Scenario = async (sim) => {
  const castAt = (level: number, x: number, y: number) => {
    const keeper = sim.keeper();
    sim.scene.aimedCast = {
      skillId: 'lantern_flare',
      level,
      originX: keeper.x,
      originY: keeper.y,
      x,
      y,
      angleRad: Math.atan2(y - keeper.y + 30, x - keeper.x),
    };
    sim.frame();
  };
  const cast = (level: number, dx: number) => castAt(level, sim.centre.x + dx, sim.centre.y);
  const lost = (z: any) => z.stats.maxHp - z.hp;
  const put = (dx: number, dy = 0) =>
    sim.spawn('shambler', dx, dy, { still: true, harmless: true, hp: 1000 });
  const fresh = () => {
    sim.beginNight();
    sim.setKeeper({ hp: 100 });
    sim.placeKeeper(-280);
  };

  fresh();
  const inside = put(100);
  const outside = put(100 + 250);
  cast(1, 100);
  sim.step(0.7);
  sim.equal('no burn before 0.75 s, half a second after the landing', lost(inside), 0);
  sim.step(0.1);
  sim.equal('first tick', lost(inside), 18);
  const walker = put(160, 60);
  put(40, -50);
  sim.step(1);
  await sim.snapshot('burning');
  sim.step(2.95);
  sim.equal('Lv 1 total / walked in later / outside', [lost(inside), lost(walker), lost(outside)], [162, 144, 0]);
  sim.step(1);
  sim.equal('nothing after it ends', [lost(inside), sim.night.areaSkills.areas.length], [162, 0]);

  fresh();
  const upgraded = put(100);
  cast(3, 100);
  sim.step(5);
  sim.equal('Lv 3 total', lost(upgraded), 243);

  // Weakened teeth, and whole again outside.
  fresh();
  const biter = sim.spawn('dread_brute', -240, 0, { still: true, hp: 1000 });
  biter.attackCooldownSec = 9;
  const damage = biter.stats.damage;
  const bite = () => {
    const hp = sim.hud().hp;
    biter.attackCooldownSec = 0;
    sim.frame();
    biter.attackCooldownSec = 9;
    return hp - sim.hud().hp;
  };
  /** From the frame of the cast to the frame in which the lanterns land, 0.25 s after it. */
  const land = () => sim.step(14 / 60);
  cast(1, -240);
  sim.check('not weakened before the landing', !biter.isWeakened);
  land();
  sim.equal('hit inside the landed flare', bite(), Math.round(damage * 0.75));
  sim.step(0.7);
  biter.x = sim.centre.x - 320;
  cast(1, 100);
  sim.step(4.6);
  sim.equal('whole again once the flare is over', bite(), damage);

  fresh();
  const leaver = put(-240);
  leaver.stats = { ...leaver.stats, damage };
  leaver.attackCooldownSec = 9;
  cast(1, -240);
  sim.step(13 / 60);
  sim.check('nothing before the landing', !leaver.isWeakened);
  sim.frame();
  sim.check('weakened from the landing', leaver.isWeakened);
  leaver.x = sim.centre.x + 100;
  sim.frame();
  sim.check('not weakened after leaving', !leaver.isWeakened);

  // Bile is decided when it is spat.
  fresh();
  const spitter = sim.spawn('blight_spitter', -40, 0, { still: true, hp: 1000 });
  spitter.attackCooldownSec = 9;
  cast(1, -40);
  land();
  sim.spit(spitter, sim.keeper().x, sim.keeper().y);
  sim.equal('weakened bile', sim.bile[0]?.damage, Math.round(spitter.stats.damage * 0.75));

  // Spirit fire passes walls.
  const { above, below } = acrossWall(sim);
  fresh();
  sim.placeKeeper(below.x - sim.centre.x, below.y - sim.centre.y);
  const hidden = put(0);
  hidden.x = above.x;
  hidden.y = above.y;
  castAt(1, above.x, above.y);
  sim.step(1.3);
  sim.check('burns behind a wall', lost(hidden) === 36, lost(hidden));

  sim.scene.completeDawn(false);
  sim.equal('cleared at Dawn', sim.night.areaSkills.areas.length, 0);
};

export default scenario;

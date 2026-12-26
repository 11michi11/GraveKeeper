/** Blight Spitter: bile with line of sight, hit protection, walls stop bile. */
import { TILE_SIZE } from '../../../../src/data';
import { KEEPER_HIT_IFRAMES_SEC } from '../../../../src/game/core/combat';
import { isPointBlockedForProjectile } from '../../../../src/game/core/collision';
import type { Scenario, Sim } from '../harness';

type Point = { x: number; y: number };

/** Two Zone 1 alley squares in one column with cover between them, close enough to spit. */
function acrossWall(sim: Sim): { near: Point; far: Point } {
  const { map } = sim;
  const zones = new Set([1 as const]);
  const centre = (tile: any): Point => ({ x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE });
  const alleys = map.tiles.filter((t: any) => t.type === 'ALLEY' && t.zoneId === 1);
  for (const a of alleys) {
    for (const b of alleys) {
      if (a.x !== b.x || b.y - a.y < 2 || b.y - a.y > 6) continue;
      const blocked = Array.from({ length: b.y - a.y - 1 }, (_, i) => a.y + 1 + i).some((y) => {
        const p = centre({ x: a.x, y });
        return isPointBlockedForProjectile(map, p.x, p.y, 1, zones);
      });
      if (blocked) return { near: centre(a), far: centre(b) };
    }
  }
  throw new Error('No two alley squares with cover between them');
}

const scenario: Scenario = async (sim) => {
  sim.beginNight();
  sim.placeKeeper(100);
  const spitter = sim.spawn('blight_spitter', -100);
  const also = sim.spawn('blight_spitter', -140, 0);
  const damage = spitter.stats.damage;
  const startX = spitter.x;
  let orbs = 0;
  let glowed = false;
  const shot = async (name: string) => sim.snapshot(name);
  while (!glowed) {
    sim.frame();
    glowed = spitter.spitWindupSec > 0 && spitter.spitWindupSec < 0.1;
  }
  await shot('glow');
  while (sim.bile.length === 0) sim.frame();
  const first = sim.bile[0];
  const picture = first.image;
  sim.near('bile leaves the mouth', spitter.y - picture.y, 59, 8);
  await shot('mouth');
  sim.step(0.35);
  sim.check('and glides onto its real path', Math.hypot(picture.x - first.x, picture.y - first.y) < 1);
  orbs = sim.bile.length;
  sim.step(1.2, () => (orbs = Math.max(orbs, sim.bile.length)));
  sim.check('its picture is gone after the hit', !picture.active);
  sim.equal('two orbs in the air', orbs, 2);
  sim.equal('two orbs together hurt once', sim.hud().hp, 100 - damage);
  sim.check('a spitter with sight stands and spits', Math.abs(spitter.x - startX) < 1 && also.spitWindupSec <= 0, spitter.x - startX);
  sim.step(2.2);
  sim.equal('the next volley hurts again', sim.hud().hp, 100 - 2 * damage);

  // The protection also covers teeth.
  sim.beginNight();
  sim.placeKeeper(100);
  sim.setKeeper({ hp: 100 });
  const shooter = sim.spawn('blight_spitter', -100, 0, { still: true });
  for (let i = 0; i < 120 && sim.hud().hp === 100; i++) sim.frame();
  sim.equal('bile hurts', sim.hud().hp, 100 - shooter.stats.damage);
  const biter = sim.spawn('shambler', 140, 0, { still: true });
  const bite = () => {
    biter.x = sim.keeper().x + 30;
    biter.attackCooldownSec = 0;
    sim.frame();
    biter.attackCooldownSec = 9;
  };
  biter.attackCooldownSec = 9;
  sim.step(KEEPER_HIT_IFRAMES_SEC - 0.1);
  bite();
  sim.equal('no damage within 0.6 s', sim.hud().hp, 100 - shooter.stats.damage);
  sim.step(0.15);
  bite();
  sim.equal('damage after 0.6 s', sim.hud().hp, 100 - shooter.stats.damage - biter.stats.damage);

  // Cover.
  const { near, far } = acrossWall(sim);
  sim.beginNight();
  sim.setKeeper({ hp: 100 });
  sim.placeKeeper(far.x - sim.centre.x, far.y - sim.centre.y);
  const hidden = sim.spawn('blight_spitter', 0, 0, { still: true });
  hidden.x = near.x;
  hidden.y = near.y;
  let shots = 0;
  sim.step(2, () => (shots += sim.bile.length));
  sim.equal('no spit without line of sight', shots, 0);
  sim.spit(hidden, far.x, far.y);
  const orb = sim.bile[0];
  sim.step(1);
  sim.equal('wall swallows the bile', [sim.bile.length, sim.hud().hp], [0, 100]);
  sim.check('before it gets through', orb.y < far.y - TILE_SIZE / 2, far.y - orb.y);
  await sim.snapshot('cover');
};

export default scenario;

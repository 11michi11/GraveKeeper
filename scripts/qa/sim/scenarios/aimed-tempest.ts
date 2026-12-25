/** Lead Tempest: ten hits, pushes away from the casting spot, short stops, walls. */
import { TILE_SIZE } from '../../../../src/data';
import { isReachable } from '../../../../src/game/core/aimedSkills';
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
  const zones = new Set([1 as const]);
  const castAt = (level: number, x: number, y: number) => {
    const keeper = sim.keeper();
    sim.scene.aimedCast = {
      skillId: 'lead_tempest',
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
  const put = (archetype: 'shambler' | 'dread_brute', dx: number, dy = 0) =>
    sim.spawn(archetype, dx, dy, { still: true, harmless: true, hp: 1000 });
  const fresh = () => {
    sim.beginNight();
    sim.placeKeeper(-280);
  };

  fresh();
  const near = put('shambler', -80, -30);
  const brute = put('dread_brute', -80, 60);
  const outside = put('shambler', 360);
  const from = [near.x, brute.x];
  cast(1, 0);
  sim.step(0.35);
  sim.equal('first hit at 0.3 s', lost(near), 22);
  sim.check('a hit stops walking', near.haltSec > 0, near.haltSec);
  sim.step(0.16);
  sim.equal('walks again after 0.15 s', near.haltSec, 0);
  const late = put('shambler', 90, 0);
  sim.step(0.3);
  await sim.snapshot('hail');
  sim.step(2.4);
  sim.equal('Lv 1 total / brute / outside', [lost(near), lost(brute), lost(outside)], [220, 220, 0]);
  sim.check('walked in later is hit too', lost(late) > 0, lost(late));
  const pushed = [near.x - from[0]!, brute.x - from[1]!];
  sim.check('pushed away from the casting spot, about 20 px a hit', pushed[0]! > 150 && pushed[0]! < 230, pushed);
  sim.near('a brute resists half', pushed[1]! / pushed[0]!, 0.5, 0.1);
  sim.equal('cleared', sim.night.areaSkills.areas.length, 0);

  fresh();
  const upgraded = put('shambler', -80);
  cast(3, 0);
  sim.step(3.2);
  sim.equal('Lv 3 total', lost(upgraded), 330);

  const { above, below } = acrossWall(sim);
  fresh();
  sim.placeKeeper(below.x - sim.centre.x, below.y - sim.centre.y);
  const hidden = put('shambler', 0);
  hidden.x = above.x;
  hidden.y = above.y;
  castAt(1, above.x, above.y);
  sim.step(1);
  sim.equal('walls stop the hail', lost(hidden), 0);
  const drops: any[] = sim.night.skillFx.areas[0].drops;
  const keeper = sim.keeper();
  const walls = { map: sim.map, unlockedZone: 1 as const, unlockedZones: zones };
  sim.check(
    'no bullet lands behind a wall',
    drops.length > 0 && drops.length < 112 && drops.every((d) => isReachable('lead_tempest', keeper, d, walls)),
    drops.length,
  );
};

export default scenario;

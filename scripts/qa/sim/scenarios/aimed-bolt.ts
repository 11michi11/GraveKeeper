/** Consecrated Bolt: damage, width, range, no push, passes walls. */
import { TILE_SIZE } from '../../../../src/data';
import { isPointBlockedForProjectile } from '../../../../src/game/core/collision';
import { KEEPER_MUZZLE_HEIGHT_PX } from '../../../../src/game/core/combat';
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
  const cast = (level: number, angleRad = 0) => {
    const { x, y } = sim.keeper();
    sim.scene.aimedCast = {
      skillId: 'consecrated_bolt',
      level,
      originX: x,
      originY: y,
      x: x + Math.cos(angleRad) * 300,
      y: y - KEEPER_MUZZLE_HEIGHT_PX + Math.sin(angleRad) * 300,
      angleRad,
    };
    sim.frame();
  };
  const lost = (z: any) => z.stats.maxHp - z.hp;
  const put = (dx: number, dy = 0) =>
    sim.spawn('shambler', dx, dy, { still: true, harmless: true, hp: 1000 });
  const fresh = () => {
    sim.beginNight();
    sim.placeKeeper(-280);
  };

  fresh();
  const near = put(-180);
  const second = put(-40);
  const grazed = put(100, 40);
  const aside = put(200, 130);
  const inRange = put(-280 + 810);
  const tooFar = put(-280 + 940);
  const x = near.x;
  cast(1);
  sim.equal(
    'damage near / second / grazed / aside / inside range / beyond',
    [near, second, grazed, aside, inRange, tooFar].map(lost),
    [80, 80, 80, 0, 80, 0],
  );
  await sim.snapshot('beam');
  sim.step(0.5);
  sim.equal('no push', near.x - x, 0);

  fresh();
  const upgraded = put(-100);
  cast(3);
  sim.equal('Lv 3 damage', lost(upgraded), 120);

  const { above, below } = acrossWall(sim);
  fresh();
  sim.placeKeeper(below.x - sim.centre.x, below.y - sim.centre.y);
  const hidden = put(0);
  hidden.x = above.x;
  hidden.y = above.y;
  cast(1, -Math.PI / 2);
  sim.equal('passes through walls', lost(hidden), 80);
};

export default scenario;

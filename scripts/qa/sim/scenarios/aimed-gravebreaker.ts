/** Gravebreaker Shot: damage, line width, push that nothing resists, walls. */
import { SKILLS } from '../../../../src/data';
import { getLineLength } from '../../../../src/game/core/aimedSkills';
import { isPointBlockedForProjectile } from '../../../../src/game/core/collision';
import { KEEPER_MUZZLE_HEIGHT_PX } from '../../../../src/game/core/combat';
import { TILE_SIZE } from '../../../../src/data';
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
      skillId: 'gravebreaker_shot',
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
  const put = (archetype: 'shambler' | 'dread_brute', dx: number, dy = 0) =>
    sim.spawn(archetype, dx, dy, { still: true, harmless: true, hp: 1000 });
  const fresh = () => {
    sim.beginNight();
    sim.placeKeeper(-280);
  };

  fresh();
  const near = put('shambler', -180);
  const brute = put('dread_brute', -60);
  const aside = put('shambler', 40, 110);
  const behind = put('shambler', -360);
  const starts = [near.x, brute.x];
  cast(1);
  sim.equal('damage near / brute / aside / behind', [near, brute, aside, behind].map(lost), [95, 95, 0, 0]);
  sim.step(0.15);
  await sim.snapshot('shot');
  sim.step(0.45);
  const pushed = [near.x - starts[0]!, brute.x - starts[1]!];
  sim.check('pushed along the line', pushed[0]! > 60, pushed);
  sim.near('a brute is pushed as far as a shambler', pushed[1]!, pushed[0]!, 4);

  fresh();
  const upgraded = put('shambler', -100);
  cast(3);
  sim.equal('Lv 3 damage', lost(upgraded), 143);

  // Range: a place with nothing in the way for the whole length.
  const walls = { map: sim.map, unlockedZone: 1 as const, unlockedZones: new Set([1 as const]) };
  let open: { x: number; y: number; angle: number } | null = null;
  for (const tile of sim.map.tiles) {
    if (open || tile.type !== 'ALLEY' || tile.zoneId !== 1) continue;
    const origin = { x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE };
    for (const angle of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
      if (getLineLength('gravebreaker_shot', origin, angle, walls) === SKILLS.gravebreaker_shot.rangePx) {
        open = { ...origin, angle };
        break;
      }
    }
  }
  sim.check('an open line of 896 px exists', open !== null);
  if (open) {
    fresh();
    sim.placeKeeper(open.x - sim.centre.x, open.y - sim.centre.y);
    const at = (distance: number) => {
      const z = put('shambler', 0);
      z.x = open!.x + Math.cos(open!.angle) * distance;
      z.y = open!.y - (Math.abs(open!.angle) === Math.PI / 2 ? KEEPER_MUZZLE_HEIGHT_PX : 0) + Math.sin(open!.angle) * distance;
      return z;
    };
    const inRange = at(870);
    const tooFar = at(1010);
    cast(1, open.angle);
    sim.equal('range: just inside / well beyond', [lost(inRange), lost(tooFar)], [95, 0]);
  }

  // Walls stop it.
  const { above, below } = acrossWall(sim);
  fresh();
  sim.placeKeeper(below.x - sim.centre.x, below.y - sim.centre.y);
  const hidden = put('shambler', 0);
  hidden.x = above.x;
  hidden.y = above.y;
  cast(1, -Math.PI / 2);
  sim.equal('nothing behind a wall is hit', lost(hidden), 0);
};

export default scenario;

/** Solid bodies: no overlap, contact damage only on touch, blocking, rolling, a queue in an alley. */
import type { ZombieArchetypeId } from '../../../../src/data';
import { KEEPER_BODY_RADIUS_PX } from '../../../../src/game/core/bodyCollision';
import type { Scenario, Sim } from '../harness';

/** Deepest overlap in pixels between any two bodies, the Keeper included. */
function overlap(sim: Sim): number {
  const bodies = [
    { x: sim.scene.playerX, y: sim.scene.playerY, radius: KEEPER_BODY_RADIUS_PX },
    ...sim.zombies,
  ];
  let worst = 0;
  bodies.forEach((a, i) => {
    for (const b of bodies.slice(i + 1)) {
      worst = Math.max(worst, a.radius + b.radius - Math.hypot(a.x - b.x, a.y - b.y));
    }
  });
  return Math.round(worst * 100) / 100;
}

const scenario: Scenario = async (sim) => {
  const kinds: ZombieArchetypeId[] = ['shambler', 'ghoul', 'shambler', 'dread_brute', 'shambler', 'blight_spitter'];
  const calm = () => (sim.scene.keeperHp = 100);

  // A crowd closing in from both sides.
  sim.beginNight();
  sim.placeKeeper(0);
  for (let i = 0; i < 16; i++) {
    sim.spawn(kinds[i % kinds.length]!, (i % 2 ? 1 : -1) * (120 + i * 9), ((i % 5) * 6) - 12);
  }
  sim.step(1, calm);
  let worst = 0;
  sim.step(4, () => {
    calm();
    worst = Math.max(worst, overlap(sim));
  });
  sim.check('crowd never overlaps by more than 1 px', worst <= 1, worst);
  await sim.snapshot('crowd');

  // Contact damage needs contact.
  sim.beginNight();
  sim.placeKeeper(0);
  const zombie = sim.spawn('shambler', KEEPER_BODY_RADIUS_PX + 16 + 8, 0, { still: true });
  zombie.attackCooldownSec = 0;
  sim.step(0.5);
  sim.equal('8 px apart: no damage', sim.hud().hp, 100);
  zombie.x = sim.scene.playerX + KEEPER_BODY_RADIUS_PX + zombie.radius + 1;
  sim.frame();
  sim.equal('touching: damage', sim.hud().hp, 100 - zombie.stats.damage);

  // The Keeper is blocked.
  sim.beginNight();
  sim.placeKeeper(-150);
  const wall = sim.spawn('dread_brute', 0, 0, { still: true, harmless: true });
  sim.input({ move: { x: 1, y: 0 } });
  sim.step(1.5);
  sim.near('walking into a zombie stops at contact', wall.x - sim.scene.playerX, KEEPER_BODY_RADIUS_PX + wall.radius, 1);
  sim.check('and does not overlap it', overlap(sim) <= 0.5, overlap(sim));

  // Evade Roll passes through.
  sim.give({ skillLevels: { evade_roll: 1 }, skillLoadout: ['evade_roll', null, null, null] });
  sim.beginNight();
  sim.placeKeeper(-100);
  sim.scene.facing = 'right';
  const obstacle = sim.spawn('shambler', -40, 0, { still: true, harmless: true });
  sim.go({ type: 'USE_SKILL', slotIndex: 0 });
  sim.step(0.6);
  sim.check('roll goes through a zombie', sim.scene.playerX > obstacle.x + 30, sim.scene.playerX - obstacle.x);
  sim.check('no overlap after the roll', overlap(sim) <= 0.5, overlap(sim));

  // A queue pressing from one side of an alley.
  sim.beginNight();
  sim.placeKeeper(100);
  for (let i = 0; i < 6; i++) {
    sim.spawn(i === 2 ? 'dread_brute' : 'shambler', -40 - i * 42, 0, { harmless: true });
  }
  const before = { x: sim.scene.playerX, y: sim.scene.playerY };
  worst = 0;
  sim.step(5, () => {
    worst = Math.max(worst, overlap(sim));
  });
  sim.check('queue never overlaps by more than 1 px', worst <= 1, worst);
  const moved = Math.hypot(sim.scene.playerX - before.x, sim.scene.playerY - before.y);
  sim.check('queue does not shove the Keeper away', moved <= 2, moved);
  sim.check('queue reaches the Keeper', sim.zombies.some((z) => Math.hypot(z.x - before.x, z.y - before.y) <= z.radius + KEEPER_BODY_RADIUS_PX + 2));
};

export default scenario;

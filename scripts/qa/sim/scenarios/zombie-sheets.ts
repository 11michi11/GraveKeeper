/** Which walking sheet each zombie type is drawn with, and that it walks in all 4 directions. */
import { TILE_SIZE } from '../../../../src/data';
import { KEEPER_BODY_RADIUS_PX } from '../../../../src/game/core/bodyCollision';
import { isBoxWalkable } from '../../../../src/game/core/collision';
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const texture = (zombie: any) => zombie.sprite.texture.key;
  const animation = (zombie: any) => zombie.sprite.anims.currentAnim?.key;

  sim.beginNight();
  sim.placeKeeper(0);
  const calm = () => (sim.scene.keeperHp = 100);
  const ghouls = {
    right: sim.spawn('ghoul', -170, 0, { harmless: true }),
    left: sim.spawn('ghoul', 170, 0, { harmless: true }),
    down: sim.spawn('ghoul', 0, -110, { harmless: true }),
    up: sim.spawn('ghoul', 0, 110, { harmless: true }),
  };
  const others = [
    sim.spawn('shambler', -230, 0, { harmless: true }),
    sim.spawn('shambler', 230, 0, { harmless: true }),
  ];
  sim.step(0.35, calm);
  for (const [facing, ghoul] of Object.entries(ghouls)) {
    sim.equal(`the Ghoul has its own sheet (${facing})`, texture(ghoul), 'zombie_ghoul_sheet');
    sim.equal(`and walks ${facing}`, animation(ghoul), `zombie_ghoul_walk_${facing}`);
  }
  sim.equal('its colours are not tinted', ghouls.left.sprite.tintTopLeft, 0xffffff);
  sim.equal('the Shambler keeps its sheet', texture(others[0]), 'zombie_shambler_sheet');
  await sim.snapshot('ghouls');

  // The two large ones.
  for (const [type, scale] of [['blight_spitter', 0.6], ['dread_brute', 0.8]] as const) {
    sim.beginNight();
    sim.placeKeeper(0);
    const big = {
      right: sim.spawn(type, -190, 0, { harmless: true }),
      left: sim.spawn(type, 190, 0, { harmless: true }),
      down: sim.spawn(type, 0, -110, { harmless: true }),
      up: sim.spawn(type, 0, 110, { harmless: true }),
    };
    // Spitters would stop to spit; without range they walk on.
    for (const zombie of Object.values(big)) zombie.stats = { ...zombie.stats, attackRangePx: null };
    sim.spawn('shambler', -270, 0, { harmless: true });
    sim.spawn('ghoul', 270, 0, { harmless: true });
    sim.step(0.35, calm);
    for (const [facing, zombie] of Object.entries(big)) {
      sim.equal(`${type} has its own sheet (${facing})`, texture(zombie), `zombie_${type}_sheet`);
      sim.equal(`and walks ${facing}`, animation(zombie), `zombie_${type}_walk_${facing}`);
    }
    sim.equal('drawn at its size, not tinted', [big.left.sprite.scaleX, big.left.sprite.tintTopLeft], [scale, 0xffffff]);
    await sim.snapshot(type);
  }

  // Pressed against the wall above it, a Brute can still be shot at chest height.
  sim.beginNight();
  sim.placeKeeper(-150, -6);
  const cornered = sim.spawn('dread_brute', 0, -6, { still: true, harmless: true });
  const fullHp = cornered.hp;
  sim.aim(0);
  sim.frame();
  sim.input({});
  sim.step(0.6);
  sim.check('a level shot hits a Brute right below a wall', cornered.hp < fullHp, cornered.hp);

  // The widest body gets through openings of one square, in both directions.
  const { map } = sim;
  const free = (x: number, y: number) => {
    const point = { x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE };
    return isBoxWalkable(map, point.x, point.y, 1, 1, 1);
  };
  const openings = map.tiles.filter(({ x, y, zoneId }: any) => zoneId === 1 && free(x, y)).flatMap(({ x, y }: any) =>
    [[1, 0], [0, 1]].filter(([dx, dy]) =>
      !free(x + dy!, y + dx!) && !free(x - dy!, y - dx!) &&
      [1, 2].every((n) => free(x + dx! * n, y + dy! * n) && free(x - dx! * n, y - dy! * n)),
    ).map(([dx, dy]) => ({ x, y, dx: dx!, dy: dy! })),
  );
  sim.check('there are narrow openings to test', openings.length > 3, openings.length);
  const stuck: string[] = [];
  for (const { x, y, dx, dy } of openings.filter((_: unknown, i: number) => i % Math.ceil(openings.length / 8) === 0)) {
    sim.beginNight();
    sim.placeKeeper((x + 0.5 + dx * 2) * TILE_SIZE - sim.centre.x, (y + 0.5 + dy * 2) * TILE_SIZE - sim.centre.y);
    const brute = sim.spawn('dread_brute', 0, 0, { harmless: true });
    // Starts off the middle, so it has to steer in.
    brute.x = (x + 0.5 - dx * 2 + dy * 0.09) * TILE_SIZE;
    brute.y = (y + 0.5 - dy * 2 + dx * 0.09) * TILE_SIZE;
    sim.step(4.5, calm);
    const left = Math.hypot(brute.x - sim.scene.playerX, brute.y - sim.scene.playerY);
    if (left > brute.radius + KEEPER_BODY_RADIUS_PX + 4) stuck.push(`${x},${y}: ${Math.round(left)} px away`);
  }
  sim.equal('a Brute walks through every one of them', stuck, []);
};

export default scenario;

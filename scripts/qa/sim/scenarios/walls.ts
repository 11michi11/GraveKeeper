/** The walls of the Courtyard and all Zones: how they are drawn, and that bodies fit the drawn wall without leaks. */
import { TILE_SIZE } from '../../../../src/data';
import { resolveWallFrame } from '../../../../src/game/core/wallAutoTile';
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const { scene } = sim;
  /** Puts the Keeper at a spot counted in squares from the top left of the map. */
  const stand = (x: number, y: number) => {
    sim.placeKeeper(x * TILE_SIZE - sim.centre.x, y * TILE_SIZE - sim.centre.y);
    // Steps without drawing do not update the view of the camera, which the mist follows.
    const camera = scene.cameras.main;
    camera.centerOn(scene.playerX, scene.playerY);
    camera.preRender();
  };
  const walk = (x: number, y: number, seconds: number) => {
    sim.input({ move: { x, y } });
    sim.step(seconds);
    sim.input({});
  };
  const images = scene.children.list.filter((child: any) => child.type === 'Image');
  const drawnAt = (key: string, x: number, y: number) =>
    images.find((i: any) => i.texture.key === key && i.x === x * TILE_SIZE && i.y === y * TILE_SIZE - 16);

  // Drawing: one tall picture per square, sorted by row like characters.
  const wall = drawnAt('wall_stone_wall', 42, 39);
  sim.equal('a wall square is 64x80', [wall?.displayWidth, wall?.displayHeight], [64, 80]);
  sim.equal('it hides who stands behind and not who stands in front', wall?.depth, 40 * TILE_SIZE - 6);
  const pillars = images.filter((i: any) => i.texture.key === 'gate_pillars');
  sim.equal('pillars use the same height', [...new Set(pillars.map((p: any) => p.displayHeight))], [80]);

  // Pictures of every place where the new walls meet something.
  const views: [string, number, number][] = [
    ['corner-north-west', 39.5, 41], ['corner-south-west', 39.5, 54.5], ['corner-north-east', 56.5, 41],
    ['corner-south-east', 56.5, 54.5], ['archway', 48, 41], ['gate-south', 48, 54.8],
    ['gate-west', 39.5, 48.5], ['gate-east', 56.5, 48.5], ['behind-wall', 44, 38.95],
    ['behind-zone-wall', 40.5, 35.99],
  ];
  for (const [label, x, y] of views) {
    stand(x, y);
    sim.step(0.1);
    await sim.snapshot(label);
  }

  // The zone walls: every square is one tall picture, with a view of each kind of junction.
  sim.give({ unlockedZone: 5 });
  sim.step(3); // the mist fades
  const families = ['hedge', 'garden_wall', 'crypt_wall', 'ossuary_wall', 'catacomb_wall'] as const;
  for (const variant of families) {
    const squares = sim.map.tiles.filter(
      (t: any) => t.type === 'WALL' && !t.smallStructure && t.wallVariant === variant,
    );
    const keys = [`wall_${variant}`, `wall_${variant}_plain`];
    const drawn = images.filter((i: any) => keys.includes(i.texture.key));
    sim.equal(`every ${variant} square is drawn once`, drawn.length, squares.length);
    const seen = new Set<number>();
    for (const { x, y } of squares) {
      const frame = resolveWallFrame(sim.map, variant, x, y);
      if (![6, 7, 11, 12, 13, 14, 15].includes(frame) || seen.has(frame)) continue;
      seen.add(frame);
      stand(x + 0.5, y + 1.8);
      sim.step(0.1);
      await sim.snapshot(`${variant}-${frame}`);
    }
  }
  for (const frame of [1, 2, 3, 4]) {
    const pillar = pillars.find((p: any) => p.frame.name === frame);
    sim.check(`gate pillar ${frame} is on the map`, pillar !== undefined);
    if (!pillar) continue;
    stand(pillar.x / TILE_SIZE + 1, pillar.y / TILE_SIZE + 2.5);
    sim.step(0.1);
    await sim.snapshot(`gate-pillar-${frame}`);
  }
  stand(48, 36);
  sim.step(0.1);

  // The Keeper walks right up to the drawn wall on every side.
  stand(39.5, 44.5);
  walk(-1, 0, 1);
  sim.near('stops at the drawn side of a vertical wall', scene.playerX, 37 * TILE_SIZE + 41 + 18, 0.1);
  sim.equal('and is still in the Courtyard', scene.keeperView.lastAreaName, 'Chapel Courtyard');
  await sim.snapshot('touching-vertical');
  stand(42.5, 41);
  walk(0, -1, 1);
  sim.near('stops below a horizontal wall', scene.playerY, 39 * TILE_SIZE + 62 + 16, 0.1);
  await sim.snapshot('touching-from-below');
  stand(42.5, 38);
  walk(0, 1, 1);
  sim.near('stops behind a horizontal wall', scene.playerY, 39 * TILE_SIZE + 16 - 16, 0.1);

  // Night: a thin wall between two bodies. The zombie walks around it and cannot hurt the Keeper.
  const verticals = sim.map.tiles.filter(({ x, y }: any) => {
    const type = (dx: number, dy: number) => sim.map.tiles[(y + dy) * sim.map.width + x + dx];
    const isWall = (t: any) => t?.type === 'WALL' && !t.smallStructure;
    return (
      type(0, 0)?.zoneId === 1 && isWall(type(0, 0)) && isWall(type(0, -1)) && isWall(type(0, 1)) &&
      [-1, 1].every((dx) => type(dx, 0)?.type === 'ALLEY')
    );
  });
  sim.check('there are thin walls in Zone 1', verticals.length > 5, verticals.length);
  const failures: string[] = [];
  const step = Math.ceil(verticals.length / 6);
  for (const { x, y } of verticals.filter((_: unknown, i: number) => i % step === 0)) {
    for (const side of [-1, 1]) {
      sim.beginNight();
      const middle = x * TILE_SIZE + 32;
      stand((middle + side * 27.1) / TILE_SIZE, y + 0.5);
      const zombie = sim.spawn('ghoul', 0, 0);
      zombie.x = middle - side * 25.1;
      zombie.y = (y + 0.5) * TILE_SIZE;
      let hurtThroughWall = false;
      scene.keeperHp = 100;
      let left = 0;
      sim.step(12, () => {
        left = Math.hypot(zombie.x - scene.playerX, zombie.y - scene.playerY);
        if (scene.keeperHp < 100 && left > 40) hurtThroughWall = true;
        scene.keeperHp = 100;
      });
      if (hurtThroughWall || left > 40) failures.push(`${x},${y} side ${side}: ${Math.round(left)} px away`);
    }
  }
  sim.equal('a zombie behind a thin wall walks around it', failures, []);
};

export default scenario;

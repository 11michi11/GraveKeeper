/** Which picture each grave gets: standard 1x2 and large 2x2 graves have their own for every tier. */
import { TILE_SIZE, type PlotTier } from '../../../../src/data';
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const { scene, map } = sim;
  const renderer = scene.mapRenderer;
  const spriteOf = (plot: any) => renderer.plotSprites.get(plot.plotId).sprite;
  const picture = (plot: any) => spriteOf(plot).texture.key;
  const tiers: PlotTier[] = [1, 2, 3, 4, 5];
  const standard = map.plots.filter((p: any) => p.width === 1);
  const large = map.plots.filter((p: any) => p.width === 2);

  const look = (plot: any, tier: PlotTier, consecrated = false) => {
    renderer.updatePlotVisual(plot.plotId, tier, consecrated);
    return picture(plot);
  };
  for (const [size, plots] of [['1x2', standard], ['2x2', large]] as const) {
    const plot = plots[0];
    sim.check(`all ${size} plots start empty`, plots.every((p: any) => picture(p) === `tile_grave_${size}_empty`));
    const { displayWidth, displayHeight, x, y } = spriteOf(plot);
    sim.equal(
      `a ${size} grave fills its squares`,
      [displayWidth, displayHeight, x - displayWidth / 2, y - displayHeight / 2],
      [plot.width * TILE_SIZE, 2 * TILE_SIZE, plot.x * TILE_SIZE, plot.y * TILE_SIZE],
    );
    sim.equal(
      `every tier has its own ${size} grave`,
      tiers.map((tier) => look(plot, tier)),
      tiers.map((tier) => `tile_grave_${size}_t${tier}`),
    );
    sim.equal(`also a consecrated ${size} grave`, look(plot, 2, true), `tile_grave_${size}_consecrated`);
  }

  // Pictures beside the walls of the first and the last Zone; the pale tier 5 stands in the darkest one.
  sim.give({ unlockedZone: 5 });
  sim.step(3); // the mist fades
  for (const [zoneId, order] of [[1, tiers], [5, [5, 4, 5, 2, 1]]] as [number, PlotTier[]][]) {
    const plots = map.plots.filter((p: any) => p.zoneId === zoneId);
    const middle = plots.find((p: any) => p.width === 1);
    const near = [...plots].sort(
      (a: any, b: any) => Math.hypot(a.x - middle.x, a.y - middle.y) - Math.hypot(b.x - middle.x, b.y - middle.y),
    );
    near.forEach((plot: any, i: number) => look(plot, order[i % 5]!));
    sim.placeKeeper(
      (middle.x + 2) * TILE_SIZE - sim.centre.x,
      (middle.y + 1) * TILE_SIZE - sim.centre.y,
    );
    scene.cameras.main.centerOn(scene.playerX, scene.playerY);
    scene.cameras.main.preRender();
    sim.step(0.1);
    await sim.snapshot(`zone-${zoneId}`);
  }

  const spot = sim.keeper();
  sim.beginNight();
  sim.placeKeeper(spot.x - sim.centre.x, spot.y - sim.centre.y);
  sim.step(0.5);
  await sim.snapshot('zone-5-night');

  renderer.resetAllPlots();
  sim.equal('a new run empties them', [picture(standard[0]), picture(large[0])], ['tile_grave_1x2_empty', 'tile_grave_2x2_empty']);
};

export default scenario;

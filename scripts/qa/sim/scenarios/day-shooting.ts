/** By day: click selects, hold fires, Build Mode only places, touch tap selects, drag fires. */
import { TILE_SIZE } from '../../../../src/data';
import type { Scenario, Sim } from '../harness';

/** Page position of a world point. */
function onScreen(sim: Sim, x: number, y: number) {
  const camera = sim.scene.cameras.main;
  const rect = sim.game.canvas.getBoundingClientRect();
  const scale = rect.width / sim.scene.scale.width;
  return {
    clientX: rect.left + (x - camera.worldView.x) * camera.zoom * scale,
    clientY: rect.top + (y - camera.worldView.y) * camera.zoom * scale,
  };
}

const scenario: Scenario = async (sim) => {
  sim.useRealInput();
  const canvas: HTMLCanvasElement = sim.game.canvas;
  const bullets = new Set<unknown>();
  const watch = () => sim.bullets.forEach((b: unknown) => bullets.add(b));
  const reset = () => {
    sim.bridge.setDialog(null);
    sim.step(0.5);
    bullets.clear();
  };

  // Stand on an alley square next to a free plot.
  const { map } = sim;
  const isAlley = (x: number, y: number) => map.tiles[y * map.width + x]?.type === 'ALLEY';
  const plot = map.plots.find((p: any) => p.zoneId === 1 && isAlley(p.x, p.y + p.height));
  sim.scene.playerX = (plot.x + 0.5) * TILE_SIZE;
  sim.scene.playerY = (plot.y + plot.height + 0.5) * TILE_SIZE;
  sim.scene.syncKeeperTransform();
  const camera = sim.scene.cameras.main;
  camera.centerOn(sim.scene.playerX, sim.scene.playerY);
  camera.preRender();
  const onPlot = onScreen(sim, (plot.x + 0.5) * TILE_SIZE, (plot.y + 0.5) * TILE_SIZE);

  const mouse = (type: string, at: { clientX: number; clientY: number }) =>
    canvas.dispatchEvent(
      new MouseEvent(type, {
        ...at,
        screenX: at.clientX,
        screenY: at.clientY,
        button: 0,
        buttons: type === 'mouseup' ? 0 : 1,
        bubbles: true,
      }),
    );
  /** Holding is measured in real time, so this waits for it. */
  const press = async (at: { clientX: number; clientY: number }, holdMs: number) => {
    mouse('mousemove', at);
    mouse('mousedown', at);
    if (holdMs > 0) {
      sim.frame();
      await sim.sleep(holdMs);
      sim.step(0.2, watch);
    }
    mouse('mouseup', at);
    sim.step(0.2, watch);
  };

  reset();
  await press(onPlot, 0);
  sim.equal('click opens the funeral', sim.dialog()?.kind, 'funeral');
  sim.equal('click does not shoot', bullets.size, 0);

  reset();
  await press(onPlot, 300);
  sim.check('holding shoots', bullets.size > 0, bullets.size);
  sim.equal('releasing after shooting selects nothing', sim.dialog(), null);

  reset();
  const spikes = sim.run().defenseInventory;
  sim.give({ defenseInventory: { ...spikes, iron_spikes: [1, 0, 0, 0, 0] } });
  sim.go({ type: 'SELECT_BUILD_DEFENSE', defenseType: 'iron_spikes' });
  await press(onScreen(sim, sim.scene.playerX + TILE_SIZE, sim.scene.playerY), 300);
  sim.equal('Build Mode does not shoot', bullets.size, 0);
  sim.equal('Build Mode places on release', sim.run().placedDefenses.size, 1);

  let id = 0;
  const touch = (type: string, identifier: number, at: { clientX: number; clientY: number }) => {
    const point = new Touch({ identifier, target: canvas, ...at, pageX: at.clientX, pageY: at.clientY });
    canvas.dispatchEvent(
      new TouchEvent(type, {
        changedTouches: [point],
        touches: type === 'touchend' ? [] : [point],
        bubbles: true,
        cancelable: true,
      }),
    );
  };

  reset();
  touch('touchstart', ++id, onPlot);
  sim.frame();
  touch('touchend', id, onPlot);
  sim.step(0.2, watch);
  sim.equal('tap opens the funeral', sim.dialog()?.kind, 'funeral');
  sim.equal('tap does not shoot', bullets.size, 0);

  reset();
  const start = { clientX: innerWidth * 0.75, clientY: innerHeight * 0.6 };
  const end = { clientX: start.clientX + 80, clientY: start.clientY };
  touch('touchstart', ++id, start);
  touch('touchmove', id, end);
  sim.step(0.5, watch);
  sim.check('dragging the right thumb shoots', bullets.size > 0, bullets.size);
  await sim.snapshot('drag-fire');
  touch('touchend', id, end);
  sim.step(0.2);
  sim.equal('the drag selects nothing', sim.dialog(), null);
};

export default scenario;

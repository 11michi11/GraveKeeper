/** Camera zoom: wheel rules, squares, aimed target, rune ring, sticks and the arrow at every level. */
import { SKILLS, TILE_SIZE, type SkillId } from '../../../../src/data';
import { STICK_MAX_RADIUS } from '../../../../src/input';
import { ZOOM_STORAGE_KEY } from '../../../../src/game/core/cameraZoom';
import { RUNE_RING } from '../../../../src/game/core/skillMarks';
import type { PagePoint, Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const canvas: HTMLCanvasElement = sim.game.canvas;
  const camera = sim.scene.cameras.main;
  // A real wheel event carries the position of the cursor, and Phaser takes it from there.
  let cursor: PagePoint = { clientX: 640, clientY: 360 };
  /** A real wheel event; false if the game blocked the default of the browser. */
  const wheel = (deltaY: number, options: WheelEventInit = {}, target: Element = canvas) => {
    const free = target.dispatchEvent(
      new WheelEvent('wheel', { deltaY, ...cursor, bubbles: true, cancelable: true, ...options }),
    );
    sim.frame();
    return free;
  };
  /** Wheels until the level is `level`, which must be a limit or 1 from a limit. */
  const setLevel = (level: 0.75 | 1 | 1.5) => {
    for (let i = 0; i < 10; i++) wheel(100);
    if (level === 1.5) for (let i = 0; i < 10; i++) wheel(-100);
    if (level === 1) {
      // Three notches up from 0.75, then the rest of the way.
      for (let i = 0; i < 3; i++) wheel(-100);
      wheel((-100 * Math.log(1 / camera.zoom)) / Math.log(1.1));
    }
    sim.near(`level ${level}`, camera.zoom, level, 0.001);
  };
  sim.useRealInput();
  sim.step(0.5);

  sim.equal('starts at 1', camera.zoom, 1);
  wheel(-100);
  sim.near('wheel up is closer', camera.zoom, 1.1, 0.001);
  wheel(100);
  sim.near('wheel down is farther', camera.zoom, 1, 0.001);
  setLevel(1.5);
  sim.equal('the level is saved', localStorage.getItem(ZOOM_STORAGE_KEY), '1.5');
  setLevel(0.75);
  sim.equal('the far level is saved', localStorage.getItem(ZOOM_STORAGE_KEY), '0.75');
  setLevel(1);

  sim.check('Ctrl + wheel is left to the browser', wheel(-100, { ctrlKey: true }));
  sim.equal('Ctrl + wheel does not zoom', camera.zoom, 1);
  const list = document.body.appendChild(document.createElement('div'));
  sim.check('a list over the canvas may scroll', wheel(-100, {}, list));
  sim.equal('a wheel over a list does not zoom', camera.zoom, 1);
  list.remove();
  sim.openStation(sim.map.stations[0]!.id);
  sim.frame();
  sim.check('a dialog is open', sim.dialog() !== null);
  wheel(-100);
  sim.equal('no zoom in a dialog', camera.zoom, 1);
  sim.bridge.setDialog(null);
  sim.go({ type: 'SET_PAUSED', paused: true });
  sim.frame();
  wheel(-100);
  sim.equal('no zoom while paused', camera.zoom, 1);
  sim.go({ type: 'SET_PAUSED', paused: false });
  sim.frame();
  sim.equal('the input mode is unchanged', sim.hud().inputMode, 'desktop');

  // The square under a click, at both limits.
  const picked: [number, number][] = [];
  const interact = sim.scene.handleSquareInteract.bind(sim.scene);
  sim.scene.handleSquareInteract = (x: number, y: number) =>
    picked.push([Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE)]);
  sim.placeKeeper(0);
  sim.step(0.5);
  for (const level of [0.75, 1.5] as const) {
    setLevel(level);
    sim.step(0.5);
    const tile = { x: sim.alley.x + 3, y: sim.alley.y };
    const at = sim.onScreen((tile.x + 0.95) * TILE_SIZE, (tile.y + 0.05) * TILE_SIZE);
    picked.length = 0;
    sim.mouse('mousemove', at);
    sim.mouse('mousedown', at);
    sim.mouse('mouseup', at);
    sim.frame();
    sim.equal(`a click selects the square at ${level}`, picked, [[tile.x, tile.y]]);
  }
  sim.scene.handleSquareInteract = interact;

  // Aimed circle on the desktop: under the cursor after a wheel step, ring edge on the radius.
  const loadout: SkillId[] = ['hallowed_chains', 'consecrated_bolt', 'gravebreaker_shot', 'lead_tempest'];
  sim.give({
    skillLevels: Object.fromEntries(loadout.map((id) => [id, 1])),
    skillLoadout: loadout,
    maxManaLevel: 5,
  });
  setLevel(1);
  sim.beginNight();
  sim.useRealInput();
  sim.placeKeeper(0);
  sim.spawn('shambler', 170, 0, { still: true, harmless: true });
  sim.spawn('dread_brute', -900, 0, { still: true, harmless: true });
  sim.step(4);
  const keeper = sim.keeper();
  cursor = sim.onScreen(keeper.x + 200, keeper.y + 60);
  sim.mouse('mousemove', cursor);
  sim.go({ type: 'USE_SKILL', slotIndex: 0 });
  sim.frame();
  const { targeting } = sim.scene;
  const underCursor = (label: string) => {
    const at = sim.onScreen(targeting.point.x, targeting.point.y);
    sim.near(`${label}: the target is under the cursor (x)`, at.clientX, cursor.clientX, 1.5);
    sim.near(`${label}: the target is under the cursor (y)`, at.clientY, cursor.clientY, 1.5);
  };
  underCursor('at the start');
  for (const level of [0.75, 1, 1.5] as const) {
    setLevel(level);
    underCursor(`at ${level}`);
    const { ring } = targeting;
    const radius = SKILLS.hallowed_chains.radiusPx;
    sim.near(`the ring edge is the radius at ${level}`, RUNE_RING.outerRadius * ring.scaleX, radius, 0.01);
    sim.equal(`the ring follows the target at ${level}`, [ring.x, ring.y], [targeting.point.x, targeting.point.y]);
    camera.preRender();
    const lit = sim.scene.lightingRenderer.darkImage;
    sim.near(`darkness covers the width at ${level}`, lit.displayWidth * camera.zoom, camera.width, 1);
    sim.near(`darkness covers the height at ${level}`, lit.displayHeight * camera.zoom, camera.height, 1);
    await sim.snapshot(`night-${level}`);
  }
  sim.go({ type: 'CANCEL_SKILL_TARGET' });
  sim.frame();

  // The sticks are drawn under the thumb, in screen pixels, at both limits.
  const colourAt = async (points: PagePoint[]) => {
    const image = await new Promise<HTMLImageElement>((resolve) => {
      sim.game.renderer.snapshot(resolve);
      sim.frame();
      sim.game.step(performance.now() + 1e6, 1000 / 60);
    });
    const copy = document.createElement('canvas');
    copy.width = image.width;
    copy.height = image.height;
    const context = copy.getContext('2d')!;
    context.drawImage(image, 0, 0);
    return points.map((p) => [...context.getImageData(p.clientX, p.clientY, 1, 1).data].slice(0, 3));
  };
  let finger = 0;
  for (const level of [0.75, 1.5] as const) {
    setLevel(level);
    sim.step(0.3);
    const thumb = { clientX: 250, clientY: 420 };
    const knob = { clientX: thumb.clientX + STICK_MAX_RADIUS, clientY: thumb.clientY };
    sim.touch('touchstart', ++finger, thumb);
    sim.touch('touchmove', finger, { clientX: thumb.clientX + 200, clientY: thumb.clientY });
    sim.frame();
    // A point of the knob that the rim and a neighbouring one that only the base covers.
    const inside = { clientX: knob.clientX + 15, clientY: knob.clientY };
    const [onKnob, outside] = await colourAt([inside, { clientX: knob.clientX + 28, clientY: knob.clientY }]);
    sim.check(
      `the knob is drawn ${STICK_MAX_RADIUS} px from the thumb at ${level}`,
      onKnob![0]! > 120 && onKnob![0]! > outside![0]! + 60,
      [onKnob, outside],
    );
    await sim.snapshot(`stick-${level}`);
    sim.touch('touchend', finger, knob);
    sim.frame();
  }

  // The arrow to the last zombie: the same place and size on the screen at every level.
  sim.night.spawnerState = { ...sim.night.spawnerState, isComplete: true, activeTelegraphs: [] };
  sim.night.horde.list.length = 0;
  sim.spawn('shambler', -1800, 0, { still: true, harmless: true });
  for (const level of [0.75, 1.5] as const) {
    setLevel(level);
    sim.step(0.5);
    const arrow = sim.night.overlays.indicatorGraphics;
    sim.near(`the arrow is in screen pixels at ${level}`, arrow.scaleX * camera.zoom, 1, 0.001);
    await sim.snapshot(`arrow-${level}`);
  }

  // A phone: automatic zoom, times the level.
  setLevel(1);
  const root = document.getElementById('game-root')!;
  root.style.cssText = 'width:832px;height:354px';
  sim.game.scale.getParentBounds();
  sim.game.scale.refresh();
  sim.frame();
  sim.near('a phone of 832x354', camera.zoom, 354 / 656, 0.001);
  wheel(-100);
  sim.near('the wheel multiplies it', camera.zoom, (354 / 656) * 1.1, 0.001);

  // A touch target stays on the screen when the view gets closer, and the mode stays touch.
  sim.beginNight();
  sim.useRealInput();
  sim.placeKeeper(0);
  sim.step(1);
  const tap = (at: PagePoint) => {
    sim.touch('touchstart', ++finger, at);
    sim.touch('touchend', finger, at);
    sim.frame();
  };
  tap({ clientX: 100, clientY: 100 });
  sim.go({ type: 'USE_SKILL', slotIndex: 0 });
  sim.frame();
  tap({ clientX: 790, clientY: 177 });
  for (let i = 0; i < 6; i++) wheel(-100);
  const { x, y } = targeting.point;
  sim.check('the touch target stays on the screen', camera.worldView.contains(x, y), [x, y, camera.worldView]);
  sim.equal('the wheel does not change the input mode', sim.hud().inputMode, 'touch');
};

export default scenario;

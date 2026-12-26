/** Aimed skills on touch: start point, tap, relative drag; then pictures of the previews. */
import { SKILLS, TILE_SIZE, type SkillId } from '../../../../src/data';
import { RUNE_RING } from '../../../../src/game/core/skillMarks';
import type { Scenario } from '../harness';

const LOADOUT: SkillId[] = ['hallowed_chains', 'consecrated_bolt', 'gravebreaker_shot', 'lead_tempest'];

const scenario: Scenario = async (sim) => {
  const casts: any[] = [];
  const combatUpdate = sim.night.update.bind(sim.night);
  sim.night.update = (ctx: any) => {
    if (ctx.aimedCast) casts.push(ctx.aimedCast);
    return combatUpdate(ctx);
  };
  sim.give({
    skillLevels: Object.fromEntries(LOADOUT.map((id) => [id, 1])),
    skillLoadout: LOADOUT,
    maxManaLevel: 5,
  });
  sim.useRealInput();
  const camera = sim.scene.cameras.main;
  const keeper = () => sim.keeper();
  const point = () => sim.scene.targeting.point as { x: number; y: number };
  const fresh = () => {
    sim.beginNight();
    sim.useRealInput();
    sim.placeKeeper(0);
    camera.centerOn(keeper().x, keeper().y);
    sim.frame();
    camera.preRender();
  };
  const slot = (slotIndex: 0 | 1 | 2 | 3) => {
    sim.go({ type: 'USE_SKILL', slotIndex });
    sim.frame();
    camera.preRender();
  };
  let id = 0;
  const page = (x: number, y: number) => ({ clientX: x, clientY: y });
  const tap = (at: { clientX: number; clientY: number }) => {
    sim.touch('touchstart', ++id, at);
    sim.touch('touchend', id, at);
    sim.frame();
  };

  // A first touch on the canvas tells the game this is a phone.
  fresh();
  tap(page(innerWidth * 0.3, innerHeight * 0.3));
  sim.scene.facing = 'right';
  slot(0);
  sim.equal('touch mode', sim.hud().inputMode, 'touch');
  sim.near('starts 240 px ahead of the Keeper', point().x - keeper().x, 240, 1);
  sim.near('at the height of the feet', point().y - keeper().y, 0, 1);

  tap(sim.onScreen(keeper().x - 160, keeper().y + 90));
  sim.near('a tap puts the target there (x)', point().x - keeper().x, -160, 2);
  sim.near('a tap puts the target there (y)', point().y - keeper().y, 90, 2);
  sim.equal('a tap does not cast', [casts.length, sim.hud().targetingSkillId], [0, 'hallowed_chains']);

  // A drag from the lower left corner moves the target by the same distance on the screen.
  const scale = sim.game.canvas.getBoundingClientRect().width / sim.scene.scale.width;
  const start = point();
  const from = page(innerWidth * 0.15, innerHeight * 0.8);
  sim.touch('touchstart', ++id, from);
  sim.touch('touchmove', id, page(from.clientX + 20 * scale, from.clientY));
  sim.frame();
  sim.equal('no jump when the drag starts', point(), start);
  sim.touch('touchmove', id, page(from.clientX + 120 * scale, from.clientY - 40 * scale));
  sim.frame();
  sim.near('relative drag (x)', point().x - start.x, 100 / camera.zoom, 2);
  sim.near('relative drag (y)', point().y - start.y, -40 / camera.zoom, 2);
  // A second finger counts for nothing while the first one is down.
  tap(page(innerWidth * 0.8, innerHeight * 0.2));
  sim.near('one finger at a time', point().x - start.x, 100 / camera.zoom, 2);
  sim.touch('touchmove', id, page(innerWidth * 6, from.clientY));
  sim.frame();
  sim.check('the target stays on the screen', point().x <= camera.worldView.right, point().x);
  sim.touch('touchend', id, page(innerWidth * 6, from.clientY));
  sim.frame();
  sim.equal('lifting after a drag does not move or cast', casts.length, 0);

  // The thumb held on a stick does not move the target; after Cast the sticks need a new press.
  sim.go({ type: 'CANCEL_SKILL_TARGET' });
  sim.frame();
  const stick = page(innerWidth * 0.8, innerHeight * 0.6);
  sim.touch('touchstart', ++id, stick);
  sim.touch('touchmove', id, page(stick.clientX + 60, stick.clientY));
  sim.frame();
  slot(0);
  const held = point();
  sim.touch('touchmove', id, page(stick.clientX - 60, stick.clientY + 80));
  sim.frame();
  sim.equal('a finger from before targeting is ignored', point(), held);
  sim.check('sticks are off', !sim.scene.inputManager.getStickVisuals().right.active);
  sim.go({ type: 'CONFIRM_SKILL_TARGET' });
  sim.bullets.length = 0;
  sim.step(0.5);
  sim.equal('the Cast button casts', [casts.length, casts[0]?.skillId], [1, 'hallowed_chains']);
  sim.equal('the old thumb does not shoot', sim.bullets.length, 0);
  sim.touch('touchend', id, stick);

  // Pictures.
  const picture = async (label: string, slotIndex: 0 | 1 | 2 | 3, dx: number, dy: number) => {
    fresh();
    sim.spawn('shambler', 170, 0, { still: true, harmless: true });
    sim.spawn('dread_brute', -300, 0, { still: true, harmless: true });
    sim.step(0.1);
    slot(slotIndex);
    tap(sim.onScreen(keeper().x + dx, keeper().y + dy));
    camera.centerOn(keeper().x, keeper().y);
    camera.preRender();
    sim.frame();
    const { ring, aim } = sim.scene.targeting;
    const skill = SKILLS[aim.skillId as keyof typeof SKILLS];
    if (skill.targeting === 'pause_line') {
      sim.check(`${label}: a line has no ring`, !ring.visible);
    } else {
      sim.equal(`${label}: the rune ring is shown`, [ring.visible, ring.texture.key, ring.x, ring.y], [true, 'fx_rune_ring', aim.x, aim.y]);
      sim.near(`${label}: its edge is the hit radius`, RUNE_RING.outerRadius * ring.scaleX, skill.radiusPx, 0.01);
    }
    await sim.snapshot(label);
    sim.go({ type: 'CANCEL_SKILL_TARGET' });
    sim.frame();
    sim.check(`${label}: no ring after Cancel`, !ring.visible);
  };
  // Night lighting settles first.
  fresh();
  sim.step(4);
  await picture('circle', 0, 220, 0);
  await picture('beam-spirit', 1, 260, -200);
  await picture('line-wall', 2, 60, -250);
  await picture('line-along-alley', 2, 380, 0);
  await picture('tempest', 3, 100, TILE_SIZE);
};

export default scenario;

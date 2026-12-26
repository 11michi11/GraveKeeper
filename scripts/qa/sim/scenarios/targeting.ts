/** Aimed skills on the desktop: the freeze, confirm and every way to cancel. */
import { SKILLS, type SkillId } from '../../../../src/data';
import { clampToRange, getAimAngle } from '../../../../src/game/core/aimedSkills';
import type { Scenario } from '../harness';

const LOADOUT: SkillId[] = ['hallowed_chains', 'consecrated_bolt', 'shovel_sweep', 'fan_volley'];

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
  });
  sim.useRealInput();
  const targeting = () => sim.hud().targetingSkillId;
  const cooldown = (id: SkillId) => sim.cooldowns()[id] ?? 0;
  const keeper = () => sim.keeper();
  const fresh = () => {
    sim.mouse('mouseup', sim.onScreen(keeper().x, keeper().y));
    sim.beginNight();
    sim.useRealInput();
    sim.scene.cameras.main.centerOn(keeper().x, keeper().y);
    sim.frame();
  };
  const at = (dx: number, dy = 0) => sim.onScreen(keeper().x + dx, keeper().y + dy);
  const move = (dx: number, dy = 0) => {
    sim.mouse('mousemove', at(dx, dy));
    sim.frame();
  };
  const slot = (slotIndex: 0 | 1 | 2 | 3) => {
    sim.go({ type: 'USE_SKILL', slotIndex });
    sim.frame();
  };
  const unpaid = (label: string) =>
    sim.equal(
      `${label}: no target, Mana, cooldown or cast`,
      [targeting(), keeper().mana, cooldown('hallowed_chains'), casts.length],
      [null, 60, 0, 0],
    );

  // The field stands still while targeting and in the pause menu.
  fresh();
  sim.placeKeeper(0);
  const zombie = sim.spawn('shambler', 220, 0, { harmless: true, hp: 1000 });
  slot(2); // Shovel Sweep: one cooldown is running
  sim.step(0.5);
  const snapshot = () => ({
    x: zombie.x,
    y: zombie.y,
    frame: zombie.sprite.anims.currentFrame.index,
    progress: zombie.sprite.anims.accumulator,
    text: sim.floatingTexts.at(-1).textObj.y,
    sweep: cooldown('shovel_sweep'),
    mana: keeper().mana,
  });
  sim.night.effects.text(zombie.x, zombie.y - 60, '42', '#ffffff', 16);
  sim.step(0.1);
  let before = snapshot();
  sim.step(0.1);
  sim.check(
    'control: the field moves when nothing freezes it',
    before.x !== zombie.x && before.progress !== zombie.sprite.anims.accumulator && before.sweep > cooldown('shovel_sweep'),
  );
  move(150);
  slot(0);
  sim.equal('a slot starts targeting', targeting(), 'hallowed_chains');
  sim.check('the slot is highlighted', sim.hud().skillSlots[0].isTargeting);
  before = snapshot();
  sim.step(1);
  sim.equal('targeting freezes the field', snapshot(), before);
  sim.equal('nothing is spent while targeting', [keeper().mana, cooldown('hallowed_chains')], [60, 0]);
  sim.go({ type: 'SET_PAUSED', paused: true });
  sim.equal('the menu cancels targeting', [targeting(), sim.dialog()?.kind], [null, 'pause']);
  sim.step(1);
  sim.equal('the pause menu freezes the field', snapshot(), before);
  sim.tapKey('1');
  sim.go({ type: 'SET_PAUSED', paused: false });
  sim.step(0.2);
  sim.check('the field moves again', zombie.x !== before.x && zombie.sprite.anims.accumulator !== before.progress);
  unpaid('menu, and a key pressed during the pause');

  // Every way to cancel.
  fresh();
  sim.tapKey('1');
  sim.equal('key 1 starts targeting', targeting(), 'hallowed_chains');
  sim.tapKey('1');
  unpaid('same key');
  slot(0);
  slot(0);
  unpaid('same slot');
  slot(0);
  sim.mouse('mousedown', at(100), 2);
  sim.mouse('mouseup', at(100), 2);
  sim.frame();
  unpaid('right-click');
  slot(0);
  sim.go({ type: 'CANCEL_SKILL_TARGET' });
  sim.frame();
  unpaid('cancel intent (Esc)');
  slot(0);
  sim.go({ type: 'OPEN_PLAYER_SCREEN' });
  sim.frame();
  sim.equal('the Keeper Screen opens', sim.dialog()?.kind, 'player');
  unpaid('Keeper Screen');
  sim.go({ type: 'CLOSE_DIALOG' });
  sim.frame();

  // Portrait keeps targeting.
  slot(0);
  sim.go({ type: 'SET_ORIENTATION_PAUSED', paused: true });
  sim.step(0.3);
  sim.equal('portrait keeps targeting', targeting(), 'hallowed_chains');
  sim.go({ type: 'SET_ORIENTATION_PAUSED', paused: false });
  sim.step(0.3);
  sim.equal('and it continues after turning back', targeting(), 'hallowed_chains');

  // Switching, and what does nothing meanwhile.
  sim.tapKey('2');
  sim.equal('another ready aimed skill takes over', targeting(), 'consecrated_bolt');
  sim.give({ potions: { hp: 1, mana: 1 } });
  sim.setKeeper({ hp: 50 });
  sim.tapKey('3');
  sim.tapKey('4');
  sim.tapKey('q');
  slot(2);
  sim.go({ type: 'USE_POTION', potionType: 'hp' });
  sim.frame();
  sim.equal(
    'instant skills and potions are ignored',
    [targeting(), cooldown('shovel_sweep'), cooldown('fan_volley'), keeper().hp, sim.run().potions.hp],
    ['consecrated_bolt', 0, 0, 50, 1],
  );
  sim.setKeeper({ mana: 27 });
  sim.tapKey('1');
  sim.equal('back to the first skill', targeting(), 'hallowed_chains');
  sim.tapKey('2');
  sim.equal('a skill without Mana does not take over', targeting(), 'hallowed_chains');
  sim.go({ type: 'CANCEL_SKILL_TARGET' });
  sim.step(0.2);
  sim.equal('nothing fires after resuming', [cooldown('shovel_sweep'), cooldown('fan_volley'), keeper().hp], [0, 0, 50]);

  // A skill slot clicked with the mouse never casts.
  fresh();
  const button = document.body.appendChild(document.createElement('button'));
  sim.go({ type: 'USE_SKILL', slotIndex: 0 });
  sim.mouse('mousedown', at(0, 100), 0, button);
  sim.mouse('mouseup', at(0, 100), 0, button);
  sim.step(0.2);
  sim.equal('the slot click does not cast', [targeting(), keeper().mana, casts.length], ['hallowed_chains', 60, 0]);

  // A button already held does not cast, and does not shoot after a cancel.
  sim.go({ type: 'CANCEL_SKILL_TARGET' });
  sim.frame();
  sim.mouse('mousedown', at(200));
  sim.step(0.2);
  sim.tapKey('1');
  sim.step(0.2);
  sim.equal('a held button does not cast', [targeting(), casts.length], ['hallowed_chains', 0]);
  sim.go({ type: 'CANCEL_SKILL_TARGET' });
  sim.step(0.5);
  sim.bullets.length = 0;
  sim.step(1);
  sim.equal('a held button does not shoot after a cancel', sim.bullets.length, 0);

  // Confirm: exact cost, the cast handed over, and the casting click stays silent.
  fresh();
  sim.placeKeeper(0);
  sim.scene.cameras.main.centerOn(keeper().x, keeper().y);
  sim.tapKey('1');
  move(200, 60);
  const aimed = { x: keeper().x + 200, y: keeper().y + 60 };
  sim.bullets.length = 0;
  sim.mouse('mousedown', at(200, 60));
  sim.equal('confirm ends targeting at once', targeting(), null);
  sim.equal('confirm spends the Mana', keeper().mana, 60 - SKILLS.hallowed_chains.manaCost);
  sim.near('confirm starts the cooldown', cooldown('hallowed_chains'), SKILLS.hallowed_chains.cooldownSec, 0.001);
  sim.frame();
  sim.equal('one cast is handed over', [casts.length, casts[0]?.skillId, casts[0]?.level], [1, 'hallowed_chains', 1]);
  sim.near('cast x', casts[0].x, aimed.x, 3);
  sim.near('cast y', casts[0].y, aimed.y, 3);
  sim.equal('cast origin', [casts[0].originX, casts[0].originY], [keeper().x, keeper().y]);
  sim.step(1);
  sim.equal('the casting click never fires, though held', sim.bullets.length, 0);
  sim.mouse('mouseup', at(200, 60));
  sim.mouse('mousedown', at(200, 60));
  let fired = 0;
  // Counted while flying: the wall below the alley stops the bullet soon.
  sim.step(0.3, () => (fired = Math.max(fired, sim.bullets.length)));
  sim.check('a new press fires again', fired > 0, fired);
  sim.mouse('mouseup', at(200, 60));

  // Range: a target too far stays at the maximum.
  fresh();
  sim.tapKey('1');
  move(900, 0);
  sim.mouse('mousedown', at(900, 0));
  sim.mouse('mouseup', at(900, 0));
  sim.frame();
  const origin = { x: keeper().x, y: keeper().y };
  const far = clampToRange('hallowed_chains', origin, { x: origin.x + 900, y: origin.y });
  sim.near('circle clamped to range', casts.at(-1).x, far.x, 1);
  sim.near('circle clamped to range (y)', casts.at(-1).y, far.y, 1);

  // Line: the angle goes from the chest through the cursor.
  fresh();
  sim.tapKey('2');
  move(150, -250);
  sim.mouse('mousedown', at(150, -250));
  sim.mouse('mouseup', at(150, -250));
  sim.frame();
  const cast = casts.at(-1);
  const cursor = { x: keeper().x + 150, y: keeper().y - 250 };
  sim.near('line angle', cast.angleRad, getAimAngle(keeper(), cursor, 0), 0.02);

  // Ending the night or the run drops the targeting.
  fresh();
  slot(0);
  sim.scene.completeDawn(false);
  sim.frame();
  sim.equal('Dawn drops targeting', [targeting(), sim.phase], [null, 'day']);
  fresh();
  slot(0);
  sim.go({ type: 'RETURN_TO_TITLE' });
  sim.frame();
  sim.equal('Return to Title drops targeting', targeting(), null);
  sim.go({ type: 'START_NEW_RUN' });
  sim.frame();
  sim.give({ skillLevels: { hallowed_chains: 1 }, skillLoadout: ['hallowed_chains', null, null, null] });
  fresh();
  slot(0);
  sim.go({ type: 'START_NEW_RUN' });
  sim.step(0.2);
  sim.equal('New Run drops targeting', [targeting(), sim.scene.anims.paused, sim.scene.tweens.paused], [null, false, false]);
};

export default scenario;

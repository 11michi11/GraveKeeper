/** Death: the game over dialog with the run's numbers, then a New Run with nothing left over. */
import { KEEPER_BASE_STATS } from '../../../../src/data';
import { createInitialDayState } from '../../../../src/game/core/graves';
import type { Scenario } from '../harness';

/** The run as plain data; Maps become lists. */
const plain = (value: unknown) =>
  JSON.parse(JSON.stringify(value, (_, v) => (v instanceof Map ? [...v] : v)));

const scenario: Scenario = async (sim) => {
  const start = sim.keeper();

  // One peaceful night, then a deadly one with a bit of everything going on.
  sim.give({ wallet: { gold: 300, faith: 500, relics: 2 } });
  sim.funeral(0, 'faith');
  sim.go({ type: 'BEGIN_NIGHT' });
  sim.frame();
  sim.funeral(1);
  sim.give({
    unlockedZone: 2,
    potions: { hp: 2, mana: 1 },
    skillLevels: { shovel_sweep: 2 },
    skillLoadout: ['shovel_sweep', null, null, null],
  });
  sim.placeDefense('lantern_post', 2);
  sim.go({ type: 'BEGIN_NIGHT' });
  sim.step(2);
  sim.placeKeeper(0);
  sim.withLootRoll(0, () => {
    sim.spawn('shambler', 90, 0, { still: true, hp: 1 });
    sim.shootNearest();
    for (const z of sim.zombies.slice(0, -1)) z.stats = { ...z.stats, damage: 0 };
    sim.aim(0);
    sim.step(0.3);
  });
  sim.input({});
  sim.step(1); // the gun is ready again
  const spitter = sim.spawn('blight_spitter', -200, 0, { still: true });
  sim.spit(spitter, sim.keeper().x, sim.keeper().y);
  sim.go({ type: 'USE_SKILL', slotIndex: 0 });
  sim.aim(Math.PI);
  sim.frame();
  sim.input({});
  sim.check(
    'something of each is in play',
    sim.zombies.length > 0 && sim.bullets.length > 0 && sim.bile.length > 0 && sim.loot.length > 0 && sim.cooldowns().shovel_sweep! > 0,
    [sim.zombies.length, sim.bullets.length, sim.bile.length, sim.loot.length, sim.cooldowns()],
  );

  const biter = sim.spawn('shambler', 30, 0, { still: true });
  biter.x = sim.keeper().x + 30;
  biter.attackCooldownSec = 0;
  sim.setKeeper({ hp: 5 });
  sim.frame();

  sim.equal('HP at zero', sim.keeper().hp, 0);
  sim.equal('HUD HP', sim.hud().hp, 0);
  sim.equal('screen', sim.bridge.getState().screen, 'gameover');
  sim.equal('dialog', sim.dialog(), {
    kind: 'gameOver',
    nightsSurvived: 1,
    isNewBest: true,
    totalFunerals: 2,
    gravesConsecrated: 1,
    zombiesSlain: 1,
    zonesUnlocked: 2,
  });
  sim.equal('record saved', sim.bridge.getState().bestNightsSurvived, 1);
  sim.equal('field cleared', [sim.zombies.length, sim.bullets.length, sim.bile.length, sim.loot.length], [0, 0, 0, 0]);

  sim.go({ type: 'START_NEW_RUN' });
  sim.frame();
  sim.equal('screen after New Run', [sim.bridge.getState().screen, sim.phase, sim.dialog()], ['playing', 'day', null]);
  sim.equal('run data is the initial one', plain(sim.run()), plain(createInitialDayState()));
  sim.equal('HP and Mana', [sim.keeper().hp, sim.keeper().mana], [KEEPER_BASE_STATS.baseHp, KEEPER_BASE_STATS.baseMaxMana]);
  const hud = sim.hud();
  sim.equal(
    'HUD',
    [hud.hp, hud.mana, hud.shieldHp, hud.dayNumber, hud.nightsSurvived, hud.gold, hud.faith, hud.relics, hud.unlockedZones, hud.zombiesRemaining, hud.potions],
    [100, 60, 0, 1, 0, 0, 0, 0, [1], 0, { hp: 0, mana: 0 }],
  );
  sim.equal('empty skill slots', hud.skillSlots.map((slot) => [slot.skillId, slot.cooldownRemainingSec]), [[null, 0], [null, 0], [null, 0], [null, 0]]);
  sim.equal('no cooldowns', sim.cooldowns(), {});
  sim.equal('nothing from the old night', [sim.zombies.length, sim.bullets.length, sim.bile.length, sim.loot.length, sim.floatingTexts.length, sim.telegraphs.length], [0, 0, 0, 0, 0, 0]);
  sim.equal('Keeper back at the start', [sim.keeper().x, sim.keeper().y], [start.x, start.y]);
  sim.equal('lantern gone from the map', sim.defensesOnMap(), 0);
  sim.step(2);
  sim.equal('the new day stays quiet', [sim.phase, sim.zombies.length, sim.bile.length, sim.keeper().hp], ['day', 0, 0, 100]);
};

export default scenario;

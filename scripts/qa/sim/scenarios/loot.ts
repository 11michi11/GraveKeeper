/** Kill drops (relic, healing soul, rare item) and picking them up by walking over them. */
import { HEALING_SOUL_HP } from '../../../../src/game/core/loot';
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  sim.beginNight();
  /** Shoots a one-hit zombie 190 px to the right, with loot rolls of `value`. */
  const kill = (value: number) => {
    sim.placeKeeper(-190);
    sim.spawn('shambler', 0, 0, { still: true, harmless: true, hp: 1 });
    sim.withLootRoll(value, () => {
      sim.aim(0);
      sim.frame();
      sim.input({});
      sim.step(0.6);
    });
    sim.equal('the zombie died', sim.zombies.length, 0);
  };
  const walkOver = () => {
    sim.input({ move: { x: 1, y: 0 } });
    sim.step(1.3);
    sim.input({});
  };
  const drops = () => sim.loot.map((drop) => drop.rareItemId ?? drop.kind).sort();

  kill(0.999);
  sim.equal('bad luck drops nothing', drops(), []);

  kill(0);
  sim.equal('lucky kill', drops(), ['blessed_spade', 'healing_soul', 'relic']);
  sim.step(1);
  sim.equal('loot stays on the ground', sim.loot.length, 3);
  sim.equal(
    'each with its own picture',
    sim.loot.map((drop) => drop.container.list[1].texture.key).sort(),
    ['icon_healing_soul', 'icon_rare_item', 'icon_relic'],
  );
  await sim.snapshot('ground');
  sim.setKeeper({ hp: 50 });
  walkOver();
  sim.equal('all picked up', sim.loot.length, 0);
  sim.equal('relic in the wallet', [sim.run().wallet.relics, sim.hud().relics], [1, 1]);
  sim.equal('healing soul', sim.hud().hp, 50 + HEALING_SOUL_HP);
  sim.equal('rare spade owned', sim.run().ownedRareTools, ['blessed_spade']);
  sim.check('new gear is flagged', sim.hud().hasUnseenGear);
  sim.check('rare toast', sim.bridge.getState().toasts.some((t) => t.text === 'Rare Drop: Blessed Spade!'));

  // An owned tool does not drop again, and healing stops at full HP.
  kill(0);
  sim.equal('second rare tool', drops(), ['gilded_shovel', 'healing_soul', 'relic']);
  sim.setKeeper({ hp: 95 });
  walkOver();
  sim.equal('healing is capped', sim.hud().hp, 100);
  sim.equal('two relics', sim.run().wallet.relics, 2);

  const guns = sim.run().guns.length;
  kill(0);
  sim.equal('with both tools owned a gun drops', drops(), ['healing_soul', 'relic', 'silver_revolver']);
  walkOver();
  sim.equal('the gun joins the others', [sim.run().guns.length, sim.run().guns.at(-1)?.weaponId], [guns + 1, 'silver_revolver']);
};

export default scenario;

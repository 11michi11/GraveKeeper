/** A whole night by the real rules: funerals, bursts, telegraphs, kills, loot at Dawn, the next day. */
import { DAY_START_HOUR, KEEPER_BASE_STATS, TILE_SIZE } from '../../../../src/data';
import type { Scenario } from '../harness';

const GRAVES = 8;

const scenario: Scenario = async (sim) => {
  sim.go({ type: 'BEGIN_NIGHT' });
  sim.frame();
  sim.equal('no night without a funeral', sim.phase, 'day');

  for (let i = 0; i < GRAVES; i++) {
    sim.give({ clockHours: DAY_START_HOUR }); // room in the day for all of them
    sim.funeral(i);
  }
  sim.equal('graves filled by funerals', sim.run().graves.size, GRAVES);
  sim.equal('funerals today', sim.run().funeralsDoneToday, GRAVES);
  const day = sim.run().dayNumber;
  const relics = sim.run().wallet.relics;

  sim.go({ type: 'BEGIN_NIGHT' });
  sim.frame();
  sim.equal('night', [sim.phase, sim.hud().zombiesRemaining], ['night', GRAVES]);
  sim.equal('first burst glows before it erupts', [sim.telegraphs.length, sim.zombies.length], [4, 0]);
  const erupting = sim.telegraphs.map((entry) => entry.grave);
  sim.step(1.4);
  sim.equal('no zombie before the telegraph ends', sim.zombies.length, 0);
  sim.step(0.15);
  sim.equal('the burst erupted', sim.zombies.length, 4);
  sim.check(
    'each zombie stands by its grave',
    erupting.every((grave) =>
      sim.zombies.some(
        (z) =>
          Math.hypot(z.x - (grave.tileX + 0.5) * TILE_SIZE, z.y - (grave.tileY + 0.5) * TILE_SIZE) <
          2.5 * TILE_SIZE,
      ),
    ),
  );

  // Shoot everything with one-hit zombies; every kill drops every kind of loot.
  let kills = 0;
  let seen = new Set<unknown>();
  sim.withLootRoll(0, () => {
    for (let i = 0; i < 60 * 90 && kills < GRAVES; i++) {
      for (const z of sim.zombies) {
        z.hp = 1;
        seen.add(z);
      }
      sim.setKeeper({ hp: 100 });
      sim.shootNearest();
      sim.frame();
      kills = seen.size - sim.zombies.length;
    }
  });
  sim.input({});
  sim.equal('all risen dead erupted and died', [seen.size, sim.zombies.length], [GRAVES, 0]);
  sim.check('loot lies on the ground', sim.loot.length > 0, sim.loot.length);
  sim.equal('Dawn waits for the loot', [sim.phase, sim.run().nightsSurvived], ['night', 0]);
  const onGround = sim.loot.filter((drop) => drop.kind === 'relic').length;
  const { x, y } = sim.keeper();
  const farthest = () => Math.max(0, ...sim.loot.map((drop) => Math.hypot(drop.x - x, drop.y - y)));
  sim.setKeeper({ hp: 40, mana: 5 });
  const before = farthest();
  sim.step(0.05);
  sim.check('loot flies to the Keeper', farthest() < before, [before, farthest()]);
  sim.step(3);

  sim.equal('Dawn came', sim.phase, 'day');
  sim.equal('day, nights, clock, funerals', [sim.run().dayNumber, sim.run().nightsSurvived, sim.run().clockHours, sim.run().funeralsDoneToday], [day + 1, 1, DAY_START_HOUR, 0]);
  sim.equal('HP and Mana refilled', [sim.hud().hp, sim.hud().mana], [KEEPER_BASE_STATS.baseHp, KEEPER_BASE_STATS.baseMaxMana]);
  sim.equal('no loot left', sim.loot.length, 0);
  sim.check('there were relics to collect', onGround > 0, onGround);
  sim.equal('a relic from every kill is in the wallet', sim.run().wallet.relics - relics, GRAVES);
  sim.check('the rare spade was collected', sim.run().ownedRareTools.includes('blessed_spade'));
  sim.equal('nothing left of the night', [sim.hud().zombiesRemaining, sim.zombies.length, sim.bullets.length, sim.bile.length], [0, 0, 0, 0]);
  sim.equal('graves stay filled', sim.run().graves.size, GRAVES);
  sim.equal('dawn toast', sim.toast()?.text, 'Dawn breaks — Night 1 survived!');

  // A peaceful night: only consecrated graves.
  sim.go({ type: 'START_NEW_RUN' });
  sim.frame();
  sim.give({ wallet: { gold: 0, faith: 500, relics: 0 } });
  sim.funeral(0, 'faith');
  sim.go({ type: 'BEGIN_NIGHT' });
  sim.frame();
  sim.equal('peaceful night goes straight to Dawn', [sim.phase, sim.run().dayNumber, sim.run().nightsSurvived], ['day', 2, 1]);
  sim.equal('peaceful toast', sim.toast()?.text, 'All graves are consecrated — Night passes peacefully!');
  sim.step(3);
  sim.equal('nothing rises', [sim.zombies.length, sim.telegraphs.length], [0, 0]);
};

export default scenario;

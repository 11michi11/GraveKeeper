/** Rare spades: funeral time, what the zombies of their graves are like, and Zone-gated drops. */
import { ZOMBIE_ARCHETYPES, type RareToolId } from '../../../../src/data';
import type { Scenario } from '../harness';

/** Funeral hours, then HP, damage and speed factors and the Relic bonus of the zombie. */
const SPADES: [RareToolId, number, number, number, number, number][] = [
  ['blessed_spade', 3.5, 0.85, 1, 1, 0],
  ['gilded_shovel', 3, 1, 1, 1, 0],
  ['relic_shovel', 2.5, 1, 1, 1, 0.1],
  ['pallbearer_spade', 2, 1, 1, 0.85, 0],
  ['saints_spade', 1.5, 0.85, 0.85, 1, 0],
];

const scenario: Scenario = async (sim) => {
  // The own spade's level must not change a rare spade's funeral time.
  sim.give({ ownedRareTools: SPADES.map(([id]) => id), funeralToolLevel: 4 });

  for (const [id, hours, hp, damage, speed, relicBonus] of SPADES) {
    sim.night.reset();
    sim.scene.phase = 'day';
    sim.give({ graves: new Map(), clockHours: 8, funeralsDoneToday: 0 });
    sim.go({ type: 'OPEN_PLAYER_SCREEN' });
    sim.go({ type: 'GEAR_ACTION', action: { kind: 'equip_rare_tool', itemId: id } });
    sim.go({ type: 'CLOSE_DIALOG' });
    sim.funeral(0);
    sim.equal(`${id}: funeral time`, sim.run().clockHours - 8, hours);
    sim.go({ type: 'BEGIN_NIGHT' });
    for (let i = 0; i < 600 && sim.zombies.length === 0; i++) sim.frame();
    const stats = sim.zombies[0]?.stats;
    const base = stats && ZOMBIE_ARCHETYPES[stats.archetypeId as keyof typeof ZOMBIE_ARCHETYPES];
    sim.equal(
      `${id}: the risen dead`,
      stats && [stats.maxHp, stats.damage, stats.speedPx, stats.relicDropBonus],
      base && [
        Math.round(base.baseHp * hp),
        Math.round(base.damage * damage),
        Math.round(base.speedPx * speed),
        relicBonus,
      ],
    );
    if (stats && relicBonus > 0) {
      // A roll just above the normal chance: only the bonus gives the Relic.
      sim.withLootRoll(base!.dropRates.relic + 0.05, () => {
        sim.night.horde.damageAt(0, 9999, '#fff', []);
      });
      sim.equal('bonus relic drops', sim.loot.map((drop) => drop.kind), ['relic']);
    }
  }

  // Lucky kills take the first item that may drop; spades are listed before guns.
  // Killed by a shot, so the pool is the one the running game passes on.
  const shootLucky = () => {
    sim.beginNight();
    sim.placeKeeper(-200);
    const zombie = sim.spawn('shambler', 0, 0, { still: true, harmless: true, hp: 1 });
    sim.withLootRoll(0, () => {
      sim.aim(0);
      sim.step(0.6);
      sim.input({});
    });
    sim.equal('the zombie was shot', sim.zombies.includes(zombie), false);
    return sim.loot.find((drop) => drop.kind === 'rare_item')?.rareItemId;
  };
  sim.night.reset();
  sim.scene.phase = 'day';
  sim.give({ ownedRareTools: ['blessed_spade', 'gilded_shovel'], equippedRareTool: null, unlockedZone: 1 });
  sim.equal('a spade of a closed Zone never drops', shootLucky(), 'silver_revolver');
  sim.give({ unlockedZone: 2 });
  sim.equal('it drops once its Zone is open', shootLucky(), 'relic_shovel');
};

export default scenario;

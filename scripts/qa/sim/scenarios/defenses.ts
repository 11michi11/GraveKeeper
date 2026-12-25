/** Iron Spikes: damage, slow, wear. Lantern Post: slow, extra damage, burning down. */
import { DEFENSES } from '../../../../src/data';
import type { Scenario } from '../harness';

const scenario: Scenario = async (sim) => {
  const spikes = DEFENSES.iron_spikes;
  const lantern = DEFENSES.lantern_post;
  const spikeKey = sim.placeDefense('iron_spikes');
  const durability = () => sim.run().placedDefenses.get(spikeKey)?.durability;

  // Walking over spikes.
  sim.beginNight();
  sim.placeKeeper(260);
  const brute = sim.spawn('dread_brute', -90, 0, { hp: 1000 });
  let x = brute.x;
  sim.step(0.4);
  const freeSpeed = (brute.x - x) / 0.4;
  sim.near('speed off spikes', freeSpeed, brute.stats.speedPx, 2);
  let onSeconds = 0;
  let onDistance = 0;
  x = brute.x;
  sim.step(1.6, () => {
    if (brute.isOnSpikes) {
      onSeconds += 1 / 60;
      onDistance += brute.x - x;
    }
    x = brute.x;
  });
  sim.check('brute crossed the spikes', onSeconds > 0.5, onSeconds);
  sim.near('speed on spikes', onDistance / onSeconds, Math.round(brute.stats.speedPx * (1 - spikes.slowPct)), 3);
  const hits = (1000 - brute.hp) / spikes.basePower;
  sim.check('spikes deal their damage per hit', hits >= 1 && Number.isInteger(hits), 1000 - brute.hp);
  sim.equal('each hit wears them', durability(), spikes.baseDurability - hits);

  // Wearing out: a zombie pinned on the square.
  sim.beginNight();
  sim.placeKeeper(260);
  const pinned = sim.spawn('dread_brute', 0, 0, { still: true, hp: 10000 });
  const left = durability()!;
  sim.step((left + 3) * spikes.tickIntervalSec!, () => {
    pinned.x = sim.centre.x;
  });
  sim.equal('damage until they break', 10000 - pinned.hp, left * spikes.basePower);
  sim.check('worn out spikes leave the run', !sim.run().placedDefenses.has(spikeKey));
  sim.check('worn out spikes leave the map', !sim.scene.mapRenderer.defenseSprites.has(spikeKey));

  // Lantern light.
  const lanternKey = sim.placeDefense('lantern_post');
  sim.beginNight();
  sim.placeKeeper(270);
  const shambler = sim.spawn('shambler', -60, 0, { hp: 1000 });
  sim.step(0.1);
  x = shambler.x;
  sim.step(0.5);
  sim.check('zombie is lit', shambler.isInLanternLight);
  sim.near('speed in the light', (shambler.x - x) / 0.5, Math.round(shambler.stats.speedPx * (1 - lantern.slowPct)), 3);
  sim.beginNight();
  sim.placeKeeper(-200);
  const target = sim.spawn('shambler', -100, 0, { still: true, hp: 1000 });
  sim.aim(0);
  sim.frame();
  sim.aim(null);
  sim.step(0.3);
  sim.equal('Revolver hit in the light', 1000 - target.hp, Math.round(14 * (1 + lantern.damageAmpPct)));
  await sim.snapshot('lantern');

  // Burning down: one night of oil per Dawn.
  sim.placeDefense('iron_spikes', 2);
  const nights: (number | undefined)[] = [];
  for (let dawn = 0; dawn < lantern.baseDurability; dawn++) {
    sim.scene.phase = 'night';
    sim.scene.completeDawn(false);
    nights.push(sim.run().placedDefenses.get(lanternKey)?.durability);
  }
  sim.equal('lantern durability per dawn', nights, [2, 1, undefined]);
  sim.equal('spikes survive the dawns', sim.run().placedDefenses.size, 1);
  sim.equal('toast about the burned lantern', sim.toast()?.text, '1 Lantern Post burned out.');
};

export default scenario;

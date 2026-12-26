/**
 * The refactoring guard: 20 s of a crowded real night on a fixed script, compared with a recorded
 * digest. It changes when the update order, the order of random numbers or any combat rule changes.
 *
 * To record it again (only after an intended change of behaviour): replace the list in GOLDEN with `null`, run
 * `npm run qa:sim -- determinism`, and paste the JSON printed after "got" in its place.
 */
import type { ZombieArchetypeId } from '../../../../src/data';
import type { Scenario } from '../harness';

const GOLDEN = [
  {"z":[[1,2311,1312,208],[2,2625,1312,178],[3,2354,1312,86],[4,2589,1312,192],[5,2408,1696,36],[6,2650,1696,24],[7,2372,2266,115],[8,2540,2259,36]],"keeper":[2464,1312,88,60],"shots":[0,0],"loot":0,"kills":0,"spikes":[16,15,3],"random":889},
  {"z":[[1,2330,1325,170],[2,2511,1312,178],[4,2475,1312,192],[5,2275,1593,36],[6,2362,1696,24],[7,2398,2194,115],[8,2484,2089,36]],"keeper":[2375,1314,68,60],"shots":[0,0],"loot":0,"kills":1,"spikes":[12,15,3],"random":1422},
  {"z":[[1,2308,1340,50],[2,2396,1312,178],[4,2360,1312,180],[5,2274,1364,36],[6,2273,1487,24],[7,2362,2047,115],[8,2323,1950,36]],"keeper":[2297,1296,68,40],"shots":[0,1],"loot":0,"kills":1,"spikes":[8,15,3],"random":1882},
  {"z":[[2,2386,1296,122],[4,2396,1332,152],[7,2294,1905,115],[8,2273,1731,36],[9,3269,1593,32],[10,3391,1696,115],[11,3454,1696,36],[12,3123,2079,24],[13,3483,2208,32],[14,2674,2088,24]],"keeper":[2348,1296,54,40],"shots":[0,0],"loot":1,"kills":4,"spikes":[5,15,3],"random":2868},
  {"z":[[2,2427,1296,23],[4,2431,1388,50],[7,2273,1797,115],[8,2272,1501,36],[9,3107,1490,32],[10,3247,1603,115],[11,3288,1592,36],[12,2980,1847,24],[13,3291,2184,32],[14,2394,2055,24]],"keeper":[2389,1296,84,30],"shots":[0,0],"loot":1,"kills":4,"spikes":[5,15,3],"random":3530},
  {"z":[[4,2386,1325,2],[7,2272,1633,115],[8,2394,1385,36],[9,2951,1385,32],[10,3089,1522,115],[11,3125,1482,36],[12,2976,1559,24],[13,3129,2082,32],[14,2276,1802,24]],"keeper":[2434,1392,76,30],"shots":[0,0],"loot":1,"kills":5,"spikes":[5,15,3],"random":3868},
  {"z":[[7,2270,1471,101],[9,2762,1376,32],[10,2984,1404,115],[11,2933,1380,36],[12,2863,1379,24],[13,2998,1939,32],[14,2272,1514,24]],"keeper":[2380,1392,66,30],"shots":[0,0],"loot":1,"kills":7,"spikes":[5,15,3],"random":4251},
  {"z":[[7,2240,1422,17],[9,2590,1376,32],[10,2899,1378,115],[11,2717,1376,36],[12,2626,1376,24],[13,2815,1889,32],[14,2198,1425,24]],"keeper":[2207,1392,36,30],"shots":[0,0],"loot":1,"kills":7,"spikes":[5,15,3],"random":4597},
  {"z":[[10,2742,1376,115],[11,2541,1374,36],[12,2507,1383,24],[13,2668,1787,32]],"keeper":[2341,1379,88,30],"shots":[0,0],"loot":0,"kills":10,"spikes":[5,15,3],"random":5058},
  {"z":[[10,2612,1376,98],[13,2498,1700,32]],"keeper":[2194,1379,88,10],"shots":[1,0],"loot":0,"kills":12,"spikes":[5,15,3],"random":5447},
] as unknown[] | null;

const GRAVES: ZombieArchetypeId[] = [
  'shambler', 'ghoul', 'blight_spitter', 'dread_brute', 'shambler', 'ghoul',
  'blight_spitter', 'dread_brute', 'shambler', 'ghoul',
];
const SKILL_SLOTS = ['shovel_sweep', 'fan_volley', 'evade_roll', 'sanctuary_ward'];
/** Second of the night at which a skill slot is pressed. */
const PRESSES: Record<number, 0 | 1 | 2 | 3> = { 5: 3, 7: 0, 9: 1, 11: 2, 14: 0, 16: 1, 18: 3 };
/** Besides the risen dead: one of each type at the ends of the alley, to cross the defenses. */
const CROWD: [ZombieArchetypeId, number][] = [
  ['dread_brute', -250], ['ghoul', 250], ['shambler', -200], ['blight_spitter', 200],
];
/** Walking direction at the start of each two-second stretch, so the Keeper stays in the alley. */
const PATH = [0, -1, -1, 1, 1, 1, -1, -1, 1, -1];

const scenario: Scenario = async (sim) => {
  sim.seed(7);
  sim.placeDefense('iron_spikes', -2);
  sim.placeDefense('iron_spikes', 3);
  sim.placeDefense('lantern_post', 2);
  sim.give({
    skillLevels: Object.fromEntries(SKILL_SLOTS.map((id) => [id, 1])),
    skillLoadout: SKILL_SLOTS,
  });
  sim.occupy(GRAVES);
  sim.placeKeeper(0);
  sim.go({ type: 'BEGIN_NIGHT' });

  for (const [archetype, dx] of CROWD) sim.spawn(archetype, dx, 0, { hp: 220 });

  const round = Math.round;
  const seen = new Set<any>();
  const types = new Set<string>();
  const used = new Set<string>();
  let onSpikes = false;
  let lit = false;
  let spat = false;
  let lowestHp = 100;
  const digest: unknown[] = [];
  for (let frame = 0; frame < 20 * 60; frame++) {
    sim.shootNearest({ x: frame % 120 < 30 ? PATH[Math.floor(frame / 120)]! : 0, y: 0 });
    const slot = frame % 60 === 0 ? PRESSES[frame / 60] : undefined;
    if (slot !== undefined) sim.go({ type: 'USE_SKILL', slotIndex: slot });
    if (frame % 480 === 0) sim.setKeeper({ hp: 100 }); // the script has to outlive the night
    sim.frame();
    spat ||= sim.bile.length > 0;
    lowestHp = Math.min(lowestHp, sim.keeper().hp);
    for (const z of sim.zombies) {
      seen.add(z);
      types.add(z.stats.archetypeId);
      onSpikes ||= z.isOnSpikes;
      lit ||= z.isInLanternLight;
    }
    for (const [id, left] of Object.entries(sim.cooldowns())) if (left > 0) used.add(id);
    if ((frame + 1) % 120 === 0) {
      const keeper = sim.keeper();
      digest.push({
        z: sim.zombies.map((z) => [z.id, round(z.x), round(z.y), z.hp]),
        keeper: [round(keeper.x), round(keeper.y), keeper.hp, keeper.mana],
        shots: [sim.bullets.length, sim.bile.length],
        loot: sim.loot.length,
        kills: seen.size - sim.zombies.length,
        spikes: [...sim.run().placedDefenses.values()].map((d: any) => d.durability),
        random: sim.randomCalls(),
      });
    }
  }

  // The script must keep exercising everything, also after it is recorded again.
  sim.equal('still alive at night', [sim.phase, sim.keeper().hp > 0], ['night', true]);
  sim.equal('all four zombie types', types.size, 4);
  sim.equal('all four skills', [...used].sort(), [...SKILL_SLOTS].sort());
  sim.check('zombies walked over spikes', onSpikes);
  sim.check('zombies stood in lantern light', lit);
  sim.check('bile flew and the Keeper was hurt', spat && lowestHp < 100, [spat, lowestHp]);

  if (GOLDEN === null) {
    sim.check('no golden digest recorded', false, digest);
    return;
  }
  sim.equal('number of samples', digest.length, GOLDEN.length);
  const first = digest.findIndex((sample, i) => JSON.stringify(sample) !== JSON.stringify(GOLDEN[i]));
  sim.check(
    `same as recorded (first difference at second ${(first + 1) * 2}, recorded ${JSON.stringify(GOLDEN[first])})`,
    first < 0,
    digest[first],
  );
  await sim.snapshot('crowd');
};

export default scenario;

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
  {"z":[[1,2313,1312,208],[2,2624,1312,178],[3,2351,1313,86],[4,2592,1312,192],[5,2408,1696,36],[6,2650,1696,24],[7,2372,2266,115],[8,2540,2259,36]],"keeper":[2464,1312,88,60],"shots":[0,0],"loot":0,"kills":0,"spikes":[16,15,3],"random":889},
  {"z":[[1,2330,1302,158],[2,2509,1312,178],[4,2477,1312,192],[5,2275,1593,36],[6,2362,1696,24],[7,2398,2156,115],[8,2484,2089,36]],"keeper":[2372,1306,56,60],"shots":[0,0],"loot":0,"kills":1,"spikes":[11,15,3],"random":1454},
  {"z":[[1,2310,1302,38],[2,2393,1312,178],[4,2361,1312,180],[5,2295,1372,36],[6,2273,1487,24],[7,2350,2010,115],[8,2322,1947,36]],"keeper":[2312,1342,34,40],"shots":[0,0],"loot":0,"kills":1,"spikes":[7,15,3],"random":1942},
  {"z":[[2,2354,1337,77],[4,2248,1296,144],[7,2282,1878,115],[8,2273,1729,36],[9,3269,1593,32],[10,3391,1696,115],[11,3454,1696,36],[12,3123,2079,24],[13,3483,2208,32],[14,2674,2088,24]],"keeper":[2473,1359,34,40],"shots":[0,0],"loot":4,"kills":4,"spikes":[2,15,3],"random":2909},
  {"z":[[4,2256,1327,112],[7,2273,1716,115],[8,2272,1499,36],[9,3107,1490,32],[10,3248,1593,115],[11,3286,1597,36],[12,2980,1847,24],[13,3291,2184,32],[14,2394,2055,24]],"keeper":[2646,1359,100,30],"shots":[1,1],"loot":4,"kills":5,"spikes":[2,15,3],"random":3394},
  {"z":[[4,2418,1372,98],[7,2272,1552,115],[8,2387,1380,36],[10,3101,1524,87],[11,3127,1485,36],[12,3025,1573,24],[13,3129,2082,32],[14,2432,1892,24]],"keeper":[3043,1359,100,30],"shots":[0,1],"loot":5,"kills":6,"spikes":[2,15,3],"random":3786},
  {"z":[[4,2507,1357,98],[7,2282,1399,115],[8,2548,1385,36],[10,3001,1417,73],[13,2998,1939,32],[14,2720,1888,24]],"keeper":[2870,1359,100,30],"shots":[1,1],"loot":5,"kills":8,"spikes":[2,15,3],"random":4195},
  {"z":[[4,2463,1357,64],[7,2399,1377,115],[10,2943,1382,35],[13,2977,1741,32],[14,2967,1847,24]],"keeper":[2697,1359,100,30],"shots":[1,1],"loot":5,"kills":9,"spikes":[2,15,3],"random":4642},
  {"z":[[4,2459,1348,47],[7,2525,1380,115],[13,2976,1534,32],[14,2976,1566,24]],"keeper":[2841,1359,88,30],"shots":[0,0],"loot":6,"kills":10,"spikes":[2,15,3],"random":4979},
  {"z":[[4,2459,1348,47],[7,2595,1381,13],[13,2982,1370,32],[14,2960,1393,24]],"keeper":[2697,1359,76,30],"shots":[0,1],"loot":6,"kills":10,"spikes":[2,15,3],"random":5352},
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

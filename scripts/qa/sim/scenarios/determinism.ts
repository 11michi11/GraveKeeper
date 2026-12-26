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
  {"z":[[1,2330,1325,170],[2,2511,1312,178],[4,2475,1312,192],[5,2276,1576,36],[6,2362,1696,24],[7,2398,2194,115],[8,2484,2089,36]],"keeper":[2375,1314,68,60],"shots":[0,0],"loot":0,"kills":1,"spikes":[12,15,3],"random":1422},
  {"z":[[1,2312,1338,50],[2,2396,1312,178],[4,2360,1312,180],[5,2271,1350,36],[6,2273,1472,24],[7,2362,2047,115],[8,2323,1950,36]],"keeper":[2297,1296,68,40],"shots":[0,1],"loot":0,"kills":1,"spikes":[8,15,3],"random":1882},
  {"z":[[2,2412,1306,137],[4,2492,1404,116],[7,2292,1903,115],[8,2273,1731,36],[9,3269,1593,32],[10,3391,1696,115],[11,3454,1696,36],[12,3123,2079,24],[13,3483,2208,32],[14,2674,2088,24]],"keeper":[2347,1296,47,40],"shots":[0,0],"loot":1,"kills":4,"spikes":[2,15,3],"random":2860},
  {"z":[[7,2273,1740,115],[8,2272,1501,36],[9,3107,1490,32],[10,3247,1603,115],[11,3288,1592,36],[12,2980,1847,24],[13,3291,2184,32],[14,2394,2055,24]],"keeper":[2413,1296,80,30],"shots":[0,0],"loot":2,"kills":6,"spikes":[2,15,3],"random":3666},
  {"z":[[7,2268,1594,87],[9,2967,1354,32],[10,3089,1522,115],[11,3125,1481,36],[12,2976,1559,24],[13,3129,2082,32],[14,2276,1802,24]],"keeper":[2362,1296,95,30],"shots":[0,0],"loot":1,"kills":7,"spikes":[2,15,3],"random":3997},
  {"z":[[7,2224,1510,3],[9,2777,1314,32],[10,2987,1399,115],[11,2959,1334,36],[12,2872,1326,24],[13,2988,1946,32],[14,2204,1547,24]],"keeper":[2189,1296,100,30],"shots":[1,0],"loot":0,"kills":7,"spikes":[2,15,3],"random":4347},
  {"z":[[10,2851,1320,115],[11,2742,1312,36],[13,2802,1890,32]],"keeper":[2171,1296,100,30],"shots":[1,0],"loot":1,"kills":11,"spikes":[2,13,3],"random":4871},
  {"z":[[10,2743,1313,64],[13,2659,1777,32]],"keeper":[2315,1296,100,30],"shots":[1,0],"loot":1,"kills":12,"spikes":[2,13,3],"random":5224},
  {"z":[[13,2485,1700,32]],"keeper":[2171,1296,100,10],"shots":[1,0],"loot":1,"kills":13,"spikes":[2,13,3],"random":5506},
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

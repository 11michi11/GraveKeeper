/** The looks of the aimed skills at night: pictures over time, lights, freeze and clean-up. */
import { KEEPER_MUZZLE_HEIGHT_PX } from '../../../../src/game/core/combat';
import type { SkillId } from '../../../../src/data';
import type { Scenario } from '../harness';

/** Seconds after the cast at which each skill is pictured. */
const SHOTS: [SkillId, number, number[]][] = [
  ['hallowed_chains', 2.75, [0.08, 0.3, 1.4]],
  ['lantern_flare', 4.75, [0.12, 0.34, 2, 4.4]],
  ['lead_tempest', 3, [0.1, 1.5, 2.85]],
  ['divine_judgment', 4.6, [0.4, 0.66, 0.9, 2.5, 4.35]],
  ['consecrated_bolt', 0.35, [0.04, 0.2]],
  ['gravebreaker_shot', 0.9, [0.04, 0.2, 0.5]],
];

/** The ground marks each circle skill has while it works. */
const MARKS: Partial<Record<SkillId, string[]>> = {
  hallowed_chains: ['fx_mark_chains'],
  lantern_flare: ['fx_mark_flare'],
  lead_tempest: ['fx_mark_tempest'],
  divine_judgment: ['fx_crater', 'fx_mark_judgment'],
};

const scenario: Scenario = async (sim) => {
  const lights = () => sim.night.skillLights as any[];
  const cast = (skillId: SkillId) => {
    const { x, y } = sim.keeper();
    const target = { x: x + 260, y };
    sim.scene.aimedCast = {
      skillId,
      level: 1,
      originX: x,
      originY: y,
      ...target,
      angleRad: Math.atan2(target.y - y + KEEPER_MUZZLE_HEIGHT_PX, target.x - x),
    };
    sim.frame();
  };
  const night = () => {
    sim.beginNight();
    sim.placeKeeper(-200);
    for (const [dx, dy, type] of [
      [20, -40, 'shambler'],
      [110, 50, 'ghoul'],
      [90, -90, 'blight_spitter'],
      [170, 10, 'dread_brute'],
    ] as const) {
      sim.spawn(type, dx, dy, { still: true, harmless: true, hp: 5000 });
    }
    // The lighting fades to night first.
    sim.step(2.5);
  };

  // Every Zone open, so that no mist lies over the sky above the alley.
  sim.give({ unlockedZone: 5 });
  night();
  sim.equal('no lights without a skill', lights().length, 0);

  for (const [skillId, endSec, times] of SHOTS) {
    night();
    cast(skillId);
    let frames = 1;
    for (const time of times) {
      const target = Math.round(time * 60);
      sim.step((target - frames) / 60);
      frames = target;
      sim.check(`${skillId}: lights at ${time} s`, skillId === 'gravebreaker_shot' || lights().length > 0, lights().length);
      const area = sim.night.skillFx.areas[0];
      if (area && time > area.landSec) {
        const marks = area.marks.list as any[];
        // A missing file would show as '__MISSING'.
        sim.equal(`${skillId}: ground marks at ${time} s`, [...new Set(marks.map((m) => m.texture.key))], MARKS[skillId]);
        if (skillId === 'lead_tempest') {
          const landed = area.drops.filter((d: any) => d.landed).length;
          sim.equal(`${skillId}: one hole per bullet at ${time} s`, marks.length, landed);
        }
      }
      await sim.snapshot(`${skillId}-${time}`);
      // A snapshot steps one more frame.
      frames += 1;
    }
    sim.step((Math.round(endSec * 60) + 2 - frames) / 60);
    sim.equal(`${skillId}: no lights afterwards`, lights().length, 0);
    sim.equal(`${skillId}: nothing left`, [sim.night.skillFx.areas.length, sim.night.skillFx.lines.length], [0, 0]);
  }

  // Frozen, the lights and shapes stand still; a reset removes them.
  night();
  cast('lantern_flare');
  sim.step(1);
  const seen = () =>
    JSON.stringify([lights(), sim.night.skillFx.ground.commandBuffer.length, sim.night.skillFx.sky.commandBuffer]);
  sim.go({ type: 'SET_PAUSED', paused: true });
  sim.frame();
  const before = seen();
  sim.step(0.5);
  sim.check('frozen: the effect stands still', seen() === before);
  sim.go({ type: 'SET_PAUSED', paused: false });
  sim.step(0.1);
  sim.check('and moves again', seen() !== before);
  sim.night.reset();
  sim.frame();
  sim.equal(
    'reset: no lights, no shapes',
    [lights().length, sim.night.skillFx.areas.length, sim.night.skillFx.sky.commandBuffer.length],
    [0, 0, 0],
  );
};

export default scenario;

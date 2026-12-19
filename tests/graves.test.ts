import { describe, expect, it } from 'vitest';
import { createGraveyardMap, TOTAL_PLOTS, type PlotPlacement, type ZoneId } from '../src/data';
import { canStartNight, isDuskReached, startNextDay } from '../src/game/core/dayLoop';
import {
  consecrateGrave,
  countActiveUnconsecratedGraves,
  countRemainingPlotsInZone,
  countZoneFilledPlots,
  createInitialDayState,
  performFuneral,
  rollZoneZombieArchetype,
  type DaySimulationState,
} from '../src/game/core/graves';

describe('graves, zone progression, archetype rolling, and consecration', () => {
  const map = createGraveyardMap();
  const zonePlots = (zoneId: ZoneId): PlotPlacement[] =>
    map.plots.filter((p) => p.zoneId === zoneId);

  it('rolls zombie archetypes matching Zone 1-5 weights and never rolls Dread Brute in Zone 1', () => {
    // Zone 1: 65 / 25 / 10 / 0
    expect(rollZoneZombieArchetype(1, () => 0)).toBe('shambler');
    expect(rollZoneZombieArchetype(1, () => 0.6499)).toBe('shambler');
    expect(rollZoneZombieArchetype(1, () => 0.65)).toBe('ghoul');
    expect(rollZoneZombieArchetype(1, () => 0.8999)).toBe('ghoul');
    expect(rollZoneZombieArchetype(1, () => 0.9)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(1, () => 0.999999)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(1, () => 1.0)).toBe('blight_spitter');

    // Zone 2: 45 / 30 / 18 / 7
    expect(rollZoneZombieArchetype(2, () => 0.449)).toBe('shambler');
    expect(rollZoneZombieArchetype(2, () => 0.45)).toBe('ghoul');
    expect(rollZoneZombieArchetype(2, () => 0.75)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(2, () => 0.93)).toBe('dread_brute');

    // Zone 3: 30 / 28 / 25 / 17
    expect(rollZoneZombieArchetype(3, () => 0.299)).toBe('shambler');
    expect(rollZoneZombieArchetype(3, () => 0.3)).toBe('ghoul');
    expect(rollZoneZombieArchetype(3, () => 0.58)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(3, () => 0.83)).toBe('dread_brute');

    // Zone 4: 20 / 25 / 30 / 25
    expect(rollZoneZombieArchetype(4, () => 0.199)).toBe('shambler');
    expect(rollZoneZombieArchetype(4, () => 0.2)).toBe('ghoul');
    expect(rollZoneZombieArchetype(4, () => 0.45)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(4, () => 0.75)).toBe('dread_brute');

    // Zone 5: 15 / 25 / 28 / 32
    expect(rollZoneZombieArchetype(5, () => 0.149)).toBe('shambler');
    expect(rollZoneZombieArchetype(5, () => 0.15)).toBe('ghoul');
    expect(rollZoneZombieArchetype(5, () => 0.4)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(5, () => 0.68)).toBe('dread_brute');
  });

  it('rejects locked zones, occupied plots, locked plot tiers, insufficient daylight, and insufficient upfront Gold', () => {
    const initial = createInitialDayState();
    const z1Plots = zonePlots(1);
    const z2Plots = zonePlots(2);

    // Locked zone
    const lockedZoneRes = performFuneral(initial, z2Plots[0]!, {
      plotTier: 1,
      useRelic: false,
    });
    expect(lockedZoneRes.ok).toBe(false);

    // Locked plot tier (Tier 3 requires Zone 2)
    const richState: DaySimulationState = {
      ...initial,
      wallet: { gold: 500, faith: 0, relics: 2 },
    };
    const lockedTierRes = performFuneral(richState, z1Plots[0]!, {
      plotTier: 3,
      useRelic: false,
    });
    expect(lockedTierRes.ok).toBe(false);

    // Insufficient upfront Gold at 0G for Tier 2 (25G)
    const upfrontFail = performFuneral(initial, z1Plots[0]!, {
      plotTier: 2,
      useRelic: false,
    });
    expect(upfrontFail.ok).toBe(false);

    // Valid burial #1
    const ok1 = performFuneral(initial, z1Plots[0]!, {
      plotTier: 1,
      useRelic: false,
      rng: () => 0.1,
    });
    expect(ok1.ok).toBe(true);
    if (!ok1.ok) return;

    // Original state must remain untouched (immutable)
    expect(initial.graves.size).toBe(0);
    expect(ok1.state.graves.size).toBe(1);
    expect(ok1.duskNewlyReached).toBe(false);

    // Occupied plot rejection
    const duplicate = performFuneral(ok1.state, z1Plots[0]!, {
      plotTier: 1,
      useRelic: false,
    });
    expect(duplicate.ok).toBe(false);

    // Perform burials #2 (12:00->16:00) and #3 (16:00->20:00 -> Dusk!)
    const ok2 = performFuneral(ok1.state, z1Plots[1]!, {
      plotTier: 2,
      useRelic: false,
      rng: () => 0.7,
    });
    expect(ok2.ok).toBe(true);
    if (!ok2.ok) return;
    expect(ok2.state.clockHours).toBe(16);
    expect(ok2.state.wallet.gold).toBe(35); // 30 - 25 + 30
    expect(ok2.duskNewlyReached).toBe(false);

    const ok3 = performFuneral(ok2.state, z1Plots[2]!, {
      plotTier: 1,
      useRelic: false,
      rng: () => 0.95,
    });
    expect(ok3.ok).toBe(true);
    if (!ok3.ok) return;
    expect(ok3.state.clockHours).toBe(20);
    expect(ok3.duskNewlyReached).toBe(true);
    expect(isDuskReached(ok3.state.clockHours, ok3.durationHours)).toBe(true);

    // Burial #4 at 20:00 with 4h spade rejected (24:00 > 22:00)
    const overtime = performFuneral(ok3.state, z1Plots[3]!, {
      plotTier: 1,
      useRelic: false,
    });
    expect(overtime.ok).toBe(false);
  });

  it('records blessed_spade weakening (0.15) and gilded_shovel bonus (+20% payout, -0.5h)', () => {
    const z1Plots = zonePlots(1);

    const withBlessed: DaySimulationState = {
      ...createInitialDayState(),
      equippedRareTool: 'blessed_spade',
    };
    const resBlessed = performFuneral(withBlessed, z1Plots[0]!, {
      plotTier: 1,
      useRelic: false,
      rng: () => 0.1,
    });
    expect(resBlessed.ok).toBe(true);
    if (!resBlessed.ok) return;
    expect(resBlessed.durationHours).toBe(3.5);
    expect(resBlessed.grave.toolWeakeningPct).toBe(0.15);
    expect(resBlessed.goldEarned).toBe(30);
    expect(resBlessed.faithEarned).toBe(15);

    const withGilded: DaySimulationState = {
      ...createInitialDayState(),
      equippedRareTool: 'gilded_shovel',
    };
    const resGilded = performFuneral(withGilded, z1Plots[0]!, {
      plotTier: 1,
      useRelic: false,
      rng: () => 0.1,
    });
    expect(resGilded.ok).toBe(true);
    if (!resGilded.ok) return;
    expect(resGilded.durationHours).toBe(3.5);
    expect(resGilded.grave.toolWeakeningPct).toBe(0);
    expect(resGilded.goldEarned).toBe(36);
    expect(resGilded.faithEarned).toBe(18);
  });

  it('supports post-burial consecration with Faith and Relic and rejects double-consecration', () => {
    const z1Plots = zonePlots(1);
    let state: DaySimulationState = {
      ...createInitialDayState(),
      wallet: { gold: 0, faith: 20, relics: 2 },
    };

    // Missing plot cannot be consecrated
    expect(consecrateGrave(state, z1Plots[0]!.plotId, 'faith').ok).toBe(false);

    // Burial #1 unconsecrated (+15 Faith -> 35 Faith)
    const b1 = performFuneral(state, z1Plots[0]!, {
      plotTier: 1,
      useRelic: false,
      rng: () => 0.1,
    });
    expect(b1.ok).toBe(true);
    if (!b1.ok) return;
    state = b1.state;
    expect(countActiveUnconsecratedGraves(state.graves)).toBe(1);

    // Consecrate with 35 Faith (Zone 1 cost)
    const c1 = consecrateGrave(state, z1Plots[0]!.plotId, 'faith');
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    expect(c1.faithSpent).toBe(35);
    expect(c1.relicsSpent).toBe(0);
    expect(c1.grave.consecrated).toBe(true);
    expect(c1.state.wallet.faith).toBe(0);
    expect(countActiveUnconsecratedGraves(c1.state.graves)).toBe(0);
    state = c1.state;

    // Double consecration rejected (both Faith and Relic)
    expect(consecrateGrave(state, z1Plots[0]!.plotId, 'relic').ok).toBe(false);
    expect(consecrateGrave(state, z1Plots[0]!.plotId, 'faith').ok).toBe(false);

    // Burial #2 unconsecrated, then consecrated with Relic
    const b2 = performFuneral(state, z1Plots[1]!, {
      plotTier: 1,
      useRelic: false,
      rng: () => 0.5,
    });
    expect(b2.ok).toBe(true);
    if (!b2.ok) return;
    state = b2.state;
    expect(countActiveUnconsecratedGraves(state.graves)).toBe(1);

    const c2 = consecrateGrave(state, z1Plots[1]!.plotId, 'relic');
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    expect(c2.faithSpent).toBe(0);
    expect(c2.relicsSpent).toBe(1);
    expect(c2.state.wallet.relics).toBe(1);
    expect(countActiveUnconsecratedGraves(c2.state.graves)).toBe(0);
    state = c2.state;

    // Burial #3 consecrated immediately via useRelic=true
    const b3 = performFuneral(state, z1Plots[2]!, {
      plotTier: 1,
      useRelic: true,
      rng: () => 0.2,
    });
    expect(b3.ok).toBe(true);
    if (!b3.ok) return;
    expect(b3.relicsSpent).toBe(1);
    expect(b3.grave.consecrated).toBe(true);
    expect(b3.state.wallet.relics).toBe(0);
    expect(countActiveUnconsecratedGraves(b3.state.graves)).toBe(0);
  });

  it('simulates multi-day progression across all 100 real plots, unlocking Zones 2-5 at burials 10, 25, 45, and 70, and waiving mandatory funeral at 100/100', () => {
    expect(map.plots).toHaveLength(TOTAL_PLOTS);

    // Deterministic order: Zone 1 -> 2 -> 3 -> 4 -> 5
    const orderedPlots: PlotPlacement[] = [
      ...zonePlots(1),
      ...zonePlots(2),
      ...zonePlots(3),
      ...zonePlots(4),
      ...zonePlots(5),
    ];
    expect(orderedPlots).toHaveLength(100);

    let state = createInitialDayState();
    const unlockMilestones: Array<{ burialCount: number; unlockedZone: ZoneId }> = [];

    for (let i = 0; i < orderedPlots.length; i++) {
      const plot = orderedPlots[i]!;

      // If Dusk is reached, end the day and advance to Dawn
      const attempt = performFuneral(state, plot, {
        plotTier: 1,
        useRelic: false,
        rng: () => (i % 10) / 10,
      });

      let result = attempt;
      if (!result.ok) {
        expect(canStartNight(state.funeralsDoneToday, state.graves.size)).toBe(true);
        const nextDay = startNextDay(state.dayNumber, state.nightsSurvived, state.graves.size);
        expect(nextDay.canStartNight).toBe(false);
        state = {
          ...state,
          dayNumber: nextDay.dayNumber,
          nightsSurvived: nextDay.nightsSurvived,
          clockHours: nextDay.clockHours,
          funeralsDoneToday: nextDay.funeralsDoneToday,
        };
        result = performFuneral(state, plot, {
          plotTier: 1,
          useRelic: false,
          rng: () => (i % 10) / 10,
        });
      }

      expect(result.ok).toBe(true);
      if (!result.ok) return;

      state = result.state;
      if (result.unlockedNewZone !== null) {
        unlockMilestones.push({
          burialCount: state.graves.size,
          unlockedZone: result.unlockedNewZone,
        });
      }
    }

    // Exact Zone unlock milestones: 10, 25, 45, 70
    expect(unlockMilestones).toEqual([
      { burialCount: 10, unlockedZone: 2 },
      { burialCount: 25, unlockedZone: 3 },
      { burialCount: 45, unlockedZone: 4 },
      { burialCount: 70, unlockedZone: 5 },
    ]);

    expect(state.unlockedZone).toBe(5);
    expect(state.graves.size).toBe(100);
    expect(countZoneFilledPlots(state.graves, 1)).toBe(10);
    expect(countZoneFilledPlots(state.graves, 2)).toBe(15);
    expect(countZoneFilledPlots(state.graves, 3)).toBe(20);
    expect(countZoneFilledPlots(state.graves, 4)).toBe(25);
    expect(countZoneFilledPlots(state.graves, 5)).toBe(30);

    for (const z of [1, 2, 3, 4, 5] as const) {
      expect(countRemainingPlotsInZone(state.graves, z)).toBe(0);
    }

    // Verify Faith consecration works on a grave from every zone (35/45/55/65/75)
    expect(state.wallet.faith).toBeGreaterThanOrEqual(35 + 45 + 55 + 65 + 75);
    let consecState = state;
    const expectedFaithCosts: Record<ZoneId, number> = {
      1: 35,
      2: 45,
      3: 55,
      4: 65,
      5: 75,
    };
    for (const z of [1, 2, 3, 4, 5] as const) {
      const samplePlot = zonePlots(z)[0]!;
      const res = consecrateGrave(consecState, samplePlot.plotId, 'faith');
      expect(res.ok).toBe(true);
      if (!res.ok) return;
      expect(res.faithSpent).toBe(expectedFaithCosts[z]);
      consecState = res.state;
    }
    expect(countActiveUnconsecratedGraves(consecState.graves)).toBe(95);

    // Advance to next day at 100/100 filled plots -> canStartNight is immediately true!
    const nextDayAt100 = startNextDay(
      state.dayNumber,
      state.nightsSurvived,
      state.graves.size,
    );
    expect(nextDayAt100.funeralsDoneToday).toBe(0);
    expect(nextDayAt100.canStartNight).toBe(true);
    expect(canStartNight(0, state.graves.size)).toBe(true);
  });
});

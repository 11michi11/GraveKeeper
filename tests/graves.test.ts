import { createEmptyDefenseInventory } from '../src/game/core/defenses';
import { describe, expect, it } from 'vitest';
import {
  createGraveyardMap,
  DEFENSES,
  TOTAL_PLOTS,
  type PlotPlacement,
  type ZoneId,
} from '../src/data';
import { canStartNight, isDuskReached, startNextDay } from '../src/game/core/dayLoop';
import {
  canPlaceDefenseAt,
  consecrateGrave,
  countActiveUnconsecratedGraves,
  countRemainingPlotsInZone,
  countZoneFilledPlots,
  createInitialDayState,
  defenseTileKey,
  performFuneral,
  placeDefense,
  rollZoneZombieArchetype,
  type DaySimulationState,
} from '../src/game/core/graves';

describe('graves, zone progression, archetype rolling, consecration, and defense placement', () => {
  const map = createGraveyardMap();
  const zonePlots = (zoneId: ZoneId): PlotPlacement[] =>
    map.plots.filter((p) => p.zoneId === zoneId);

  it('starts with empty defense inventory and no placed defenses', () => {
    const initial = createInitialDayState();
    expect(initial.defenseInventory).toEqual(createEmptyDefenseInventory());
    expect(initial.placedDefenses.size).toBe(0);
  });

  it('rolls zombie archetypes matching Zone 1-5 weights and never rolls Dread Brute in Zone 1', () => {
    expect(rollZoneZombieArchetype(1, () => 0)).toBe('shambler');
    expect(rollZoneZombieArchetype(1, () => 0.6499)).toBe('shambler');
    expect(rollZoneZombieArchetype(1, () => 0.65)).toBe('ghoul');
    expect(rollZoneZombieArchetype(1, () => 0.8999)).toBe('ghoul');
    expect(rollZoneZombieArchetype(1, () => 0.9)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(1, () => 0.999999)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(1, () => 1.0)).toBe('blight_spitter');

    expect(rollZoneZombieArchetype(2, () => 0.449)).toBe('shambler');
    expect(rollZoneZombieArchetype(2, () => 0.45)).toBe('ghoul');
    expect(rollZoneZombieArchetype(2, () => 0.75)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(2, () => 0.93)).toBe('dread_brute');

    expect(rollZoneZombieArchetype(3, () => 0.299)).toBe('shambler');
    expect(rollZoneZombieArchetype(3, () => 0.3)).toBe('ghoul');
    expect(rollZoneZombieArchetype(3, () => 0.58)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(3, () => 0.83)).toBe('dread_brute');

    expect(rollZoneZombieArchetype(4, () => 0.199)).toBe('shambler');
    expect(rollZoneZombieArchetype(4, () => 0.2)).toBe('ghoul');
    expect(rollZoneZombieArchetype(4, () => 0.45)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(4, () => 0.75)).toBe('dread_brute');

    expect(rollZoneZombieArchetype(5, () => 0.149)).toBe('shambler');
    expect(rollZoneZombieArchetype(5, () => 0.15)).toBe('ghoul');
    expect(rollZoneZombieArchetype(5, () => 0.4)).toBe('blight_spitter');
    expect(rollZoneZombieArchetype(5, () => 0.68)).toBe('dread_brute');
  });

  it('rejects locked zones, occupied plots, locked plot tiers, insufficient daylight, and insufficient upfront Gold/Faith', () => {
    const initial = createInitialDayState();
    const z1Plots = zonePlots(1);
    const z2Plots = zonePlots(2);

    // Locked zone
    expect(
      performFuneral(initial, z2Plots[0]!, { plotTier: 1, consecrationMethod: 'none' }).ok,
    ).toBe(false);

    // Locked plot tier (Tier 2 requires Zone 2)
    const richState: DaySimulationState = {
      ...initial,
      wallet: { gold: 500, faith: 100, relics: 2 },
    };
    expect(
      performFuneral(richState, z1Plots[0]!, { plotTier: 2, consecrationMethod: 'none' }).ok,
    ).toBe(false);

    // Upfront Faith check: 25 + 15 reward = 40 >= 35, MUST FAIL!
    const shortFaithState: DaySimulationState = {
      ...initial,
      wallet: { gold: 0, faith: 25, relics: 0 },
    };
    expect(
      performFuneral(shortFaithState, z1Plots[0]!, { plotTier: 1, consecrationMethod: 'faith' }).ok,
    ).toBe(false);

    // Valid burial #1 with none
    const ok1 = performFuneral(initial, z1Plots[0]!, {
      plotTier: 1,
      consecrationMethod: 'none',
      rng: () => 0.1,
    });
    expect(ok1.ok).toBe(true);
    if (!ok1.ok) return;
    expect(initial.graves.size).toBe(0);
    expect(ok1.state.graves.size).toBe(1);
    expect(ok1.faithSpent).toBe(0);
    expect(ok1.duskNewlyReached).toBe(false);

    // Occupied plot rejection
    expect(
      performFuneral(ok1.state, z1Plots[0]!, { plotTier: 1, consecrationMethod: 'none' }).ok,
    ).toBe(false);

    // Burials #2 (12:00->16:00) and #3 (16:00->20:00 -> Dusk!)
    const ok2 = performFuneral(ok1.state, z1Plots[1]!, {
      plotTier: 1,
      consecrationMethod: 'none',
      rng: () => 0.7,
    });
    expect(ok2.ok).toBe(true);
    if (!ok2.ok) return;
    expect(ok2.state.clockHours).toBe(16);
    expect(ok2.duskNewlyReached).toBe(false);

    const ok3 = performFuneral(ok2.state, z1Plots[2]!, {
      plotTier: 1,
      consecrationMethod: 'none',
      rng: () => 0.95,
    });
    expect(ok3.ok).toBe(true);
    if (!ok3.ok) return;
    expect(ok3.state.clockHours).toBe(20);
    expect(ok3.duskNewlyReached).toBe(true);
    expect(isDuskReached(ok3.state.clockHours, ok3.durationHours)).toBe(true);

    // Burial #4 at 20:00 with 4h spade rejected (24:00 > 22:00)
    expect(
      performFuneral(ok3.state, z1Plots[3]!, { plotTier: 1, consecrationMethod: 'none' }).ok,
    ).toBe(false);

    // effectiveUnlockedZone override allows higher plot tiers during QA / dev overrides
    const qaRes = performFuneral(
      { ...initial, wallet: { gold: 100, faith: 0, relics: 0 } },
      z1Plots[0]!,
      { plotTier: 2, consecrationMethod: 'none', effectiveUnlockedZone: 5, rng: () => 0.1 },
    );
    expect(qaRes.ok).toBe(true);
    if (!qaRes.ok) return;
    expect(qaRes.grave.plotTier).toBe(2);
    expect(qaRes.goldSpent).toBe(25);
  });

  it('supports consecrationMethod faith, relic, and none directly during performFuneral', () => {
    const z1Plots = zonePlots(1);
    let state: DaySimulationState = {
      ...createInitialDayState(),
      wallet: { gold: 0, faith: 35, relics: 1 },
    };

    const faithBurial = performFuneral(state, z1Plots[0]!, {
      plotTier: 1,
      consecrationMethod: 'faith',
      rng: () => 0.1,
    });
    expect(faithBurial.ok).toBe(true);
    if (!faithBurial.ok) return;
    expect(faithBurial.grave.consecrated).toBe(true);
    expect(faithBurial.faithSpent).toBe(35);
    expect(faithBurial.faithEarned).toBe(15);
    expect(faithBurial.relicsSpent).toBe(0);
    expect(faithBurial.state.wallet.faith).toBe(15);
    state = faithBurial.state;

    const relicBurial = performFuneral(state, z1Plots[1]!, {
      plotTier: 1,
      consecrationMethod: 'relic',
      rng: () => 0.2,
    });
    expect(relicBurial.ok).toBe(true);
    if (!relicBurial.ok) return;
    expect(relicBurial.grave.consecrated).toBe(true);
    expect(relicBurial.faithSpent).toBe(0);
    expect(relicBurial.relicsSpent).toBe(1);
    expect(relicBurial.state.wallet.relics).toBe(0);
    expect(countActiveUnconsecratedGraves(relicBurial.state.graves)).toBe(0);
  });

  it('records the rare spade on the grave; gilded_shovel bonus (+20% payout, -0.5h)', () => {
    const z1Plots = zonePlots(1);

    const withBlessed: DaySimulationState = {
      ...createInitialDayState(),
      equippedRareTool: 'blessed_spade',
    };
    const resBlessed = performFuneral(withBlessed, z1Plots[0]!, {
      plotTier: 1,
      consecrationMethod: 'none',
      rng: () => 0.1,
    });
    expect(resBlessed.ok).toBe(true);
    if (!resBlessed.ok) return;
    expect(resBlessed.durationHours).toBe(3.5);
    expect(resBlessed.grave.rareToolId).toBe('blessed_spade');
    expect(resBlessed.goldEarned).toBe(30);
    expect(resBlessed.faithEarned).toBe(15);

    const withGilded: DaySimulationState = {
      ...createInitialDayState(),
      equippedRareTool: 'gilded_shovel',
    };
    const resGilded = performFuneral(withGilded, z1Plots[0]!, {
      plotTier: 1,
      consecrationMethod: 'none',
      rng: () => 0.1,
    });
    expect(resGilded.ok).toBe(true);
    if (!resGilded.ok) return;
    expect(resGilded.durationHours).toBe(3);
    expect(resGilded.grave.rareToolId).toBe('gilded_shovel');
    expect(resGilded.goldEarned).toBe(36);
    expect(resGilded.faithEarned).toBe(18);
  });

  it('supports post-burial consecration with Faith and Relic and rejects double-consecration', () => {
    const z1Plots = zonePlots(1);
    let state: DaySimulationState = {
      ...createInitialDayState(),
      wallet: { gold: 0, faith: 20, relics: 1 },
    };

    expect(consecrateGrave(state, z1Plots[0]!.plotId, 'faith').ok).toBe(false);

    const b1 = performFuneral(state, z1Plots[0]!, {
      plotTier: 1,
      consecrationMethod: 'none',
      rng: () => 0.1,
    });
    expect(b1.ok).toBe(true);
    if (!b1.ok) return;
    state = b1.state;
    expect(countActiveUnconsecratedGraves(state.graves)).toBe(1);

    const c1 = consecrateGrave(state, z1Plots[0]!.plotId, 'faith');
    expect(c1.ok).toBe(true);
    if (!c1.ok) return;
    expect(c1.faithSpent).toBe(35);
    expect(c1.grave.consecrated).toBe(true);
    expect(c1.state.wallet.faith).toBe(0);
    state = c1.state;

    expect(consecrateGrave(state, z1Plots[0]!.plotId, 'relic').ok).toBe(false);
    expect(consecrateGrave(state, z1Plots[0]!.plotId, 'faith').ok).toBe(false);

    const b2 = performFuneral(state, z1Plots[1]!, {
      plotTier: 1,
      consecrationMethod: 'none',
      rng: () => 0.5,
    });
    expect(b2.ok).toBe(true);
    if (!b2.ok) return;
    state = b2.state;

    const c2 = consecrateGrave(state, z1Plots[1]!.plotId, 'relic');
    expect(c2.ok).toBe(true);
    if (!c2.ok) return;
    expect(c2.relicsSpent).toBe(1);
    expect(c2.state.wallet.relics).toBe(0);
    expect(countActiveUnconsecratedGraves(c2.state.graves)).toBe(0);
  });

  it('validates and places defenses strictly on unlocked unoccupied ALLEY tiles with upfront inventory', () => {
    const z1Alley = map.tiles.find((t) => t.type === 'ALLEY' && t.zoneId === 1)!;
    const z2Alley = map.tiles.find((t) => t.type === 'ALLEY' && t.zoneId === 2)!;
    const wallTile = map.tiles.find((t) => t.type === 'WALL')!;
    const plotTile = map.tiles.find((t) => t.type === 'PLOT')!;
    const chapelFloorTile = map.tiles.find((t) => t.type === 'CHAPEL_FLOOR')!;

    expect(z1Alley).toBeDefined();
    expect(z2Alley).toBeDefined();

    // 0 stock fails
    const emptyState = createInitialDayState();
    expect(canPlaceDefenseAt(emptyState, map, z1Alley.x, z1Alley.y, 'iron_spikes').ok).toBe(false);
    expect(placeDefense(emptyState, map, z1Alley.x, z1Alley.y, 'iron_spikes').ok).toBe(false);

    const stockedState: DaySimulationState = {
      ...emptyState,
      defenseInventory: { iron_spikes: [2, 0, 0, 0, 0], lantern_post: [1, 0, 0, 0, 0] },
    };

    // Invalid tile types
    expect(canPlaceDefenseAt(stockedState, map, wallTile.x, wallTile.y, 'iron_spikes').ok).toBe(
      false,
    );
    expect(canPlaceDefenseAt(stockedState, map, plotTile.x, plotTile.y, 'iron_spikes').ok).toBe(
      false,
    );
    expect(
      canPlaceDefenseAt(stockedState, map, chapelFloorTile.x, chapelFloorTile.y, 'iron_spikes').ok,
    ).toBe(false);

    // Locked zone fails unless explicitly unlocked via unlockedZones override
    expect(canPlaceDefenseAt(stockedState, map, z2Alley.x, z2Alley.y, 'iron_spikes').ok).toBe(
      false,
    );
    const unlockedOverride = new Set<ZoneId>([1, 2]);
    expect(
      canPlaceDefenseAt(stockedState, map, z2Alley.x, z2Alley.y, 'iron_spikes', unlockedOverride)
        .ok,
    ).toBe(true);

    // Valid placement on unlocked Zone 1 ALLEY succeeds & decrements inventory
    const placed1 = placeDefense(stockedState, map, z1Alley.x, z1Alley.y, 'iron_spikes');
    expect(placed1.ok).toBe(true);
    if (!placed1.ok) return;

    // Original state unchanged (immutable)
    expect(stockedState.defenseInventory.iron_spikes).toEqual([2, 0, 0, 0, 0]);
    expect(stockedState.placedDefenses.size).toBe(0);

    expect(placed1.state.defenseInventory.iron_spikes).toEqual([1, 0, 0, 0, 0]);
    expect(placed1.defense).toEqual({
      key: defenseTileKey(z1Alley.x, z1Alley.y),
      tileX: z1Alley.x,
      tileY: z1Alley.y,
      type: 'iron_spikes',
      level: 1,
      durability: DEFENSES.iron_spikes.baseDurability,
      maxDurability: DEFENSES.iron_spikes.baseDurability,
    });

    // Occupied ALLEY fails
    expect(
      placeDefense(placed1.state, map, z1Alley.x, z1Alley.y, 'lantern_post').ok,
    ).toBe(false);
  });

  it('simulates multi-day progression across all 100 real plots, unlocking Zones 2-5 at burials 10, 25, 45, and 70, and waiving mandatory funeral at 100/100', () => {
    expect(map.plots).toHaveLength(TOTAL_PLOTS);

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
      let result = performFuneral(state, plot, {
        plotTier: 1,
        consecrationMethod: 'none',
        rng: () => (i % 10) / 10,
      });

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
          consecrationMethod: 'none',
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

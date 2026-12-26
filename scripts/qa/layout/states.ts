/** Every dialog and HUD situation to check. A new dialog or HUD state is one entry here. */
import { createInitialHudSnapshot, type ActiveDialog, type HudSnapshot } from '../../../src/bridge';
import {
  PLOT_TIERS,
  SKILLS,
  ZONES,
  ZOMBIE_ARCHETYPES,
  type PlotTier,
  type ShopAction,
  type ZoneId,
} from '../../../src/data';
import { collectRareItem } from '../../../src/game/core/gear';
import { createInitialDayState, type DaySimulationState } from '../../../src/game/core/graves';
import { applyShopAction } from '../../../src/game/core/shop';

type Dialog = Exclude<ActiveDialog, null>;

const zoneName = (id: ZoneId) => `Zone ${id}: ${ZONES[id - 1]!.name}`;

// Built with the real shop rules, so the sample runs stay possible ones.
function buy(run: DaySimulationState, ...actions: ShopAction[]): DaySimulationState {
  return actions.reduce((state, action) => {
    const result = applyShopAction({ ...state, wallet: { gold: 99999, faith: 99999, relics: 9 } }, action, 5);
    if (!result.ok) throw new Error(`Sample run: ${action.kind}: ${result.reason}`);
    return result.state;
  }, run);
}

const poorRun = (): DaySimulationState => ({
  ...createInitialDayState(),
  wallet: { gold: 0, faith: 0, relics: 0 },
});

/** Everything owned: many guns, rare spades, all instant and some aimed skills, long numbers. */
function richRun(): DaySimulationState {
  let run = createInitialDayState();
  for (const item of [
    'blessed_spade',
    'gilded_shovel',
    'relic_shovel',
    'pallbearer_spade',
    'saints_spade',
    'silver_revolver',
    'silver_revolver',
    'hellfire_blunderbuss',
    'hellfire_blunderbuss',
    'sanctified_crossbow',
  ] as const) {
    run = collectRareItem(run, item);
  }
  run = buy(
    run,
    { kind: 'buy_weapon', weaponId: 'blunderbuss' },
    { kind: 'buy_weapon', weaponId: 'crossbow' },
    { kind: 'upgrade_item', item: { kind: 'gun', gunId: 3 } },
    { kind: 'upgrade_item', item: { kind: 'gun', gunId: 3 } },
    { kind: 'improve_skill', skillId: 'shovel_sweep' },
    { kind: 'improve_skill', skillId: 'gravebreaker_shot' },
    { kind: 'improve_skill', skillId: 'sanctuary_ward' },
    { kind: 'improve_skill', skillId: 'hallowed_chains' },
    { kind: 'improve_skill', skillId: 'hallowed_chains' },
    { kind: 'unlock_sacrificial_altar' },
  );
  return {
    ...run,
    equippedGunId: 3,
    equippedRareTool: 'saints_spade',
    potions: { hp: 12, mana: 10 },
    // Mixed levels; the best lantern is below the shop's, so its upgrade shows a price.
    defenseInventory: { iron_spikes: [3, 2, 4, 3, 2], lantern_post: [5, 3, 4, 0, 0] },
    maxManaLevel: 5,
    wallet: { gold: 12345, faith: 4567, relics: 27 },
  };
}

function funeral(unlockedZone: ZoneId, patch: Partial<Extract<Dialog, { kind: 'funeral' }>> = {}): Dialog {
  return {
    kind: 'funeral',
    plotId: 'qa',
    tileX: 1,
    tileY: 1,
    zoneId: unlockedZone,
    zoneName: zoneName(unlockedZone),
    clockHours: 8,
    durationHours: 3.5,
    nextClockHours: 11.5,
    canFitDaylight: true,
    gold: 100,
    faith: 200,
    relics: 2,
    consecrateFaithCost: ZONES[unlockedZone - 1]!.consecrateFaithCost,
    unlockedZone,
    goldReward: ZONES[unlockedZone - 1]!.funeralGoldReward,
    faithReward: ZONES[unlockedZone - 1]!.funeralFaithReward,
    tiers: ([1, 2, 3, 4, 5] as PlotTier[]).map((tier) => ({
      tier,
      name: PLOT_TIERS[tier].name,
      goldCost: PLOT_TIERS[tier].goldCost,
      unlockZone: PLOT_TIERS[tier].unlockZone,
      weakeningLabel: PLOT_TIERS[tier].weakeningLabel,
      isUnlocked: PLOT_TIERS[tier].unlockZone <= unlockedZone,
      canAfford: PLOT_TIERS[tier].goldCost <= 100,
    })),
    ...patch,
  };
}

const STATIONS = [
  ['blacksmith', 'Blacksmith'],
  ['weapons_master', 'Weapons Master'],
  ['chapel_altar', 'Chapel Altar'],
  ['sacrificial_altar', 'Sacrificial Altar'],
] as const;

/** A small run for the Blacksmith actions: Zone 2, two guns, supplies and a rare spade in use. */
export function blacksmithSample(): Extract<Dialog, { kind: 'station' }> {
  const run = buy(
    { ...collectRareItem(createInitialDayState(), 'blessed_spade') },
    { kind: 'buy_weapon', weaponId: 'blunderbuss' },
  );
  return {
    kind: 'station',
    stationId: 'blacksmith',
    title: 'Blacksmith',
    unlockedZone: 2,
    run: {
      ...run,
      equippedRareTool: 'blessed_spade',
      potions: { hp: 2, mana: 0 },
      defenseInventory: { iron_spikes: [2, 0, 0, 0, 0], lantern_post: [0, 0, 0, 0, 0] },
      wallet: { gold: 1000, faith: 0, relics: 0 },
    },
  };
}

export function dialogStates(): Record<string, Dialog> {
  const rich = richRun();
  const stations = STATIONS.flatMap(([stationId, title]) =>
    [
      [`${stationId}-poor`, poorRun(), 1],
      [`${stationId}-rich`, rich, 5],
    ].map(([name, run, unlockedZone]) => [
      name,
      { kind: 'station', stationId, title, run, unlockedZone } as Dialog,
    ]),
  );
  const player = (run: DaySimulationState, canChange: boolean): Dialog => ({
    kind: 'player',
    run,
    unlockedZone: canChange && run !== rich ? 1 : 5,
    canChange,
  });
  return {
    'funeral-1-tier': funeral(1),
    'funeral-3-tiers': funeral(3),
    'funeral-5-tiers': funeral(5),
    'funeral-too-late': funeral(5, { canFitDaylight: false, clockHours: 20, nextClockHours: 23.5 }),
    'occupied-grave': {
      kind: 'occupiedGrave',
      plotId: 'qa',
      tileX: 1,
      tileY: 1,
      zoneId: 5,
      zoneName: zoneName(5),
      plotTier: 5,
      plotTierName: PLOT_TIERS[5].name,
      zombieArchetype: 'blight_spitter',
      zombieName: ZOMBIE_ARCHETYPES.blight_spitter.name,
      consecrated: false,
      faithCost: ZONES[4]!.consecrateFaithCost,
      faith: 999,
      relics: 1,
    },
    'locked-gate': {
      kind: 'tilePicker',
      tileX: 1,
      tileY: 1,
      tileType: 'GATE',
      title: 'Locked Gate — Zone 5',
      subtitle: ZONES[4]!.name,
      actionMode: 'locked_gate',
      detailLines: [`Fill 30 more plots in ${zoneName(4)} to unlock ${ZONES[4]!.name}.`],
    },
    'chapel-bell': {
      kind: 'tilePicker',
      tileX: 1,
      tileY: 1,
      tileType: 'STATION',
      title: 'Chapel Bell',
      subtitle: 'Ring the Chapel Bell to summon nightfall and face the risen dead.',
      actionMode: 'chapel_bell',
      canStartNight: false,
      detailLines: ['100 unconsecrated graves will rise at night.'],
    },
    ...Object.fromEntries(stations),
    // Longest spade name, last levels, closed next levels and no money.
    'blacksmith-late': {
      ...blacksmithSample(),
      run: {
        ...blacksmithSample().run,
        funeralToolLevel: 4,
        equippedRareTool: null,
        guns: [...blacksmithSample().run.guns, { id: 3, weaponId: 'revolver', level: 5 }],
        wallet: { gold: 0, faith: 0, relics: 0 },
      },
    },
    'keeper-day-new-run': player(createInitialDayState(), true),
    'keeper-day-rich': player(rich, true),
    'keeper-night-new-run': player(createInitialDayState(), false),
    'keeper-night-rich': player(rich, false),
    pause: { kind: 'pause' },
    settings: { kind: 'settings' },
    'game-over': {
      kind: 'gameOver',
      nightsSurvived: 128,
      isNewBest: true,
      totalFunerals: 1000,
      gravesConsecrated: 100,
      zombiesSlain: 12345,
      zonesUnlocked: 5,
    },
  };
}

export function hudStates(): Record<string, Partial<HudSnapshot>> {
  const long: Partial<HudSnapshot> = {
    dayNumber: 128,
    nightsSurvived: 127,
    currentAreaName: ZONES.map((zone) => zoneName(zone.id)).sort((a, b) => b.length - a.length)[0]!,
    gold: 99999,
    faith: 99999,
    relics: 999,
    potions: { hp: 99, mana: 99 },
    defenseInventory: { iron_spikes: 99, lantern_post: 99 },
    fps: 144,
    hasUnseenGear: true,
    canStartNight: true,
    isDusk: true,
    clockHours: 20,
  };
  const slot = (slotIndex: 0 | 1 | 2 | 3, id: keyof typeof SKILLS) => ({
    slotIndex,
    skillId: id,
    name: SKILLS[id].name,
    cooldownRemainingSec: slotIndex,
    cooldownTotalSec: 4,
    manaCost: SKILLS[id].manaCost,
    isReady: slotIndex === 0,
    isTargeting: false,
  });
  const emptySlot = (slotIndex: 0 | 1 | 2 | 3) => ({
    slotIndex,
    skillId: null,
    name: null,
    cooldownRemainingSec: 0,
    cooldownTotalSec: 0,
    manaCost: 0,
    isReady: false,
    isTargeting: false,
  });
  const night: Partial<HudSnapshot> = { phase: 'night', zombiesRemaining: 10, potions: { hp: 1, mana: 1 } };
  const targeting: Partial<HudSnapshot> = {
    ...long,
    phase: 'night',
    zombiesRemaining: 100,
    targetingSkillId: 'hallowed_chains',
    skillSlots: [
      { ...slot(0, 'shovel_sweep'), isReady: true },
      { ...slot(1, 'hallowed_chains'), cooldownRemainingSec: 0, isReady: true, isTargeting: true },
      slot(2, 'consecrated_bolt'),
      slot(3, 'divine_judgment'),
    ],
  };
  return {
    'hud-day': {},
    'hud-targeting': targeting,
    'hud-targeting-third': {
      ...targeting,
      targetingSkillId: 'consecrated_bolt',
      skillSlots: [
        slot(0, 'shovel_sweep'),
        slot(1, 'hallowed_chains'),
        { ...slot(2, 'consecrated_bolt'), cooldownRemainingSec: 0, isReady: true, isTargeting: true },
        slot(3, 'divine_judgment'),
      ],
    },
    'hud-day-long': long,
    'hud-build-spikes': { ...long, activeBuildDefense: 'iron_spikes' },
    'hud-build-lantern': { ...long, activeBuildDefense: 'lantern_post' },
    'hud-night': night,
    'hud-night-some-skills': {
      ...night,
      skillSlots: [
        emptySlot(0),
        slot(1, 'hallowed_chains'),
        emptySlot(2),
        slot(3, 'divine_judgment'),
      ],
    },
    'hud-night-no-skills': {
      ...night,
      skillSlots: [emptySlot(0), emptySlot(1), emptySlot(2), emptySlot(3)],
    },
    'hud-night-long': {
      ...long,
      phase: 'night',
      zombiesRemaining: 100,
      hp: 100,
      shieldHp: 53,
      mana: 185,
      maxMana: 185,
      skillSlots: [
        slot(0, 'gravebreaker_shot'),
        slot(1, 'hallowed_chains'),
        slot(2, 'consecrated_bolt'),
        slot(3, 'divine_judgment'),
      ],
    },
  };
}

export const baseHud = createInitialHudSnapshot;

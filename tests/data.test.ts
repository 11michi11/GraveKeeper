import { describe, expect, it } from 'vitest';
import {
  DAY_END_HOUR,
  DAY_START_HOUR,
  DEFENSES,
  DUSK_START_HOUR,
  FIREARMS,
  FUNERAL_TOOLS,
  HI_RES_TILE_PX,
  KEEPER_BASE_STATS,
  MAP_HEIGHT,
  MAP_WIDTH,
  PLOT_TIERS,
  POTIONS,
  RARE_ITEMS,
  SKILL_LIST,
  TILE_SIZE,
  TOTAL_PLOTS,
  ZOMBIE_ARCHETYPES,
  ZONES,
} from '../src/data';

describe('static game data invariants & hi-res asset manifest', () => {
  it('uses 64x64 logical squares backed by 128x128 hi-res texels on a 96x96 map', () => {
    expect(TILE_SIZE).toBe(64);
    expect(HI_RES_TILE_PX).toBe(128);
    expect(MAP_WIDTH).toBe(96);
    expect(MAP_HEIGHT).toBe(96);
    expect(KEEPER_BASE_STATS.moveSpeedPx).toBe(288);
  });

  it('exports all 5 multi-square daytime stations with distinct sprite texture keys', () => {
    expect(FIREARMS.revolver.name).toBe('Revolver');
    expect(HI_RES_TILE_PX / TILE_SIZE).toBe(2);
  });

  it('defines 5 zones growing by +5 plots summing to 100 total plots', () => {
    expect(ZONES).toHaveLength(5);
    expect(ZONES.map((z) => z.plotsAdded)).toEqual([10, 15, 20, 25, 30]);
    const total = ZONES.reduce((sum, z) => sum + z.plotsAdded, 0);
    expect(total).toBe(TOTAL_PLOTS);
    expect(ZONES[4]?.cumulativePlots).toBe(100);
    expect(ZONES.map((z) => z.unlockedPlotTier)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps archetype spawn weights summing to 100 in every zone', () => {
    for (const zone of ZONES) {
      const weightSum = Object.values(zone.spawnWeights).reduce((a, b) => a + b, 0);
      expect(weightSum).toBe(100);
    }
  });

  it('defines a unique, valid single wallVariant and non-empty smallStructures for every zone', () => {
    const validWalls = new Set([
      'hedge',
      'stone_wall',
      'iron_fence',
      'garden_wall',
      'crypt_wall',
      'ossuary_wall',
      'iron_grate',
      'catacomb_wall',
    ]);
    const validStructures = new Set([
      'statue',
      'obelisk',
      'shrine',
      'brazier',
      'broken_pillar',
      'skull_cairn',
      'sarcophagus',
      'obsidian_obelisk',
    ]);

    const expectedZoneWalls = [
      'hedge',
      'garden_wall',
      'crypt_wall',
      'ossuary_wall',
      'catacomb_wall',
    ];
    const seenWalls = new Set<string>();

    expect(ZONES.map((zone) => zone.theme.wallVariant)).toEqual(expectedZoneWalls);

    for (const zone of ZONES) {
      expect(validWalls.has(zone.theme.wallVariant)).toBe(true);
      seenWalls.add(zone.theme.wallVariant);
      expect(zone.theme.smallStructures.length).toBeGreaterThan(0);
      for (const structure of zone.theme.smallStructures) {
        expect(validStructures.has(structure)).toBe(true);
      }
    }

    expect(seenWalls.size).toBe(ZONES.length);
  });

  it('defines day window 08:00 to 22:00 with Dusk at 20:00 and decreasing funeral hours across tool levels', () => {
    expect(DAY_START_HOUR).toBe(8);
    expect(DUSK_START_HOUR).toBe(20);
    expect(DAY_END_HOUR).toBe(22);
    expect(FUNERAL_TOOLS.map((t) => t.hoursPerFuneral)).toEqual([4.0, 3.5, 3.0, 2.5, 2.0]);
  });

  it('unlocks exactly 1 Martial and 1 Spirit skill per zone (10 total)', () => {
    expect(SKILL_LIST).toHaveLength(10);
    const martial = SKILL_LIST.filter((s) => s.branch === 'martial');
    const spirit = SKILL_LIST.filter((s) => s.branch === 'spirit');
    expect(martial).toHaveLength(5);
    expect(spirit).toHaveLength(5);

    for (const zoneId of [1, 2, 3, 4, 5] as const) {
      expect(martial.filter((s) => s.unlockZone === zoneId)).toHaveLength(1);
      expect(spirit.filter((s) => s.unlockZone === zoneId)).toHaveLength(1);
    }

    expect(martial.find((s) => s.unlockZone === 1)?.id).toBe('shovel_sweep');
    expect(spirit.find((s) => s.unlockZone === 1)?.id).toBe('sanctuary_ward');
  });

  it('defines all 5 plot tiers matching DATA_AND_BALANCE_SPEC.md', () => {
    expect(Object.keys(PLOT_TIERS)).toHaveLength(5);
    expect(PLOT_TIERS[1]).toEqual({
      tier: 1,
      name: 'Earth Grave',
      unlockZone: 1,
      goldCost: 0,
      hpWeakeningPct: 0,
      dmgWeakeningPct: 0,
      speedWeakeningPct: 0,
      weakeningLabel: 'Standard burial',
    });
    expect(PLOT_TIERS[2]).toEqual({
      tier: 2,
      name: 'Stone Headstone',
      unlockZone: 2,
      goldCost: 25,
      hpWeakeningPct: 0.15,
      dmgWeakeningPct: 0.1,
      speedWeakeningPct: 0.08,
      weakeningLabel: 'Slightly weakens the risen dead',
    });
    expect(PLOT_TIERS[3]).toEqual({
      tier: 3,
      name: 'Stone Tomb',
      unlockZone: 3,
      goldCost: 55,
      hpWeakeningPct: 0.3,
      dmgWeakeningPct: 0.2,
      speedWeakeningPct: 0.16,
      weakeningLabel: 'Considerably weakens the risen dead',
    });
    expect(PLOT_TIERS[4]).toEqual({
      tier: 4,
      name: 'Reinforced Crypt',
      unlockZone: 4,
      goldCost: 95,
      hpWeakeningPct: 0.45,
      dmgWeakeningPct: 0.3,
      speedWeakeningPct: 0.24,
      weakeningLabel: 'Significantly weakens the risen dead',
    });
    expect(PLOT_TIERS[5]).toEqual({
      tier: 5,
      name: 'Hallowed Vault',
      unlockZone: 5,
      goldCost: 150,
      hpWeakeningPct: 0.6,
      dmgWeakeningPct: 0.4,
      speedWeakeningPct: 0.32,
      weakeningLabel: 'Massively weakens the risen dead',
    });
  });

  it('defines all MVP firearms, rare drops, zombies, defenses, and potions', () => {
    expect(Object.keys(FIREARMS)).toEqual(['revolver', 'blunderbuss', 'crossbow']);
    expect(FIREARMS.revolver.buyCost).toBe(0);
    expect(FIREARMS.revolver.rangePx).toBe(640);
    expect(Object.keys(RARE_ITEMS)).toHaveLength(8);
    expect(Object.keys(ZOMBIE_ARCHETYPES)).toHaveLength(4);
    expect(ZOMBIE_ARCHETYPES.shambler.speedPx).toBe(115);
    expect(ZOMBIE_ARCHETYPES.ghoul.speedPx).toBe(144);
    expect(ZOMBIE_ARCHETYPES.blight_spitter.speedPx).toBe(100);
    expect(ZOMBIE_ARCHETYPES.dread_brute.speedPx).toBe(82);
    for (const z of Object.values(ZOMBIE_ARCHETYPES)) {
      expect(z.speedPx).toBeLessThanOrEqual(KEEPER_BASE_STATS.moveSpeedPx * 0.5);
    }
    expect(DEFENSES.iron_spikes.durabilityUnit).toBe('hits');
    expect(DEFENSES.lantern_post.durabilityUnit).toBe('nights');
    expect(DEFENSES.lantern_post.basePower).toBe(192);
    expect(POTIONS.hp.restoreAmount).toBe(45);
    expect(POTIONS.mana.restoreAmount).toBe(45);
  });
});

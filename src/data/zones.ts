import type {
  PlotTier,
  SmallStructureKind,
  WallVariant,
  ZombieArchetypeId,
  ZoneId,
} from './types';

export interface ZoneThemeConfig {
  wallVariant: WallVariant;
  smallStructures: readonly SmallStructureKind[];
}

export interface ZoneDefinition {
  id: ZoneId;
  name: string;
  plotsAdded: number;
  cumulativePlots: number;
  zombieHpMult: number;
  zombieDmgMult: number;
  funeralGoldReward: number;
  funeralFaithReward: number;
  consecrateFaithCost: number;
  unlockedPlotTier: PlotTier;
  spawnWeights: Record<ZombieArchetypeId, number>;
  theme: ZoneThemeConfig;
}

export const DAY_START_HOUR = 8;
export const DUSK_START_HOUR = 20;
export const DAY_END_HOUR = 22;
export const TOTAL_PLOTS = 100;

export const ZONES: readonly ZoneDefinition[] = [
  {
    id: 1,
    name: 'Old Parish Yard',
    plotsAdded: 10,
    cumulativePlots: 10,
    zombieHpMult: 1.0,
    zombieDmgMult: 1.0,
    funeralGoldReward: 30,
    funeralFaithReward: 15,
    consecrateFaithCost: 35,
    unlockedPlotTier: 1,
    spawnWeights: {
      shambler: 65,
      ghoul: 25,
      blight_spitter: 10,
      dread_brute: 0,
    },
    theme: {
      wallVariant: 'hedge',
      smallStructures: ['statue', 'obelisk'],
    },
  },
  {
    id: 2,
    name: 'East Orchard',
    plotsAdded: 15,
    cumulativePlots: 25,
    zombieHpMult: 1.2,
    zombieDmgMult: 1.1,
    funeralGoldReward: 40,
    funeralFaithReward: 20,
    consecrateFaithCost: 45,
    unlockedPlotTier: 2,
    spawnWeights: {
      shambler: 45,
      ghoul: 30,
      blight_spitter: 18,
      dread_brute: 7,
    },
    theme: {
      wallVariant: 'garden_wall',
      smallStructures: ['shrine', 'statue'],
    },
  },
  {
    id: 3,
    name: 'South Crypts',
    plotsAdded: 20,
    cumulativePlots: 45,
    zombieHpMult: 1.45,
    zombieDmgMult: 1.25,
    funeralGoldReward: 50,
    funeralFaithReward: 25,
    consecrateFaithCost: 55,
    unlockedPlotTier: 3,
    spawnWeights: {
      shambler: 30,
      ghoul: 28,
      blight_spitter: 25,
      dread_brute: 17,
    },
    theme: {
      wallVariant: 'crypt_wall',
      smallStructures: ['sarcophagus', 'broken_pillar', 'brazier'],
    },
  },
  {
    id: 4,
    name: 'West Ossuary',
    plotsAdded: 25,
    cumulativePlots: 70,
    zombieHpMult: 1.75,
    zombieDmgMult: 1.4,
    funeralGoldReward: 60,
    funeralFaithReward: 30,
    consecrateFaithCost: 65,
    unlockedPlotTier: 4,
    spawnWeights: {
      shambler: 20,
      ghoul: 25,
      blight_spitter: 30,
      dread_brute: 25,
    },
    theme: {
      wallVariant: 'ossuary_wall',
      smallStructures: ['skull_cairn', 'broken_pillar', 'brazier'],
    },
  },
  {
    id: 5,
    name: 'Outer Catacombs',
    plotsAdded: 30,
    cumulativePlots: 100,
    zombieHpMult: 2.1,
    zombieDmgMult: 1.6,
    funeralGoldReward: 70,
    funeralFaithReward: 35,
    consecrateFaithCost: 75,
    unlockedPlotTier: 5,
    spawnWeights: {
      shambler: 15,
      ghoul: 25,
      blight_spitter: 28,
      dread_brute: 32,
    },
    theme: {
      wallVariant: 'catacomb_wall',
      smallStructures: ['obsidian_obelisk', 'brazier', 'statue'],
    },
  },
] as const;

export function getZoneById(id: ZoneId): ZoneDefinition {
  const zone = ZONES[id - 1];
  if (!zone) {
    throw new Error(`Unknown zone id: ${id}`);
  }
  return zone;
}

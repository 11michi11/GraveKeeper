import type { SectionId, ZombieArchetypeId } from './types';

export interface SectionDefinition {
  id: SectionId;
  name: string;
  plotsAdded: number;
  cumulativePlots: number;
  zombieHpMult: number;
  zombieDmgMult: number;
  funeralGoldReward: number;
  funeralFaithReward: number;
  consecrateFaithCost: number;
  spawnWeights: Record<ZombieArchetypeId, number>;
}

export const DAY_START_HOUR = 8;
export const DAY_END_HOUR = 22;
export const TOTAL_PLOTS = 100;

export const SECTIONS: readonly SectionDefinition[] = [
  {
    id: 1,
    name: 'North Yard',
    plotsAdded: 10,
    cumulativePlots: 10,
    zombieHpMult: 1.0,
    zombieDmgMult: 1.0,
    funeralGoldReward: 30,
    funeralFaithReward: 15,
    consecrateFaithCost: 35,
    spawnWeights: {
      shambler: 65,
      ghoul: 25,
      blight_spitter: 10,
      dread_brute: 0,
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
    spawnWeights: {
      shambler: 45,
      ghoul: 30,
      blight_spitter: 18,
      dread_brute: 7,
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
    spawnWeights: {
      shambler: 30,
      ghoul: 28,
      blight_spitter: 25,
      dread_brute: 17,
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
    spawnWeights: {
      shambler: 20,
      ghoul: 25,
      blight_spitter: 30,
      dread_brute: 25,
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
    spawnWeights: {
      shambler: 15,
      ghoul: 25,
      blight_spitter: 28,
      dread_brute: 32,
    },
  },
] as const;

export function getSectionById(id: SectionId): SectionDefinition {
  const section = SECTIONS[id - 1];
  if (!section) {
    throw new Error(`Unknown section id: ${id}`);
  }
  return section;
}

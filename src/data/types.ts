export const TILE_SIZE = 64;
export const HI_RES_TILE_PX = 128;
export const MAP_WIDTH = 96;
export const MAP_HEIGHT = 96;

export type ZoneId = 1 | 2 | 3 | 4 | 5;

export type Phase = 'day' | 'night' | 'targeting';

export type LightingMood = 'day' | 'dusk' | 'night';

export type ScreenMode = 'title' | 'playing' | 'gameover';

export type FacingDirection = 'down' | 'left' | 'right' | 'up';

export type TileType =
  | 'VOID'
  | 'CHAPEL_FLOOR'
  | 'CHAPEL_BUILDING'
  | 'STATION'
  | 'ALLEY'
  | 'PLOT'
  | 'WALL'
  | 'GATE';

export type FloorKind = 'path' | 'dirt';

export type WallVariant =
  | 'hedge'
  | 'stone_wall'
  | 'iron_fence'
  | 'garden_wall'
  | 'crypt_wall'
  | 'ossuary_wall'
  | 'iron_grate'
  | 'catacomb_wall';

export type SmallStructureKind =
  | 'statue'
  | 'obelisk'
  | 'shrine'
  | 'brazier'
  | 'broken_pillar'
  | 'skull_cairn'
  | 'sarcophagus'
  | 'obsidian_obelisk';

export type FloorDecalKind =
  | 'skull'
  | 'bones'
  | 'fern'
  | 'weeds'
  | 'leaves'
  | 'crack'
  | 'pebbles'
  | 'moss';

export type StationId =
  | 'blacksmith'
  | 'weapons_master'
  | 'chapel_altar'
  | 'sacrificial_altar'
  | 'chapel_bell';

export type EnvPropKind = 'oak_tree' | 'cypress_tree' | 'boulder';

export type PlotTier = 1 | 2 | 3 | 4 | 5;

export type ConsecrationMethod = 'none' | 'faith' | 'relic';

export type FirearmId = 'revolver' | 'blunderbuss' | 'crossbow';

export type RareItemId =
  | 'blessed_spade'
  | 'gilded_shovel'
  | 'silver_revolver'
  | 'hellfire_blunderbuss'
  | 'sanctified_crossbow';

export type SkillBranch = 'martial' | 'spirit';

export type SkillTargeting = 'instant' | 'pause_line' | 'pause_aoe';

export type SkillId =
  | 'shovel_sweep'
  | 'evade_roll'
  | 'fan_volley'
  | 'gravebreaker_shot'
  | 'lead_tempest'
  | 'sanctuary_ward'
  | 'hallowed_chains'
  | 'consecrated_bolt'
  | 'lantern_flare'
  | 'divine_judgment';

export type ZombieArchetypeId = 'shambler' | 'ghoul' | 'blight_spitter' | 'dread_brute';

export type DefenseType = 'iron_spikes' | 'lantern_post';

export type PotionType = 'hp' | 'mana';

export interface Vec2 {
  x: number;
  y: number;
}

export interface TileCoord {
  x: number;
  y: number;
}

export interface InputState {
  move: Vec2;
  aim: Vec2;
  aimWorld: Vec2 | null;
  hasAimInput: boolean;
  isFiring: boolean;
  skillTriggers: [boolean, boolean, boolean, boolean];
  potionTriggers: { hp: boolean; mana: boolean };
  pauseTriggered: boolean;
  inputMode: 'desktop' | 'touch';
}

export interface GraveRecord {
  plotId: string;
  zoneId: ZoneId;
  plotTier: PlotTier;
  consecrated: boolean;
  archetypeId: ZombieArchetypeId;
  toolWeakeningPct: number;
}

export interface PlacedDefenseRecord {
  tileX: number;
  tileY: number;
  type: DefenseType;
  remainingDurability: number;
}

export interface RunSaveV1 {
  schemaVersion: 1;
  savedAtIso: string;
  phase: 'day' | 'night_start';
  dayNumber: number;
  nightsSurvived: number;
  clockHours: number;
  funeralsDoneToday: number;
  unlockedZone: ZoneId;
  sacrificialAltarUnlocked: boolean;
  resources: {
    gold: number;
    faith: number;
    relics: number;
  };
  potions: {
    hp: number;
    mana: number;
  };
  defenseInventory: {
    ironSpikes: number;
    lanternPosts: number;
  };
  keeper: {
    equippedFirearmId: FirearmId;
    equippedToolId: string;
    ownedFirearms: Record<string, { level: number }>;
    ownedRareItems: RareItemId[];
    funeralSpeedLevel: number;
    maxManaLevel: number;
    learnedSkills: Record<string, { level: number }>;
    skillLoadout: [SkillId | null, SkillId | null, SkillId | null, SkillId | null];
  };
  defenseUpgrades: {
    spikesDamageLv: number;
    spikesDurabilityLv: number;
    lanternRadiusLv: number;
    lanternDurabilityLv: number;
  };
  graves: GraveRecord[];
  placedDefenses: PlacedDefenseRecord[];
  runStats: {
    totalFunerals: number;
    gravesConsecrated: number;
    zombiesSlain: number;
  };
}

export interface RecordsV1 {
  schemaVersion: 1;
  bestNightsSurvived: number;
  totalRunsPlayed: number;
}

export interface SettingsV1 {
  schemaVersion: 1;
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  screenShakeEnabled: boolean;
}

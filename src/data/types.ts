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

export type RareToolId = 'blessed_spade' | 'gilded_shovel';

export type RareFirearmId = 'silver_revolver' | 'hellfire_blunderbuss' | 'sanctified_crossbow';

export type RareItemId = RareToolId | RareFirearmId;

/** Any gun the Keeper can hold; each one has its own upgrade level. */
export type WeaponId = FirearmId | RareFirearmId;

/** One gun the Keeper owns. Copies of the same gun have different ids and their own levels. */
export interface OwnedGun {
  readonly id: number;
  readonly weaponId: WeaponId;
  readonly level: number;
}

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

/** `power` is spike damage or lantern light radius. */
export type DefenseTrack = 'durability' | 'power';

export type PotionType = 'hp' | 'mana';

export type SkillSlotIndex = 0 | 1 | 2 | 3;

export type SkillLoadout = readonly [
  SkillId | null,
  SkillId | null,
  SkillId | null,
  SkillId | null,
];

/** Everything the player can do at the four daytime stations. */
export type ShopAction =
  | { readonly kind: 'buy_weapon'; readonly weaponId: FirearmId }
  | { readonly kind: 'upgrade_gun'; readonly gunId: number }
  | { readonly kind: 'sell_gun'; readonly gunId: number }
  | { readonly kind: 'upgrade_spade' }
  | { readonly kind: 'buy_potion'; readonly potionType: PotionType }
  | { readonly kind: 'buy_defense'; readonly defenseType: DefenseType }
  | {
      readonly kind: 'upgrade_defense';
      readonly defenseType: DefenseType;
      readonly track: DefenseTrack;
    }
  /** Learns the skill, or raises its level if it is already learned. */
  | { readonly kind: 'improve_skill'; readonly skillId: SkillId }
  | { readonly kind: 'upgrade_mana' }
  | { readonly kind: 'unlock_sacrificial_altar' }
  | { readonly kind: 'sacrifice_relics'; readonly count: number };

/** Everything the player can change on the Keeper Screen. */
export type GearAction =
  | { readonly kind: 'equip_gun'; readonly gunId: number }
  | { readonly kind: 'equip_rare_tool'; readonly itemId: RareToolId | null }
  | {
      readonly kind: 'place_skill';
      readonly slotIndex: SkillSlotIndex;
      readonly skillId: SkillId;
    };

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
    equippedGunId: number;
    equippedToolId: string;
    guns: OwnedGun[];
    ownedRareItems: RareItemId[];
    funeralSpeedLevel: number;
    maxManaLevel: number;
    learnedSkills: Record<string, { level: number }>;
    skillLoadout: SkillLoadout;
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

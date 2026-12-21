import type {
  ConsecrationMethod,
  DefenseType,
  LightingMood,
  Phase,
  PlotTier,
  PotionType,
  ScreenMode,
  SettingsV1,
  SkillId,
  StationId,
  TileType,
  ZombieArchetypeId,
  ZoneId,
} from '../data';

export interface SkillSlotHud {
  slotIndex: 0 | 1 | 2 | 3;
  skillId: SkillId | null;
  name: string | null;
  cooldownRemainingSec: number;
  cooldownTotalSec: number;
  manaCost: number;
  isReady: boolean;
  isTargeting: boolean;
}

export interface HudSnapshot {
  phase: Phase;
  lightingMood: LightingMood;
  devLightingOverride: LightingMood | null; // TEMPORARY QA
  devPerfRecording: boolean; // TEMPORARY QA
  devPerfReport: string | null; // TEMPORARY QA
  fps: number;
  dayNumber: number;
  nightsSurvived: number;
  clockHours: number;
  isDusk: boolean;
  funeralsDoneToday: number;
  unlockedZone: ZoneId;
  unlockedZones: readonly ZoneId[];
  currentAreaName: string;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  gold: number;
  faith: number;
  relics: number;
  potions: {
    hp: number;
    mana: number;
  };
  activeBuildDefense: DefenseType | null;
  defenseInventory: {
    iron_spikes: number;
    lantern_post: number;
  };
  zombiesRemaining: number;
  canStartNight: boolean;
  inputMode: 'desktop' | 'touch';
  skillSlots: [SkillSlotHud, SkillSlotHud, SkillSlotHud, SkillSlotHud];
}

export interface FuneralTierOption {
  tier: PlotTier;
  name: string;
  goldCost: number;
  unlockZone: ZoneId;
  weakeningLabel: string;
  isUnlocked: boolean;
  canAfford: boolean;
}

export type ActiveDialog =
  | {
      kind: 'funeral';
      plotId: string;
      tileX: number;
      tileY: number;
      zoneId: ZoneId;
      zoneName: string;
      clockHours: number;
      durationHours: number;
      nextClockHours: number;
      canFitDaylight: boolean;
      gold: number;
      faith: number;
      relics: number;
      consecrateFaithCost: number;
      unlockedZone: ZoneId;
      goldReward: number;
      faithReward: number;
      tiers: readonly FuneralTierOption[];
    }
  | {
      kind: 'occupiedGrave';
      plotId: string;
      tileX: number;
      tileY: number;
      zoneId: ZoneId;
      zoneName: string;
      plotTier: PlotTier;
      plotTierName: string;
      zombieArchetype: ZombieArchetypeId;
      zombieName: string;
      consecrated: boolean;
      faithCost: number;
      faith: number;
      relics: number;
    }
  | {
      kind: 'tilePicker';
      tileX: number;
      tileY: number;
      tileType: TileType;
      zoneId?: ZoneId;
      stationId?: StationId;
      plotId?: string;
      title: string;
      subtitle: string;
      detailLines?: readonly string[];
      actionMode?: 'chapel_bell' | 'station_preview' | 'locked_gate';
      canStartNight?: boolean;
    }
  | { kind: 'station'; stationId: StationId; title: string }
  | { kind: 'pause' }
  | { kind: 'settings' }
  | {
      kind: 'gameOver';
      nightsSurvived: number;
      isNewBest: boolean;
      totalFunerals: number;
      gravesConsecrated: number;
      zombiesSlain: number;
      zonesUnlocked: ZoneId;
    }
  | null;

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'gold' | 'faith' | 'danger';
}

export interface BridgeState {
  ready: boolean;
  loadProgress: number;
  screen: ScreenMode;
  paused: boolean;
  orientationPaused: boolean;
  hasSavedRun: boolean;
  bestNightsSurvived: number;
  settings: SettingsV1;
  hud: HudSnapshot;
  activeDialog: ActiveDialog;
  toasts: ToastMessage[];
}

export type GameIntent =
  | { type: 'START_NEW_RUN' }
  | { type: 'CONTINUE_RUN' }
  | { type: 'RETURN_TO_TITLE' }
  | { type: 'SET_PAUSED'; paused: boolean }
  | { type: 'SET_ORIENTATION_PAUSED'; paused: boolean }
  | { type: 'SAVE_RUN_NOW' }
  | { type: 'BEGIN_NIGHT' }
  | { type: 'USE_SKILL'; slotIndex: 0 | 1 | 2 | 3 }
  | { type: 'CONFIRM_SKILL_TARGET' }
  | { type: 'CANCEL_SKILL_TARGET' }
  | { type: 'USE_POTION'; potionType: PotionType }
  | {
      type: 'PERFORM_FUNERAL';
      tileX: number;
      tileY: number;
      plotTier: PlotTier;
      consecrationMethod: ConsecrationMethod;
    }
  | { type: 'CONSECRATE_GRAVE'; tileX: number; tileY: number; method: 'faith' | 'relic' }
  | { type: 'SELECT_BUILD_DEFENSE'; defenseType: DefenseType | null }
  | { type: 'PLACE_DEFENSE'; tileX: number; tileY: number; defenseType: DefenseType }
  | { type: 'BUY_ITEM'; category: string; itemId: string }
  | { type: 'LEARN_SKILL'; skillId: SkillId }
  | { type: 'EQUIP_SKILL'; slotIndex: 0 | 1 | 2 | 3; skillId: SkillId | null }
  | { type: 'SACRIFICE_RELICS'; count: number }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<Omit<SettingsV1, 'schemaVersion'>> }
  | { type: 'OPEN_DIALOG'; dialog: Exclude<ActiveDialog, null> }
  | { type: 'CLOSE_DIALOG' }
  | { type: 'DEV_TOGGLE_ZONE_UNLOCK'; zoneId: ZoneId } // TEMPORARY QA: remove after mist testing
  | { type: 'DEV_SET_LIGHTING_MOOD'; mood: LightingMood | null } // TEMPORARY QA: remove after lighting testing
  | { type: 'DEV_TOGGLE_PERF_RECORDING' }; // TEMPORARY QA: remove after performance work

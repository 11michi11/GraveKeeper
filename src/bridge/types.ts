import type {
  DefenseType,
  Phase,
  PlotTier,
  PotionType,
  ScreenMode,
  SectionId,
  SettingsV1,
  SkillId,
  StationId,
  TileType,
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
  dayNumber: number;
  nightsSurvived: number;
  clockHours: number;
  funeralsDoneToday: number;
  unlockedSection: SectionId;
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
  zombiesRemaining: number;
  canStartNight: boolean;
  inputMode: 'desktop' | 'touch';
  skillSlots: [SkillSlotHud, SkillSlotHud, SkillSlotHud, SkillSlotHud];
}

export type ActiveDialog =
  | {
      kind: 'tilePicker';
      tileX: number;
      tileY: number;
      tileType: TileType;
      sectionId?: SectionId;
      stationId?: StationId;
      plotId?: string;
      title: string;
      subtitle: string;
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
      sectionsUnlocked: SectionId;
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
  | { type: 'PERFORM_FUNERAL'; tileX: number; tileY: number; plotTier: PlotTier; useRelic: boolean }
  | { type: 'CONSECRATE_GRAVE'; tileX: number; tileY: number; method: 'faith' | 'relic' }
  | { type: 'PLACE_DEFENSE'; tileX: number; tileY: number; defenseType: DefenseType }
  | { type: 'BUY_ITEM'; category: string; itemId: string }
  | { type: 'LEARN_SKILL'; skillId: SkillId }
  | { type: 'EQUIP_SKILL'; slotIndex: 0 | 1 | 2 | 3; skillId: SkillId | null }
  | { type: 'SACRIFICE_RELICS'; count: number }
  | { type: 'UPDATE_SETTINGS'; patch: Partial<Omit<SettingsV1, 'schemaVersion'>> }
  | { type: 'OPEN_DIALOG'; dialog: Exclude<ActiveDialog, null> }
  | { type: 'CLOSE_DIALOG' };

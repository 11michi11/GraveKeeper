import { DAY_START_HOUR, KEEPER_BASE_STATS, type ScreenMode, type SettingsV1 } from '../data';
import type {
  ActiveDialog,
  BridgeState,
  GameIntent,
  HudSnapshot,
  SkillSlotHud,
  ToastMessage,
} from './types';

type StateListener = (state: BridgeState) => void;
type IntentListener = (intent: GameIntent) => void;

function createEmptySkillSlot(slotIndex: 0 | 1 | 2 | 3): SkillSlotHud {
  return {
    slotIndex,
    skillId: null,
    name: null,
    cooldownRemainingSec: 0,
    cooldownTotalSec: 0,
    manaCost: 0,
    isReady: false,
    isTargeting: false,
  };
}

export function createInitialHudSnapshot(): HudSnapshot {
  return {
    phase: 'day',
    lightingMood: 'day',
    devLightingOverride: null,
    devPerfRecording: false,
    devPerfReport: null,
    fps: 60,
    dayNumber: 1,
    nightsSurvived: 0,
    clockHours: DAY_START_HOUR,
    isDusk: false,
    funeralsDoneToday: 0,
    unlockedZone: 1,
    unlockedZones: [1],
    currentAreaName: 'Chapel Courtyard',
    hp: KEEPER_BASE_STATS.baseHp,
    maxHp: KEEPER_BASE_STATS.baseHp,
    mana: KEEPER_BASE_STATS.baseMaxMana,
    maxMana: KEEPER_BASE_STATS.baseMaxMana,
    shieldHp: 0,
    hasUnseenGear: false,
    gold: 0,
    faith: 0,
    relics: 0,
    potions: { hp: 0, mana: 0 },
    activeBuildDefense: null,
    defenseInventory: { iron_spikes: 0, lantern_post: 0 },
    zombiesRemaining: 0,
    canStartNight: false,
    inputMode: 'desktop',
    skillSlots: [
      createEmptySkillSlot(0),
      createEmptySkillSlot(1),
      createEmptySkillSlot(2),
      createEmptySkillSlot(3),
    ],
  };
}

export function createDefaultSettings(): SettingsV1 {
  return {
    schemaVersion: 1,
    masterVolume: 0.8,
    sfxVolume: 0.85,
    musicVolume: 0.6,
    screenShakeEnabled: true,
  };
}

export class GameBridge {
  private state: BridgeState;
  private readonly stateListeners = new Set<StateListener>();
  private readonly intentListeners = new Set<IntentListener>();
  private nextToastId = 1;

  constructor() {
    this.state = {
      ready: false,
      loadProgress: 0,
      screen: 'title',
      paused: false,
      orientationPaused: false,
      hasSavedRun: false,
      bestNightsSurvived: 0,
      settings: createDefaultSettings(),
      hud: createInitialHudSnapshot(),
      activeDialog: null,
      toasts: [],
    };
  }

  getState(): BridgeState {
    return this.state;
  }

  subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  onIntent(listener: IntentListener): () => void {
    this.intentListeners.add(listener);
    return () => {
      this.intentListeners.delete(listener);
    };
  }

  dispatchIntent(intent: GameIntent): void {
    if (intent.type === 'OPEN_DIALOG') {
      this.openDialog(intent.dialog);
      return;
    }
    if (intent.type === 'CLOSE_DIALOG') {
      this.closeDialog();
      return;
    }
    if (intent.type === 'UPDATE_SETTINGS') {
      this.updateSettings(intent.patch);
    }

    for (const listener of this.intentListeners) {
      listener(intent);
    }
  }

  setLoadProgress(progress: number, ready = false): void {
    const clamped = Math.max(0, Math.min(1, progress));
    this.patchState({ loadProgress: clamped, ready });
  }

  setScreen(screen: ScreenMode): void {
    this.patchState({ screen });
  }

  setPaused(paused: boolean): void {
    this.patchState({ paused });
  }

  setOrientationPaused(orientationPaused: boolean): void {
    if (this.state.orientationPaused === orientationPaused) {
      return;
    }
    this.patchState({ orientationPaused });
  }

  setDialog(activeDialog: ActiveDialog): void {
    this.patchState({ activeDialog });
  }

  openDialog(dialog: Exclude<ActiveDialog, null>): void {
    this.setDialog(dialog);
  }

  closeDialog(): void {
    this.setDialog(null);
  }

  setRecords(bestNightsSurvived: number, hasSavedRun: boolean): void {
    this.patchState({ bestNightsSurvived, hasSavedRun });
  }

  updateHud(patch: Partial<HudSnapshot>): void {
    this.patchState({
      hud: {
        ...this.state.hud,
        ...patch,
      },
    });
  }

  updateSettings(patch: Partial<Omit<SettingsV1, 'schemaVersion'>>): void {
    this.patchState({
      settings: {
        ...this.state.settings,
        ...patch,
      },
    });
  }

  pushToast(text: string, tone: ToastMessage['tone'] = 'info'): number {
    const id = this.nextToastId++;
    const next = [...this.state.toasts.slice(-3), { id, text, tone }];
    this.patchState({ toasts: next });
    return id;
  }

  dismissToast(id: number): void {
    const filtered = this.state.toasts.filter((t) => t.id !== id);
    if (filtered.length !== this.state.toasts.length) {
      this.patchState({ toasts: filtered });
    }
  }

  private patchState(patch: Partial<BridgeState>): void {
    this.state = {
      ...this.state,
      ...patch,
    };
    for (const listener of this.stateListeners) {
      listener(this.state);
    }
  }
}

export function createGameBridge(): GameBridge {
  return new GameBridge();
}

import { describe, expect, it, vi } from 'vitest';
import { createGameBridge, GameBridge, type ActiveDialog } from '../src/bridge';

describe('GameBridge', () => {
  it('initializes with default lighting, build mode, defense inventory, 4 skill slots, and Day 1 08:00 defaults', () => {
    const bridge = createGameBridge();
    const state = bridge.getState();

    expect(bridge).toBeInstanceOf(GameBridge);
    expect(state.screen).toBe('title');
    expect(state.hud.dayNumber).toBe(1);
    expect(state.hud.clockHours).toBe(8);
    expect(state.hud.isDusk).toBe(false);
    expect(state.hud.lightingMood).toBe('day');
    expect(state.hud.devLightingOverride).toBeNull();
    expect(state.hud.fps).toBe(60);
    expect(state.hud.activeBuildDefense).toBeNull();
    expect(state.hud.defenseInventory).toEqual({ iron_spikes: 0, lantern_post: 0 });
    expect(state.hud.unlockedZone).toBe(1);
    expect(state.hud.unlockedZones).toEqual([1]);
    expect(state.hud.canStartNight).toBe(false);
    expect(state.hud.skillSlots).toHaveLength(4);
    expect(state.hud.currentAreaName).toBe('Chapel Courtyard');
  });

  it('updates lighting, build mode, and defense inventory HUD fields and forwards new intents', () => {
    const bridge = new GameBridge();
    const stateSpy = vi.fn();
    const intentSpy = vi.fn();

    const unsubState = bridge.subscribeState(stateSpy);
    const unsubIntent = bridge.onIntent(intentSpy);

    expect(stateSpy).toHaveBeenCalledTimes(1);

    bridge.updateHud({
      gold: 60,
      canStartNight: true,
      isDusk: true,
      lightingMood: 'dusk',
      devLightingOverride: 'night',
      fps: 58,
      activeBuildDefense: 'iron_spikes',
      defenseInventory: { iron_spikes: 3, lantern_post: 1 },
    });

    expect(bridge.getState().hud.gold).toBe(60);
    expect(bridge.getState().hud.canStartNight).toBe(true);
    expect(bridge.getState().hud.isDusk).toBe(true);
    expect(bridge.getState().hud.lightingMood).toBe('dusk');
    expect(bridge.getState().hud.devLightingOverride).toBe('night');
    expect(bridge.getState().hud.fps).toBe(58);
    expect(bridge.getState().hud.activeBuildDefense).toBe('iron_spikes');
    expect(bridge.getState().hud.defenseInventory).toEqual({ iron_spikes: 3, lantern_post: 1 });

    bridge.dispatchIntent({
      type: 'PERFORM_FUNERAL',
      tileX: 34,
      tileY: 42,
      plotTier: 2,
      consecrationMethod: 'faith',
    });
    expect(intentSpy).toHaveBeenCalledWith({
      type: 'PERFORM_FUNERAL',
      tileX: 34,
      tileY: 42,
      plotTier: 2,
      consecrationMethod: 'faith',
    });

    bridge.dispatchIntent({ type: 'SELECT_BUILD_DEFENSE', defenseType: 'lantern_post' });
    expect(intentSpy).toHaveBeenCalledWith({
      type: 'SELECT_BUILD_DEFENSE',
      defenseType: 'lantern_post',
    });

    bridge.dispatchIntent({ type: 'SELECT_BUILD_DEFENSE', defenseType: null });
    expect(intentSpy).toHaveBeenCalledWith({
      type: 'SELECT_BUILD_DEFENSE',
      defenseType: null,
    });

    bridge.dispatchIntent({ type: 'DEV_SET_LIGHTING_MOOD', mood: 'dusk' });
    expect(intentSpy).toHaveBeenCalledWith({ type: 'DEV_SET_LIGHTING_MOOD', mood: 'dusk' });

    bridge.dispatchIntent({ type: 'DEV_SET_LIGHTING_MOOD', mood: null });
    expect(intentSpy).toHaveBeenCalledWith({ type: 'DEV_SET_LIGHTING_MOOD', mood: null });

    bridge.dispatchIntent({ type: 'DEV_TOGGLE_ZONE_UNLOCK', zoneId: 3 });
    expect(intentSpy).toHaveBeenCalledWith({ type: 'DEV_TOGGLE_ZONE_UNLOCK', zoneId: 3 });

    bridge.dispatchIntent({ type: 'OPEN_DIALOG', dialog: { kind: 'pause' } });
    expect(bridge.getState().activeDialog).toEqual({ kind: 'pause' });

    bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
    expect(bridge.getState().activeDialog).toBeNull();

    unsubState();
    unsubIntent();
  });

  it('round-trips updated funeral (qualitative weakening & consecrateFaithCost) and occupiedGrave dialogs', () => {
    const bridge = createGameBridge();

    const funeralDialog: Exclude<ActiveDialog, null> = {
      kind: 'funeral',
      plotId: 'z1_p1',
      tileX: 34,
      tileY: 42,
      zoneId: 1,
      zoneName: 'Old Parish Yard',
      clockHours: 8,
      durationHours: 4,
      nextClockHours: 12,
      canFitDaylight: true,
      gold: 30,
      faith: 10,
      relics: 1,
      consecrateFaithCost: 20,
      unlockedZone: 2,
      goldReward: 25,
      faithReward: 12,
      tiers: [
        {
          tier: 1,
          name: 'Earth Grave',
          goldCost: 0,
          unlockZone: 1,
          weakeningLabel: 'Standard burial',
          isUnlocked: true,
          canAfford: true,
        },
        {
          tier: 2,
          name: 'Stone Headstone',
          goldCost: 25,
          unlockZone: 2,
          weakeningLabel: 'Slightly weakens the risen dead',
          isUnlocked: true,
          canAfford: true,
        },
        {
          tier: 3,
          name: 'Reinforced Crypt',
          goldCost: 55,
          unlockZone: 3,
          weakeningLabel: 'Considerably weakens the risen dead',
          isUnlocked: false,
          canAfford: false,
        },
      ],
    };

    bridge.openDialog(funeralDialog);
    expect(bridge.getState().activeDialog).toEqual(funeralDialog);
    bridge.closeDialog();
    expect(bridge.getState().activeDialog).toBeNull();

    const occupiedGraveDialog: Exclude<ActiveDialog, null> = {
      kind: 'occupiedGrave',
      plotId: 'z1_p1',
      tileX: 34,
      tileY: 42,
      zoneId: 1,
      zoneName: 'Old Parish Yard',
      plotTier: 1,
      plotTierName: 'Earth Grave',
      zombieArchetype: 'shambler',
      zombieName: 'Shambler',
      consecrated: false,
      faithCost: 20,
      faith: 25,
      relics: 0,
    };

    bridge.openDialog(occupiedGraveDialog);
    expect(bridge.getState().activeDialog).toEqual(occupiedGraveDialog);
    bridge.closeDialog();
    expect(bridge.getState().activeDialog).toBeNull();
  });

  it('queues and dismisses toasts cleanly', () => {
    const bridge = new GameBridge();
    const id1 = bridge.pushToast('Zone 2 Unlocked', 'gold');
    const id2 = bridge.pushToast('Rare Drop', 'faith');

    expect(bridge.getState().toasts).toHaveLength(2);
    bridge.dismissToast(id1);
    expect(bridge.getState().toasts.map((t) => t.id)).toEqual([id2]);
  });

  it('keeps every message in order, but not the same one twice', () => {
    const bridge = new GameBridge();
    for (const text of ['A', 'B', 'A', 'C', 'D', 'E', 'B']) bridge.pushToast(text);
    expect(bridge.getState().toasts.map((t) => t.text)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('adds up waiting Relics, but never changes the message on the screen', () => {
    const bridge = new GameBridge();
    const texts = () => bridge.getState().toasts.map((t) => t.text);
    bridge.pushRelicToast(1);
    bridge.pushRelicToast(1);
    expect(texts()).toEqual(['+1 Relic', '+1 Relic']);
    bridge.pushToast('Dawn');
    bridge.pushRelicToast(2);
    expect(texts()).toEqual(['+1 Relic', '+3 Relics', 'Dawn']);
  });
});

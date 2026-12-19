import { describe, expect, it, vi } from 'vitest';
import { createGameBridge, GameBridge, type ActiveDialog } from '../src/bridge';

describe('GameBridge', () => {
  it('initializes with 4 skill slots, unlockedZone 1, isDusk false, and Day 1 08:00 defaults', () => {
    const bridge = createGameBridge();
    const state = bridge.getState();

    expect(bridge).toBeInstanceOf(GameBridge);
    expect(state.screen).toBe('title');
    expect(state.hud.dayNumber).toBe(1);
    expect(state.hud.clockHours).toBe(8);
    expect(state.hud.isDusk).toBe(false);
    expect(state.hud.unlockedZone).toBe(1);
    expect(state.hud.canStartNight).toBe(false);
    expect(state.hud.skillSlots).toHaveLength(4);
    expect(state.hud.currentAreaName).toBe('Chapel Courtyard');
  });

  it('notifies subscribers on state updates, updates isDusk cleanly, preserves unlockedZone, and forwards intents', () => {
    const bridge = new GameBridge();
    const stateSpy = vi.fn();
    const intentSpy = vi.fn();

    const unsubState = bridge.subscribeState(stateSpy);
    const unsubIntent = bridge.onIntent(intentSpy);

    expect(stateSpy).toHaveBeenCalledTimes(1);

    bridge.updateHud({ gold: 60, canStartNight: true, isDusk: true });
    expect(bridge.getState().hud.gold).toBe(60);
    expect(bridge.getState().hud.canStartNight).toBe(true);
    expect(bridge.getState().hud.isDusk).toBe(true);
    expect(bridge.getState().hud.unlockedZone).toBe(1);

    bridge.updateHud({ isDusk: false, unlockedZone: 2 });
    expect(bridge.getState().hud.isDusk).toBe(false);
    expect(bridge.getState().hud.unlockedZone).toBe(2);
    bridge.updateHud({ gold: 90 });
    expect(bridge.getState().hud.unlockedZone).toBe(2);

    bridge.dispatchIntent({ type: 'BEGIN_NIGHT' });
    expect(intentSpy).toHaveBeenCalledWith({ type: 'BEGIN_NIGHT' });

    bridge.dispatchIntent({ type: 'OPEN_DIALOG', dialog: { kind: 'pause' } });
    expect(bridge.getState().activeDialog).toEqual({ kind: 'pause' });

    bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
    expect(bridge.getState().activeDialog).toBeNull();

    unsubState();
    unsubIntent();
  });

  it('round-trips funeral and occupiedGrave ActiveDialog states through openDialog and closeDialog', () => {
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
      unlockedZone: 2,
      goldReward: 25,
      faithReward: 12,
      tiers: [
        {
          tier: 1,
          name: 'Earth Grave',
          goldCost: 0,
          unlockZone: 1,
          hpWeakeningPct: 0,
          dmgWeakeningPct: 0,
          isUnlocked: true,
          canAfford: true,
        },
        {
          tier: 2,
          name: 'Stone Grave',
          goldCost: 25,
          unlockZone: 2,
          hpWeakeningPct: 15,
          dmgWeakeningPct: 10,
          isUnlocked: true,
          canAfford: true,
        },
        {
          tier: 3,
          name: 'Reinforced Crypt',
          goldCost: 60,
          unlockZone: 3,
          hpWeakeningPct: 30,
          dmgWeakeningPct: 20,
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
});

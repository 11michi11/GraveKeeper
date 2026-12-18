import { describe, expect, it, vi } from 'vitest';
import { GameBridge } from '../src/bridge';

describe('GameBridge', () => {
  it('initializes with 4 skill slots, unlockedZone 1, and Day 1 08:00 defaults', () => {
    const bridge = new GameBridge();
    const state = bridge.getState();

    expect(state.screen).toBe('title');
    expect(state.hud.dayNumber).toBe(1);
    expect(state.hud.clockHours).toBe(8);
    expect(state.hud.unlockedZone).toBe(1);
    expect(state.hud.canStartNight).toBe(false);
    expect(state.hud.skillSlots).toHaveLength(4);
    expect(state.hud.currentAreaName).toBe('Chapel Courtyard');
  });

  it('notifies subscribers on state updates, preserves unlockedZone on snapshots, and forwards intents', () => {
    const bridge = new GameBridge();
    const stateSpy = vi.fn();
    const intentSpy = vi.fn();

    const unsubState = bridge.subscribeState(stateSpy);
    const unsubIntent = bridge.onIntent(intentSpy);

    expect(stateSpy).toHaveBeenCalledTimes(1);

    bridge.updateHud({ gold: 60, canStartNight: true });
    expect(bridge.getState().hud.gold).toBe(60);
    expect(bridge.getState().hud.canStartNight).toBe(true);
    expect(bridge.getState().hud.unlockedZone).toBe(1);

    bridge.updateHud({ unlockedZone: 2 });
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

  it('queues and dismisses toasts cleanly', () => {
    const bridge = new GameBridge();
    const id1 = bridge.pushToast('Zone 2 Unlocked', 'gold');
    const id2 = bridge.pushToast('Rare Drop', 'faith');

    expect(bridge.getState().toasts).toHaveLength(2);
    bridge.dismissToast(id1);
    expect(bridge.getState().toasts.map((t) => t.id)).toEqual([id2]);
  });
});

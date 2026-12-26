import { useEffect, useState } from 'preact/hooks';
import { MESSAGE_MS, type BridgeState, type GameBridge } from '../bridge';
import { Dialogs } from './components/Dialogs';
import { HudOverlay } from './components/HudOverlay';
import { RotateOverlay } from './components/RotateOverlay';
import { TitleScreen } from './components/TitleScreen';
import { ToastArea } from './components/ToastArea';

interface AppProps {
  bridge: GameBridge;
}

function checkNeedsLandscape(): boolean {
  const isPortrait = window.innerHeight > window.innerWidth;
  const isCompactOrTouch =
    window.innerWidth < 900 ||
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0;
  return isPortrait && isCompactOrTouch;
}

export function App({ bridge }: AppProps) {
  const [state, setState] = useState<BridgeState>(() => bridge.getState());
  const [needsLandscape, setNeedsLandscape] = useState<boolean>(() => checkNeedsLandscape());

  useEffect(() => {
    return bridge.subscribeState(setState);
  }, [bridge]);

  useEffect(() => {
    const syncOrientation = () => {
      const portraitLock = checkNeedsLandscape();
      setNeedsLandscape(portraitLock);
      bridge.dispatchIntent({ type: 'SET_ORIENTATION_PAUSED', paused: portraitLock });
    };

    syncOrientation();
    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, [bridge]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const current = bridge.getState();
      if (event.code === 'KeyI' && !event.repeat) {
        const isOpen = current.activeDialog?.kind === 'player';
        bridge.dispatchIntent({ type: isOpen ? 'CLOSE_DIALOG' : 'OPEN_PLAYER_SCREEN' });
        return;
      }
      if (event.key !== 'Escape') {
        return;
      }
      if (current.screen !== 'playing') {
        if (current.activeDialog) {
          bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
        }
        return;
      }

      const kind = current.activeDialog?.kind;
      if (!kind && current.hud.targetingSkillId !== null) {
        bridge.dispatchIntent({ type: 'CANCEL_SKILL_TARGET' });
      } else if (
        kind === 'funeral' ||
        kind === 'occupiedGrave' ||
        kind === 'tilePicker' ||
        kind === 'station' ||
        kind === 'player'
      ) {
        bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
      } else if (kind === 'settings') {
        bridge.dispatchIntent({ type: 'OPEN_DIALOG', dialog: { kind: 'pause' } });
      } else if (kind === 'gameOver') {
        return;
      } else {
        bridge.dispatchIntent({ type: 'SET_PAUSED', paused: !current.paused });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bridge]);

  // Only a new first message restarts the timer; others may join the queue meanwhile.
  const shownToastId = state.toasts[0]?.id;
  useEffect(() => {
    if (shownToastId === undefined) {
      return;
    }
    const timer = window.setTimeout(() => bridge.dismissToast(shownToastId), MESSAGE_MS);
    return () => window.clearTimeout(timer);
  }, [bridge, shownToastId]);

  return (
    <div class="ui-overlay">
      {state.screen === 'title' && <TitleScreen state={state} bridge={bridge} />}
      {state.screen === 'playing' && (
        <HudOverlay hud={state.hud} toasts={state.toasts} bridge={bridge} />
      )}
      {state.screen !== 'playing' && <ToastArea toasts={state.toasts} />}
      <Dialogs state={state} bridge={bridge} />
      {needsLandscape && <RotateOverlay />}
    </div>
  );
}

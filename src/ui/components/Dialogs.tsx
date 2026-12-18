import type { BridgeState, GameBridge } from '../../bridge';

interface DialogsProps {
  state: BridgeState;
  bridge: GameBridge;
}

export function Dialogs({ state, bridge }: DialogsProps) {
  const { activeDialog, settings, toasts } = state;

  return (
    <>
      {toasts.length > 0 && (
        <div class="toast-stack" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} class={`toast toast-${toast.tone}`}>
              {toast.text}
            </div>
          ))}
        </div>
      )}

      {activeDialog?.kind === 'tilePicker' && (
        <div
          class="dialog-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={activeDialog.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
            }
          }}
        >
          <div class="gothic-panel dialog-card">
            <h2 class="dialog-title">{activeDialog.title}</h2>
            <p class="dialog-subtitle">{activeDialog.subtitle}</p>
            <div class="dialog-meta">
              Square ({activeDialog.tileX}, {activeDialog.tileY}) · {activeDialog.tileType}
            </div>
            <div class="dialog-footer">
              <button
                type="button"
                class="btn btn-primary"
                onClick={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {activeDialog?.kind === 'pause' && (
        <div class="dialog-backdrop" role="dialog" aria-modal="true" aria-label="Pause Menu">
          <div class="gothic-panel dialog-card">
            <h2 class="dialog-title">Paused</h2>
            <div class="dialog-stack">
              <button
                type="button"
                class="btn btn-primary"
                onClick={() => bridge.dispatchIntent({ type: 'SET_PAUSED', paused: false })}
              >
                Resume
              </button>
              <button
                type="button"
                class="btn btn-secondary"
                onClick={() => bridge.dispatchIntent({ type: 'SAVE_RUN_NOW' })}
              >
                Save Game
              </button>
              <button
                type="button"
                class="btn btn-secondary"
                onClick={() =>
                  bridge.dispatchIntent({ type: 'OPEN_DIALOG', dialog: { kind: 'settings' } })
                }
              >
                Settings
              </button>
              <button
                type="button"
                class="btn btn-danger"
                onClick={() => bridge.dispatchIntent({ type: 'RETURN_TO_TITLE' })}
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {activeDialog?.kind === 'settings' && (
        <div class="dialog-backdrop" role="dialog" aria-modal="true" aria-label="Settings">
          <div class="gothic-panel dialog-card">
            <h2 class="dialog-title">Settings</h2>
            <div class="settings-list">
              <label class="setting-row">
                <span>Master Volume ({Math.round(settings.masterVolume * 100)}%)</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.masterVolume}
                  onInput={(e) =>
                    bridge.dispatchIntent({
                      type: 'UPDATE_SETTINGS',
                      patch: { masterVolume: Number((e.target as HTMLInputElement).value) },
                    })
                  }
                />
              </label>

              <label class="setting-row">
                <span>SFX Volume ({Math.round(settings.sfxVolume * 100)}%)</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.sfxVolume}
                  onInput={(e) =>
                    bridge.dispatchIntent({
                      type: 'UPDATE_SETTINGS',
                      patch: { sfxVolume: Number((e.target as HTMLInputElement).value) },
                    })
                  }
                />
              </label>

              <label class="setting-row">
                <span>Music Volume ({Math.round(settings.musicVolume * 100)}%)</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={settings.musicVolume}
                  onInput={(e) =>
                    bridge.dispatchIntent({
                      type: 'UPDATE_SETTINGS',
                      patch: { musicVolume: Number((e.target as HTMLInputElement).value) },
                    })
                  }
                />
              </label>

              <label class="setting-checkbox">
                <input
                  type="checkbox"
                  checked={settings.screenShakeEnabled}
                  onChange={(e) =>
                    bridge.dispatchIntent({
                      type: 'UPDATE_SETTINGS',
                      patch: { screenShakeEnabled: (e.target as HTMLInputElement).checked },
                    })
                  }
                />
                <span>Enable Screen Shake</span>
              </label>
            </div>

            <div class="dialog-footer">
              <button
                type="button"
                class="btn btn-primary"
                onClick={() => {
                  if (state.screen === 'playing' && state.paused) {
                    bridge.dispatchIntent({ type: 'OPEN_DIALOG', dialog: { kind: 'pause' } });
                  } else {
                    bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
                  }
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

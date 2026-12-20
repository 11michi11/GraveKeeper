import { useEffect, useState } from 'preact/hooks';
import type { ActiveDialog, BridgeState, GameBridge } from '../../bridge';
import type { ConsecrationMethod, PlotTier } from '../../data';

interface DialogsProps {
  state: BridgeState;
  bridge: GameBridge;
}

type FuneralDialogData = Extract<ActiveDialog, { kind: 'funeral' }>;
type OccupiedGraveDialogData = Extract<ActiveDialog, { kind: 'occupiedGrave' }>;
type TilePickerDialogData = Extract<ActiveDialog, { kind: 'tilePicker' }>;
type GameOverDialogData = Extract<ActiveDialog, { kind: 'gameOver' }>;

function formatClock(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function FuneralDialog({ dialog, bridge }: { dialog: FuneralDialogData; bridge: GameBridge }) {
  const unlockedTiers = dialog.tiers.filter((option) => option.isUnlocked);
  const [selectedTier, setSelectedTier] = useState<PlotTier>(
    unlockedTiers[0]?.tier ?? 1,
  );
  const [consecrationMethod, setConsecrationMethod] = useState<ConsecrationMethod>('none');

  const canAffordFaith = dialog.faith >= dialog.consecrateFaithCost;
  const canAffordRelic = dialog.relics >= 1;

  useEffect(() => {
    const firstUnlocked = dialog.tiers.find((option) => option.isUnlocked);
    setSelectedTier(firstUnlocked?.tier ?? 1);
    setConsecrationMethod('none');
  }, [dialog.plotId, dialog.tileX, dialog.tileY]);

  useEffect(() => {
    if (consecrationMethod === 'faith' && !canAffordFaith) {
      setConsecrationMethod('none');
    } else if (consecrationMethod === 'relic' && !canAffordRelic) {
      setConsecrationMethod('none');
    }
  }, [consecrationMethod, canAffordFaith, canAffordRelic]);

  const selectedOption = unlockedTiers.find((option) => option.tier === selectedTier);
  const canAffordConsecration =
    consecrationMethod === 'none' ||
    (consecrationMethod === 'faith' && canAffordFaith) ||
    (consecrationMethod === 'relic' && canAffordRelic);

  const canConfirm =
    dialog.canFitDaylight &&
    selectedOption !== undefined &&
    selectedOption.isUnlocked &&
    selectedOption.canAfford &&
    canAffordConsecration;

  return (
    <div
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Perform Funeral"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
        }
      }}
    >
      <div class="gothic-panel dialog-card dialog-card-wide">
        <h2 class="dialog-title">Perform Funeral</h2>
        <p class="dialog-subtitle">{dialog.zoneName}</p>

        <div class="funeral-summary">
          <div class={`funeral-preview-row${dialog.canFitDaylight ? '' : ' is-warning'}`}>
            <span>Time</span>
            <strong>
              {formatClock(dialog.clockHours)} → {formatClock(dialog.nextClockHours)} (+
              {dialog.durationHours}h)
            </strong>
          </div>
          {!dialog.canFitDaylight && (
            <div class="funeral-warning">Not enough daylight remaining</div>
          )}
          <div class="funeral-preview-row">
            <span>Payout</span>
            <strong class="funeral-payout-values">
              <span class="text-gold">+{dialog.goldReward} Gold</span>
              <span class="funeral-sep">·</span>
              <span class="text-faith">+{dialog.faithReward} Faith</span>
            </strong>
          </div>
        </div>

        <div class="tier-list" role="radiogroup" aria-label="Plot Tier">
          {unlockedTiers.map((option) => {
            const disabled = !option.canAfford;
            const isSelected = selectedTier === option.tier;

            return (
              <button
                key={option.tier}
                type="button"
                role="radio"
                aria-checked={isSelected}
                class={`tier-option${isSelected ? ' is-selected' : ''}`}
                disabled={disabled}
                onClick={() => setSelectedTier(option.tier)}
              >
                <div class="tier-head">
                  <span class="tier-name">{option.name}</span>
                  <span class="tier-cost">
                    {option.goldCost === 0 ? 'Free' : `${option.goldCost} Gold`}
                  </span>
                </div>
                <div class="tier-desc">
                  <span>{option.weakeningLabel}</span>
                </div>
              </button>
            );
          })}
        </div>

        {dialog.unlockedZone < 5 && (
          <p class="funeral-unlock-hint">Unlock more zones to see better options.</p>
        )}

        <div class="consecration-section">
          <div class="consecration-header">Consecration</div>
          <div class="consecration-options" role="radiogroup" aria-label="Consecration">
            <button
              type="button"
              role="radio"
              aria-checked={consecrationMethod === 'none'}
              class={`consecration-pill${consecrationMethod === 'none' ? ' is-selected' : ''}`}
              onClick={() => setConsecrationMethod('none')}
            >
              None
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={consecrationMethod === 'faith'}
              class={`consecration-pill is-faith${
                consecrationMethod === 'faith' ? ' is-selected' : ''
              }`}
              disabled={!canAffordFaith}
              onClick={() => setConsecrationMethod('faith')}
            >
              Consecrate ({dialog.consecrateFaithCost} Faith)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={consecrationMethod === 'relic'}
              class={`consecration-pill is-relic${
                consecrationMethod === 'relic' ? ' is-selected' : ''
              }`}
              disabled={!canAffordRelic}
              onClick={() => setConsecrationMethod('relic')}
            >
              Consecrate (1 Relic)
            </button>
          </div>
          {consecrationMethod !== 'none' && (
            <p class="consecration-note">
              Permanently seals this grave so it never rises at night.
            </p>
          )}
        </div>

        <div class="dialog-footer">
          <button
            type="button"
            class="btn btn-secondary"
            onClick={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
          >
            Cancel
          </button>
          <button
            type="button"
            class="btn btn-primary"
            disabled={!canConfirm}
            onClick={() =>
              bridge.dispatchIntent({
                type: 'PERFORM_FUNERAL',
                tileX: dialog.tileX,
                tileY: dialog.tileY,
                plotTier: selectedTier,
                consecrationMethod,
              })
            }
          >
            Perform Funeral
          </button>
        </div>
      </div>
    </div>
  );
}

function OccupiedGraveDialog({
  dialog,
  bridge,
}: {
  dialog: OccupiedGraveDialogData;
  bridge: GameBridge;
}) {
  return (
    <div
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Occupied Grave"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
        }
      }}
    >
      <div class="gothic-panel dialog-card">
        <h2 class="dialog-title">Occupied Grave</h2>
        <p class="dialog-subtitle">
          {dialog.zoneName} · {dialog.plotTierName}
        </p>

        <div class="grave-status-wrap">
          <span
            class={`grave-status-badge ${dialog.consecrated ? 'is-consecrated' : 'is-active'}`}
          >
            {dialog.consecrated
              ? 'Consecrated — Peaceful'
              : 'Unconsecrated — Rises at Night'}
          </span>
        </div>

        <div class="funeral-summary">
          <div class="funeral-preview-row">
            <span>Assigned Undead</span>
            <strong>{dialog.zombieName}</strong>
          </div>
        </div>

        {!dialog.consecrated && (
          <div class="dialog-action-list">
            <button
              type="button"
              class="btn btn-accent"
              disabled={dialog.faith < dialog.faithCost}
              onClick={() =>
                bridge.dispatchIntent({
                  type: 'CONSECRATE_GRAVE',
                  tileX: dialog.tileX,
                  tileY: dialog.tileY,
                  method: 'faith',
                })
              }
            >
              Consecrate ({dialog.faithCost} Faith)
            </button>
            <button
              type="button"
              class="btn btn-primary"
              disabled={dialog.relics < 1}
              onClick={() =>
                bridge.dispatchIntent({
                  type: 'CONSECRATE_GRAVE',
                  tileX: dialog.tileX,
                  tileY: dialog.tileY,
                  method: 'relic',
                })
              }
            >
              Consecrate (1 Relic)
            </button>
          </div>
        )}

        <div class="dialog-footer">
          <button
            type="button"
            class="btn btn-secondary"
            onClick={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function TilePickerDialog({
  dialog,
  bridge,
}: {
  dialog: TilePickerDialogData;
  bridge: GameBridge;
}) {
  const canStartNight = Boolean(dialog.canStartNight);

  return (
    <div
      class="dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={dialog.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
        }
      }}
    >
      <div class="gothic-panel dialog-card">
        <h2 class="dialog-title">{dialog.title}</h2>
        <p class="dialog-subtitle">{dialog.subtitle}</p>

        {dialog.detailLines && dialog.detailLines.length > 0 && (
          <ul class="dialog-detail-list">
            {dialog.detailLines.map((line, idx) => (
              <li key={idx}>{line}</li>
            ))}
          </ul>
        )}

        {dialog.actionMode === 'chapel_bell' && (
          <div class="dialog-action-list">
            <button
              type="button"
              class="btn btn-primary"
              disabled={!canStartNight}
              onClick={() => bridge.dispatchIntent({ type: 'BEGIN_NIGHT' })}
            >
              Ring Chapel Bell — Begin Night
            </button>
            {!canStartNight && (
              <div class="action-btn-hint">Complete at least 1 funeral first</div>
            )}
          </div>
        )}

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
  );
}

function GameOverDialog({
  dialog,
  bridge,
}: {
  dialog: GameOverDialogData;
  bridge: GameBridge;
}) {
  return (
    <div class="dialog-backdrop" role="dialog" aria-modal="true" aria-label="Game Over">
      <div class="gothic-panel dialog-card">
        <h2 class="dialog-title">Night Claimed the Yard</h2>
        {dialog.isNewBest && (
          <div class="grave-status-wrap">
            <span class="grave-status-badge is-consecrated">New Best Record!</span>
          </div>
        )}

        <div class="funeral-summary">
          <div class="funeral-preview-row">
            <span>Nights Survived</span>
            <strong class="text-gold">{dialog.nightsSurvived}</strong>
          </div>
          <div class="funeral-preview-row">
            <span>Total Funerals</span>
            <strong>{dialog.totalFunerals}</strong>
          </div>
          <div class="funeral-preview-row">
            <span>Graves Consecrated</span>
            <strong>{dialog.gravesConsecrated}</strong>
          </div>
          <div class="funeral-preview-row">
            <span>Zombies Slain</span>
            <strong>{dialog.zombiesSlain}</strong>
          </div>
          <div class="funeral-preview-row">
            <span>Zones Unlocked</span>
            <strong>{dialog.zonesUnlocked}</strong>
          </div>
        </div>

        <div class="dialog-stack">
          <button
            type="button"
            class="btn btn-primary"
            onClick={() => bridge.dispatchIntent({ type: 'START_NEW_RUN' })}
          >
            Play Again
          </button>
          <button
            type="button"
            class="btn btn-secondary"
            onClick={() => bridge.dispatchIntent({ type: 'RETURN_TO_TITLE' })}
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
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

      {activeDialog?.kind === 'funeral' && (
        <FuneralDialog
          key={`${activeDialog.plotId}:${activeDialog.tileX}:${activeDialog.tileY}`}
          dialog={activeDialog}
          bridge={bridge}
        />
      )}

      {activeDialog?.kind === 'occupiedGrave' && (
        <OccupiedGraveDialog dialog={activeDialog} bridge={bridge} />
      )}

      {activeDialog?.kind === 'tilePicker' && (
        <TilePickerDialog dialog={activeDialog} bridge={bridge} />
      )}

      {activeDialog?.kind === 'station' && (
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
            <p class="dialog-subtitle">Chapel Courtyard Station</p>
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

      {activeDialog?.kind === 'gameOver' && (
        <GameOverDialog dialog={activeDialog} bridge={bridge} />
      )}
    </>
  );
}

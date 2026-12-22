import { useEffect, useState } from 'preact/hooks';
import type { ActiveDialog, BridgeState, GameBridge } from '../../bridge';
import type { ConsecrationMethod } from '../../data';
import { DialogFrame } from './DialogFrame';
import { PlayerDialog } from './PlayerDialog';
import { StationDialog } from './StationDialog';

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
  const [consecrationMethod, setConsecrationMethod] = useState<ConsecrationMethod>('none');

  const canAffordFaith = dialog.faith >= dialog.consecrateFaithCost;
  const canAffordRelic = dialog.relics >= 1;

  useEffect(() => {
    if (
      (consecrationMethod === 'faith' && !canAffordFaith) ||
      (consecrationMethod === 'relic' && !canAffordRelic)
    ) {
      setConsecrationMethod('none');
    }
  }, [consecrationMethod, canAffordFaith, canAffordRelic]);

  const consecrationOptions = [
    { method: 'none', label: 'None', enabled: true },
    {
      method: 'faith',
      label: `Consecrate (${dialog.consecrateFaithCost} Faith)`,
      enabled: canAffordFaith,
    },
    { method: 'relic', label: 'Consecrate (1 Relic)', enabled: canAffordRelic },
  ] as const;
  const consecrationCost = {
    none: null,
    faith: `${dialog.consecrateFaithCost} Faith`,
    relic: '1 Relic',
  }[consecrationMethod];

  return (
    <DialogFrame
      title="Perform Funeral"
      subtitle={dialog.zoneName}
      wide
      onClose={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
    >
      <div class="funeral-summary">
        <div class={`funeral-preview-row${dialog.canFitDaylight ? '' : ' is-warning'}`}>
          <span>Time</span>
          <strong>
            {formatClock(dialog.clockHours)} → {formatClock(dialog.nextClockHours)} (+
            {dialog.durationHours}h)
          </strong>
        </div>
        <div class="funeral-preview-row">
          <span>Payout</span>
          <strong class="funeral-payout-values">
            <span class="text-gold">+{dialog.goldReward} Gold</span>
            <span class="funeral-sep">·</span>
            <span class="text-faith">+{dialog.faithReward} Faith</span>
          </strong>
        </div>
      </div>

      <div class="funeral-section">
        <div class="funeral-section-header">
          <span class="funeral-section-title">Consecration</span>
          <span class="funeral-hint">A consecrated grave never rises at night.</span>
        </div>
        <div class="consecration-options" role="radiogroup" aria-label="Consecration">
          {consecrationOptions.map(({ method, label, enabled }) => (
            <button
              key={method}
              type="button"
              role="radio"
              aria-checked={consecrationMethod === method}
              class={`consecration-pill is-${method}${
                consecrationMethod === method ? ' is-selected' : ''
              }`}
              disabled={!enabled}
              onClick={() => setConsecrationMethod(method)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div class="funeral-section">
        {dialog.canFitDaylight ? (
          <div class="funeral-section-header">
            <span class="funeral-section-title">Choose a grave</span>
            {dialog.unlockedZone < 5 && (
              <span class="funeral-hint">Unlock more zones to see better options.</span>
            )}
          </div>
        ) : (
          <div class="funeral-warning">Not enough daylight remaining</div>
        )}
        <div class="tier-list">
          {unlockedTiers.map((option) => (
            <button
              key={option.tier}
              type="button"
              class="tier-option"
              disabled={!option.canAfford || !dialog.canFitDaylight}
              onClick={() =>
                bridge.dispatchIntent({
                  type: 'PERFORM_FUNERAL',
                  tileX: dialog.tileX,
                  tileY: dialog.tileY,
                  plotTier: option.tier,
                  consecrationMethod,
                })
              }
            >
              <span class="tier-name">{option.name}</span>
              <span class="tier-cost">
                {option.goldCost} Gold
                {consecrationCost !== null && (
                  <span class={`tier-extra-cost is-${consecrationMethod}`}>
                    {' '}
                    + {consecrationCost}
                  </span>
                )}
              </span>
              <span class="tier-desc">{option.weakeningLabel}</span>
            </button>
          ))}
        </div>
      </div>
    </DialogFrame>
  );
}

function OccupiedGraveDialog({
  dialog,
  bridge,
}: {
  dialog: OccupiedGraveDialogData;
  bridge: GameBridge;
}) {
  const consecrate = (method: 'faith' | 'relic') =>
    bridge.dispatchIntent({
      type: 'CONSECRATE_GRAVE',
      tileX: dialog.tileX,
      tileY: dialog.tileY,
      method,
    });

  return (
    <DialogFrame
      title="Occupied Grave"
      subtitle={`${dialog.zoneName} · ${dialog.plotTierName}`}
      onClose={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
    >
      <div class="grave-status-wrap">
        <span class={`grave-status-badge ${dialog.consecrated ? 'is-consecrated' : 'is-active'}`}>
          {dialog.consecrated ? 'Consecrated — Peaceful' : 'Unconsecrated — Rises at Night'}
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
            onClick={() => consecrate('faith')}
          >
            Consecrate ({dialog.faithCost} Faith)
          </button>
          <button
            type="button"
            class="btn btn-primary"
            disabled={dialog.relics < 1}
            onClick={() => consecrate('relic')}
          >
            Consecrate (1 Relic)
          </button>
        </div>
      )}
    </DialogFrame>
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
    <DialogFrame
      title={dialog.title}
      subtitle={dialog.subtitle}
      onClose={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
    >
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
    </DialogFrame>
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
    <DialogFrame title="Night Claimed the Yard">
      {dialog.isNewBest && (
        <div class="grave-status-wrap">
          <span class="grave-status-badge is-consecrated">New Best!</span>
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
    </DialogFrame>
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
        <StationDialog key={activeDialog.stationId} dialog={activeDialog} bridge={bridge} />
      )}

      {activeDialog?.kind === 'player' && <PlayerDialog dialog={activeDialog} bridge={bridge} />}

      {activeDialog?.kind === 'pause' && (
        <DialogFrame
          title="Paused"
          closeOnBackdrop={false}
          onClose={() => bridge.dispatchIntent({ type: 'SET_PAUSED', paused: false })}
        >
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
        </DialogFrame>
      )}

      {activeDialog?.kind === 'settings' && (
        <DialogFrame
          title="Settings"
          closeOnBackdrop={false}
          onClose={() => {
            if (state.screen === 'playing' && state.paused) {
              bridge.dispatchIntent({ type: 'OPEN_DIALOG', dialog: { kind: 'pause' } });
            } else {
              bridge.dispatchIntent({ type: 'CLOSE_DIALOG' });
            }
          }}
        >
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
        </DialogFrame>
      )}

      {activeDialog?.kind === 'gameOver' && (
        <GameOverDialog dialog={activeDialog} bridge={bridge} />
      )}
    </>
  );
}

import type { BridgeState, GameBridge } from '../../bridge';

interface TitleScreenProps {
  state: BridgeState;
  bridge: GameBridge;
}

export function TitleScreen({ state, bridge }: TitleScreenProps) {
  return (
    <div class="title-screen">
      <div class="gothic-panel title-card">
        <div class="title-eyebrow">Gothic Twin-Stick Survival</div>
        <h1 class="title-heading">GraveKeeper</h1>
        <p class="title-subtitle">Bury the dead by day. Survive what rises at night.</p>

        <div class="title-record">
          Best Record: <strong>{state.bestNightsSurvived}</strong> Nights Survived
        </div>

        {!state.ready ? (
          <div class="loading-bar-wrap">
            <div
              class="loading-bar-fill"
              style={{ width: `${Math.round(state.loadProgress * 100)}%` }}
            />
          </div>
        ) : (
          <div class="title-actions">
            {state.hasSavedRun && (
              <button
                type="button"
                class="btn btn-primary"
                onClick={() => bridge.dispatchIntent({ type: 'CONTINUE_RUN' })}
              >
                Continue Run
              </button>
            )}
            <button
              type="button"
              class="btn btn-primary"
              onClick={() => bridge.dispatchIntent({ type: 'START_NEW_RUN' })}
            >
              New Run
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
          </div>
        )}
      </div>
    </div>
  );
}

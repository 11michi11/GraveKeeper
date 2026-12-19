import type { GameBridge, HudSnapshot } from '../../bridge';

interface HudOverlayProps {
  hud: HudSnapshot;
  bridge: GameBridge;
}

function formatClock(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  const hh = String(Math.floor(totalMinutes / 60)).padStart(2, '0');
  const mm = String(totalMinutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function HudOverlay({ hud, bridge }: HudOverlayProps) {
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const isDesktop = hud.inputMode === 'desktop';
  const isDuskReady = hud.phase === 'day' && hud.canStartNight && hud.isDusk;

  return (
    <div class="hud-layer">
      <header class="hud-top">
        <div class="hud-top-left">
          <div class="phase-row">
            <div class="phase-pill">
              {hud.phase === 'day'
                ? `Day ${hud.dayNumber} · ${formatClock(hud.clockHours)}`
                : `Night ${hud.dayNumber} · ${hud.zombiesRemaining} Left`}
            </div>
            <div class="area-pill">{hud.currentAreaName}</div>
          </div>

          <div class="hud-resources">
            <div class="resource-pill res-gold" title="Gold">
              <span>Gold</span>
              <strong>{hud.gold}</strong>
            </div>
            <div class="resource-pill res-faith" title="Faith">
              <span>Faith</span>
              <strong>{hud.faith}</strong>
            </div>
            <div class="resource-pill res-relic" title="Relics">
              <span>Relics</span>
              <strong>{hud.relics}</strong>
            </div>
            <div class="resource-pill res-score" title="Nights Survived">
              <span>Nights</span>
              <strong>{hud.nightsSurvived}</strong>
            </div>
          </div>
        </div>

        <div class="hud-top-right">
          {hud.phase === 'day' && (
            <button
              type="button"
              class={`btn btn-accent hud-action-btn${isDuskReady ? ' is-dusk-ready' : ''}`}
              disabled={!hud.canStartNight}
              title={
                isDuskReady
                  ? 'Dusk reached — ring the Chapel Bell or Begin Night when ready'
                  : hud.canStartNight
                    ? 'Begin Night'
                    : 'Complete at least 1 funeral before nightfall'
              }
              onClick={() => bridge.dispatchIntent({ type: 'BEGIN_NIGHT' })}
            >
              Begin Night
            </button>
          )}
          <button
            type="button"
            class="btn btn-icon"
            aria-label="Pause Menu"
            onClick={() => bridge.dispatchIntent({ type: 'SET_PAUSED', paused: true })}
          >
            ☰
          </button>
        </div>
      </header>

      <footer class="hud-bottom">
        <div class="hud-bottom-stack">
          <div class="vitals-group">
            <div class="vital-bar" aria-label={`HP ${hud.hp} of ${hud.maxHp}`}>
              <div class="vital-fill vital-hp" style={{ width: `${hpPct}%` }} />
              <span class="vital-text">
                HP {Math.ceil(hud.hp)}/{hud.maxHp}
              </span>
            </div>
            <div class="vital-bar" aria-label={`Mana ${hud.mana} of ${hud.maxMana}`}>
              <div class="vital-fill vital-mana" style={{ width: `${manaPct}%` }} />
              <span class="vital-text">
                MP {Math.ceil(hud.mana)}/{hud.maxMana}
              </span>
            </div>
          </div>

          <div class="action-bar">
            <button
              type="button"
              class="potion-btn potion-hp"
              disabled={hud.potions.hp <= 0}
              aria-label="Use HP Potion"
              onClick={() => bridge.dispatchIntent({ type: 'USE_POTION', potionType: 'hp' })}
            >
              {isDesktop && <span class="hotkey-badge">Q</span>}
              <span class="slot-label">HP</span>
              <span class="potion-count">{hud.potions.hp}</span>
            </button>

            <div class="skill-slots">
              {hud.skillSlots.map((slot) => {
                const cdPct =
                  slot.cooldownTotalSec > 0
                    ? Math.min(100, (slot.cooldownRemainingSec / slot.cooldownTotalSec) * 100)
                    : 0;
                return (
                  <button
                    key={slot.slotIndex}
                    type="button"
                    class={`skill-slot ${slot.isTargeting ? 'is-targeting' : ''} ${
                      slot.skillId ? '' : 'is-empty'
                    }`}
                    disabled={!slot.skillId || !slot.isReady}
                    onClick={() =>
                      bridge.dispatchIntent({ type: 'USE_SKILL', slotIndex: slot.slotIndex })
                    }
                  >
                    {isDesktop && <span class="hotkey-badge">{slot.slotIndex + 1}</span>}
                    <span class="slot-label">{slot.name ?? 'Empty'}</span>
                    {slot.manaCost > 0 && <span class="mana-badge">{slot.manaCost}</span>}
                    {cdPct > 0 && (
                      <div class="cooldown-overlay" style={{ height: `${cdPct}%` }} />
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              class="potion-btn potion-mana"
              disabled={hud.potions.mana <= 0}
              aria-label="Use Mana Potion"
              onClick={() => bridge.dispatchIntent({ type: 'USE_POTION', potionType: 'mana' })}
            >
              {isDesktop && <span class="hotkey-badge">E</span>}
              <span class="slot-label">MP</span>
              <span class="potion-count">{hud.potions.mana}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

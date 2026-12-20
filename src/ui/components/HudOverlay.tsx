import type { GameBridge, HudSnapshot } from '../../bridge';
import type { DefenseType, LightingMood } from '../../data';

interface HudOverlayProps {
  hud: HudSnapshot;
  bridge: GameBridge;
}

// TEMPORARY QA: lockable zones & lighting mood previews — remove after QA
const DEV_QA_ZONES = [2, 3, 4, 5] as const;
const DEV_QA_LIGHT_MODES: readonly { label: string; mood: LightingMood | null }[] = [
  { label: 'Auto', mood: null },
  { label: 'Day', mood: 'day' },
  { label: 'Dusk', mood: 'dusk' },
  { label: 'Night', mood: 'night' },
];

const BUILD_SLOTS: readonly { defenseType: DefenseType; label: string; hotkey: string }[] = [
  { defenseType: 'iron_spikes', label: 'Iron Spikes', hotkey: '1' },
  { defenseType: 'lantern_post', label: 'Lantern Post', hotkey: '2' },
];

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
  const activeLightOverride = hud.devLightingOverride ?? null;

  const activeBuildLabel =
    hud.activeBuildDefense === 'iron_spikes'
      ? 'Iron Spikes'
      : hud.activeBuildDefense === 'lantern_post'
        ? 'Lantern Post'
        : null;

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

      {/* TEMPORARY QA: remove after zone mist & lighting mood testing */}
      <aside class="dev-zone-panel" aria-label="Temporary QA Controls">
        <span class="dev-zone-header">DEV QA</span>
        {DEV_QA_ZONES.map((zoneId) => {
          const isUnlocked = hud.unlockedZones.includes(zoneId);
          return (
            <button
              key={zoneId}
              type="button"
              class={`btn dev-zone-btn${isUnlocked ? ' is-unlocked' : ''}`}
              onClick={() =>
                bridge.dispatchIntent({ type: 'DEV_TOGGLE_ZONE_UNLOCK', zoneId })
              }
            >
              {isUnlocked ? `Lock Z${zoneId}` : `Unlock Z${zoneId}`}
            </button>
          );
        })}

        <div class="dev-qa-divider" />

        <div class="dev-light-row" role="group" aria-label="Lighting Mood Preview">
          {DEV_QA_LIGHT_MODES.map(({ label, mood }) => {
            const isActive = activeLightOverride === mood;
            return (
              <button
                key={label}
                type="button"
                class={`btn dev-light-btn${isActive ? ' is-active' : ''}`}
                aria-pressed={isActive}
                onClick={() =>
                  bridge.dispatchIntent({ type: 'DEV_SET_LIGHTING_MOOD', mood })
                }
              >
                {label}
              </button>
            );
          })}
        </div>
      </aside>

      <footer class="hud-bottom">
        <div class="hud-bottom-stack">
          {hud.phase === 'day' && activeBuildLabel && (
            <div class="build-hint-pill" role="status" aria-live="polite">
              Placing {activeBuildLabel} — Click a nearby alley square (within reach)
            </div>
          )}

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

          {hud.phase === 'day' ? (
            <div class="build-bar" role="toolbar" aria-label="Daytime Building Bar">
              {BUILD_SLOTS.map(({ defenseType, label, hotkey }) => {
                const count = hud.defenseInventory[defenseType];
                const isSelected = hud.activeBuildDefense === defenseType;
                const isDisabled = count <= 0 && !isSelected;

                return (
                  <button
                    key={defenseType}
                    type="button"
                    class={`build-slot${isSelected ? ' is-selected' : ''}`}
                    disabled={isDisabled}
                    aria-pressed={isSelected}
                    onClick={() =>
                      bridge.dispatchIntent({
                        type: 'SELECT_BUILD_DEFENSE',
                        defenseType: isSelected ? null : defenseType,
                      })
                    }
                  >
                    {isDesktop && <span class="hotkey-badge">{hotkey}</span>}
                    <span class="build-slot-label">{label}</span>
                    <span class="build-slot-count">{count}</span>
                  </button>
                );
              })}

              {hud.activeBuildDefense !== null && (
                <button
                  type="button"
                  class="build-cancel-btn"
                  aria-label="Cancel Placement"
                  onClick={() =>
                    bridge.dispatchIntent({
                      type: 'SELECT_BUILD_DEFENSE',
                      defenseType: null,
                    })
                  }
                >
                  {isDesktop && <span class="hotkey-badge">Esc</span>}
                  <span>Cancel</span>
                </button>
              )}
            </div>
          ) : (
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
          )}
        </div>
      </footer>
    </div>
  );
}

import { useEffect, useState } from 'preact/hooks';
import type { BridgeState, GameBridge, HudSnapshot } from '../../bridge';
import { SKILLS, type DefenseType, type LightingMood } from '../../data';
import {
  isDocumentFullscreen,
  isFullscreenSupported,
  subscribeFullscreenChange,
  toggleDocumentFullscreen,
} from '../fullscreen';
import { ItemIcon } from './ItemIcon';
import { onPress } from './onPress';
import { TargetingButtons } from './TargetingButtons';
import { ToastArea } from './ToastArea';

interface HudOverlayProps {
  hud: HudSnapshot;
  bridge: GameBridge;
}

// TEMPORARY QA: lockable zones & lighting mood previews — remove after QA
const DEV_QA_ZONES = [2, 3, 4, 5] as const;
const DEV_QA_GIFTS = [
  { gift: 'riches', label: '+ Riches' },
  { gift: 'rare_items', label: '+ Rare items' },
] as const;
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

function readCompactViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  return hasCoarsePointer || window.innerHeight <= 540;
}

function FullscreenIcon({ active }: { active: boolean }) {
  if (active) {
    // Four inward corner brackets (exit fullscreen)
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          d="M9 3v6H3M15 3v6h6M9 21v-6H3M15 21v-6h6"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    );
  }

  // Four outward corner brackets (enter fullscreen)
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </svg>
  );
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers and plain-HTTP pages have no clipboard access: copy through a hidden field.
    const field = document.createElement('textarea');
    field.value = text;
    document.body.appendChild(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    return copied;
  }
}

// TEMPORARY QA: performance recorder — remove after performance work
function DevPerfControls({ hud, bridge }: HudOverlayProps) {
  const [copyLabel, setCopyLabel] = useState('Copy report');
  useEffect(() => setCopyLabel('Copy report'), [hud.devPerfReport]);
  return (
    <>
      <div class="dev-qa-divider" />
      {/* TEMPORARY QA: money and rare items for testing the shops */}
      {DEV_QA_GIFTS.map(({ gift, label }) => (
        <button
          key={gift}
          type="button"
          class="btn dev-zone-btn"
          onClick={() => bridge.dispatchIntent({ type: 'DEV_GIVE', gift })}
        >
          {label}
        </button>
      ))}
      <button
        type="button"
        class={`btn dev-zone-btn${hud.devPerfRecording ? ' is-unlocked' : ''}`}
        aria-pressed={hud.devPerfRecording}
        onClick={() => bridge.dispatchIntent({ type: 'DEV_TOGGLE_PERF_RECORDING' })}
      >
        {hud.devPerfRecording ? 'Stop' : 'Record perf'}
      </button>
      {hud.devPerfReport !== null && (
        <button
          type="button"
          class="btn dev-zone-btn"
          onClick={async () => {
            const copied = await copyText(hud.devPerfReport ?? '');
            setCopyLabel(copied ? 'Copied' : 'Copy failed');
          }}
        >
          {copyLabel}
        </button>
      )}
    </>
  );
}

export function HudOverlay({
  hud,
  toasts,
  bridge,
}: HudOverlayProps & { toasts: BridgeState['toasts'] }) {
  const [fullscreenSupported] = useState(() => isFullscreenSupported());
  const [isFullscreen, setIsFullscreen] = useState(() => isDocumentFullscreen());
  const [isCompactViewport, setIsCompactViewport] = useState(() => readCompactViewport());
  const [isDebugOpen, setIsDebugOpen] = useState(false);

  useEffect(() => {
    setIsFullscreen(isDocumentFullscreen());
    return subscribeFullscreenChange(setIsFullscreen);
  }, []);

  useEffect(() => {
    const handleResize = () => {
      setIsCompactViewport(readCompactViewport());
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const isMobileCompact = hud.inputMode === 'touch' || isCompactViewport;

  useEffect(() => {
    if (!isMobileCompact && isDebugOpen) {
      setIsDebugOpen(false);
    }
  }, [isMobileCompact, isDebugOpen]);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (hud.mana / Math.max(1, hud.maxMana)) * 100));
  const isDesktop = hud.inputMode === 'desktop';
  const isDuskReady = hud.phase === 'day' && hud.canStartNight && hud.isDusk;
  const activeLightOverride = hud.devLightingOverride ?? null;
  const fpsValue = Math.max(0, Math.round(hud.fps));

  const isTargeting = hud.targetingSkillId !== null;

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
            <div class="fps-badge" aria-label={`Frames per second: ${fpsValue}`}>
              {fpsValue} FPS
            </div>
            <div class="phase-pill">
              {hud.phase === 'day'
                ? `Day ${hud.dayNumber} · ${formatClock(hud.clockHours)}`
                : `Night ${hud.dayNumber} · ${hud.zombiesRemaining} Left`}
            </div>
            <div class="area-pill">{hud.currentAreaName}</div>
          </div>

          <div class="hud-resources">
            <div class="resource-pill res-gold" title="Gold" aria-label={`Gold ${hud.gold}`}>
              <ItemIcon icon="gold" />
              <strong>{hud.gold}</strong>
            </div>
            <div class="resource-pill res-faith" title="Faith" aria-label={`Faith ${hud.faith}`}>
              <ItemIcon icon="faith" />
              <strong>{hud.faith}</strong>
            </div>
            <div class="resource-pill res-relic" title="Relics" aria-label={`Relics ${hud.relics}`}>
              <ItemIcon icon="relic" />
              <strong>{hud.relics}</strong>
            </div>
            <div class="resource-pill res-score" title="Nights Survived">
              <span>Nights</span>
              <strong>{hud.nightsSurvived}</strong>
            </div>
          </div>
        </div>

        <ToastArea toasts={toasts} />

        <div class="hud-top-right">
          {/* TEMPORARY QA: collapsible Debug toggle on mobile */}
          {isMobileCompact && (
            <button
              type="button"
              class={`btn dev-debug-toggle${isDebugOpen ? ' is-open' : ''}`}
              aria-expanded={isDebugOpen}
              aria-controls="dev-debug-drawer"
              onClick={() => setIsDebugOpen((open) => !open)}
            >
              Debug
            </button>
          )}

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

          {fullscreenSupported && (
            <button
              type="button"
              class={`btn btn-icon hud-fullscreen-btn${isFullscreen ? ' is-active' : ''}`}
              aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              title={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              aria-pressed={isFullscreen}
              onClick={() => {
                void toggleDocumentFullscreen();
              }}
            >
              <FullscreenIcon active={isFullscreen} />
            </button>
          )}

          <div class="hud-corner">
            <button
              type="button"
              class={`btn hud-action-btn hud-keeper-btn${hud.hasUnseenGear ? ' has-news' : ''}`}
              aria-label={hud.hasUnseenGear ? 'Keeper, new items' : 'Keeper'}
              title="Equipment and skills (I)"
              onClick={() => bridge.dispatchIntent({ type: 'OPEN_PLAYER_SCREEN' })}
            >
              Keeper
            </button>

            <button
              type="button"
              class="btn btn-icon"
              aria-label="Pause Menu"
              onClick={() => bridge.dispatchIntent({ type: 'SET_PAUSED', paused: true })}
            >
              ☰
            </button>
          </div>
        </div>
      </header>

      {/* TEMPORARY QA: remove after zone mist & lighting mood testing */}
      {!isMobileCompact && (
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
          <DevPerfControls hud={hud} bridge={bridge} />
        </aside>
      )}

      {/* TEMPORARY QA: mobile collapsible drawer */}
      {isMobileCompact && isDebugOpen && (
        <aside
          id="dev-debug-drawer"
          class="dev-debug-drawer"
          aria-label="Temporary QA Controls"
        >
          <div class="dev-debug-drawer-header">
            <span class="dev-zone-header">DEV QA</span>
            <button
              type="button"
              class="btn dev-debug-close-btn"
              aria-label="Close Debug Panel"
              onClick={() => setIsDebugOpen(false)}
            >
              ✕
            </button>
          </div>

          <div class="dev-debug-zones-grid">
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
          </div>

          <div class="dev-qa-divider" />

          <div class="dev-debug-light-row" role="group" aria-label="Lighting Mood Preview">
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
          <DevPerfControls hud={hud} bridge={bridge} />
        </aside>
      )}

      <footer class="hud-bottom">
        <div class="hud-bottom-stack">
          {hud.phase === 'day' && activeBuildLabel && (
            <div class="build-hint-pill" role="status" aria-live="polite">
              Placing {activeBuildLabel} — Click a nearby alley square (within reach)
            </div>
          )}

          {isTargeting && isDesktop && (
            <div class="build-hint-pill target-hint" role="status">
              Left-click: cast · Right-click: cancel
            </div>
          )}

          <div class="vitals-group">
            <div class="vital-bar" aria-label={`HP ${hud.hp} of ${hud.maxHp}`}>
              <div class="vital-fill vital-hp" style={{ width: `${hpPct}%` }} />
              <span class="vital-text">
                HP {Math.ceil(hud.hp)}/{hud.maxHp}
                {hud.shieldHp > 0 && <span class="vital-shield"> +{hud.shieldHp}</span>}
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
                    title={label}
                    aria-label={`${label}, ${count}`}
                    aria-pressed={isSelected}
                    onClick={() =>
                      bridge.dispatchIntent({
                        type: 'SELECT_BUILD_DEFENSE',
                        defenseType: isSelected ? null : defenseType,
                      })
                    }
                  >
                    {isDesktop && <span class="hotkey-badge">{hotkey}</span>}
                    <ItemIcon icon={defenseType} />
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
                disabled={hud.potions.hp <= 0 || isTargeting}
                aria-label="Use HP Potion"
                {...onPress(() => bridge.dispatchIntent({ type: 'USE_POTION', potionType: 'hp' }))}
              >
                {isDesktop && <span class="hotkey-badge">Q</span>}
                <ItemIcon icon="hp_potion" />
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
                      title={slot.name ?? undefined}
                      aria-label={slot.name ? `${slot.name}, ${slot.manaCost} Mana` : 'Empty skill slot'}
                      disabled={
                        !slot.skillId ||
                        !slot.isReady ||
                        (isTargeting && SKILLS[slot.skillId].targeting === 'instant')
                      }
                      {...onPress(() =>
                        bridge.dispatchIntent({ type: 'USE_SKILL', slotIndex: slot.slotIndex }),
                      )}
                    >
                      {isDesktop && <span class="hotkey-badge">{slot.slotIndex + 1}</span>}
                      {slot.skillId ? (
                        <ItemIcon icon={slot.skillId} />
                      ) : (
                        <span class="slot-label">Empty</span>
                      )}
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
                disabled={hud.potions.mana <= 0 || isTargeting}
                aria-label="Use Mana Potion"
                {...onPress(() =>
                  bridge.dispatchIntent({ type: 'USE_POTION', potionType: 'mana' }),
                )}
              >
                {isDesktop && <span class="hotkey-badge">E</span>}
                <ItemIcon icon="mana_potion" />
                <span class="potion-count">{hud.potions.mana}</span>
              </button>
            </div>
          )}
        </div>
      </footer>

      {isTargeting && !isDesktop && <TargetingButtons bridge={bridge} />}
    </div>
  );
}

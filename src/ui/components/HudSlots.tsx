/** The buttons of the bottom edge, shared by the desktop bar and the touch corners. */
import type { DefenseType } from '../../data';
import { SKILLS } from '../../data';
import type { GameBridge, HudSnapshot } from '../../bridge';
import { ItemIcon } from './ItemIcon';
import { onPress } from './onPress';

interface SlotProps {
  hud: HudSnapshot;
  bridge: GameBridge;
  /** Desktop bar only: names the keys. */
  hotkeys?: boolean;
}

const BUILD_SLOTS = {
  iron_spikes: { label: 'Iron Spikes', hotkey: '1' },
  lantern_post: { label: 'Lantern Post', hotkey: '2' },
} as const;

const POTIONS = {
  hp: { label: 'Use HP Potion', hotkey: 'Q' },
  mana: { label: 'Use Mana Potion', hotkey: 'E' },
} as const;

/** By touch a button acts at once, also for a third finger; with a mouse on the click. */
const activate = (isTouch: boolean, action: () => void) =>
  isTouch ? onPress(action) : { onClick: action };

export function BuildSlot({
  hud,
  bridge,
  hotkeys = false,
  defenseType,
}: SlotProps & { defenseType: DefenseType }) {
  const { label, hotkey } = BUILD_SLOTS[defenseType];
  const count = hud.defenseInventory[defenseType];
  const isSelected = hud.activeBuildDefense === defenseType;
  const isDisabled = count <= 0 && !isSelected;
  return (
    <button
      type="button"
      class={`build-slot${isSelected ? ' is-selected' : ''}`}
      disabled={isDisabled}
      title={label}
      aria-label={`${label}, ${count}`}
      aria-pressed={isSelected}
      {...activate(!hotkeys, () => {
        // A disabled button still gets `pointerdown`.
        if (isDisabled) return;
        bridge.dispatchIntent({
          type: 'SELECT_BUILD_DEFENSE',
          defenseType: isSelected ? null : defenseType,
        });
      })}
    >
      {hotkeys && <span class="hotkey-badge">{hotkey}</span>}
      <ItemIcon icon={defenseType} />
      <span class="build-slot-count">{count}</span>
    </button>
  );
}

export function BuildCancel({ bridge, hotkeys = false }: Omit<SlotProps, 'hud'>) {
  return (
    <button
      type="button"
      class="build-cancel-btn"
      aria-label="Cancel Placement"
      {...activate(!hotkeys, () =>
        bridge.dispatchIntent({ type: 'SELECT_BUILD_DEFENSE', defenseType: null }),
      )}
    >
      {hotkeys && <span class="hotkey-badge">Esc</span>}
      <span>Cancel</span>
    </button>
  );
}

export function PotionButton({
  hud,
  bridge,
  hotkeys = false,
  potionType,
}: SlotProps & { potionType: 'hp' | 'mana' }) {
  const { label, hotkey } = POTIONS[potionType];
  return (
    <button
      type="button"
      class={`potion-btn potion-${potionType}`}
      disabled={hud.potions[potionType] <= 0 || hud.targetingSkillId !== null}
      aria-label={label}
      {...onPress(() => bridge.dispatchIntent({ type: 'USE_POTION', potionType }))}
    >
      {hotkeys && <span class="hotkey-badge">{hotkey}</span>}
      <ItemIcon icon={`${potionType}_potion`} />
      <span class="potion-count">{hud.potions[potionType]}</span>
    </button>
  );
}

export function SkillSlot({
  hud,
  bridge,
  hotkeys = false,
  slot,
}: SlotProps & { slot: HudSnapshot['skillSlots'][number] }) {
  const isTargeting = hud.targetingSkillId !== null;
  const cdPct =
    slot.cooldownTotalSec > 0
      ? Math.min(100, (slot.cooldownRemainingSec / slot.cooldownTotalSec) * 100)
      : 0;
  return (
    <button
      type="button"
      class={`skill-slot ${slot.isTargeting ? 'is-targeting' : ''} ${slot.skillId ? '' : 'is-empty'}`}
      title={slot.name ?? undefined}
      aria-label={slot.name ? `${slot.name}, ${slot.manaCost} Mana` : 'Empty skill slot'}
      disabled={
        !slot.skillId ||
        !slot.isReady ||
        (isTargeting && SKILLS[slot.skillId].targeting === 'instant')
      }
      {...onPress(() => bridge.dispatchIntent({ type: 'USE_SKILL', slotIndex: slot.slotIndex }))}
    >
      {hotkeys && <span class="hotkey-badge">{slot.slotIndex + 1}</span>}
      {slot.skillId ? <ItemIcon icon={slot.skillId} /> : <span class="slot-label">Empty</span>}
      {slot.manaCost > 0 && <span class="mana-badge">{slot.manaCost}</span>}
      {cdPct > 0 && <div class="cooldown-overlay" style={{ height: `${cdPct}%` }} />}
    </button>
  );
}

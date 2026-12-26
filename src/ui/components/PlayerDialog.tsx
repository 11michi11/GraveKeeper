import { useCallback, useState } from 'preact/hooks';
import type { ActiveDialog, GameBridge } from '../../bridge';
import {
  KEEPER_BASE_STATS,
  SKILL_LIST,
  type GearAction,
  type ItemRef,
  type SkillDefinition,
  type SkillId,
  type SkillSlotIndex,
} from '../../data';
import { getEquippedGun, getMaxMana } from '../../game/core/gear';
import { findItem, getInventory, type InventoryItem } from '../../game/core/inventory';
import { getSkillStats } from '../../game/core/skills';
import { describeItem } from '../itemInfo';
import { DialogFrame } from './DialogFrame';
import { DragGhost } from './DragGhost';
import { InventoryGrid } from './InventoryGrid';
import { describeState, ItemDialog } from './ItemDialog';
import { ItemIcon } from './ItemIcon';
import { ItemPicker, Tabs, type PickerItem } from './ItemPicker';
import { useMouseDrag } from './useMouseDrag';
import { useNotice } from './useNotice';

interface PlayerDialogProps {
  dialog: Extract<ActiveDialog, { kind: 'player' }>;
  bridge: GameBridge;
}

interface DragSource {
  readonly item: InventoryItem;
  /** Dragged out of the Gun or Spade slot, not out of the inventory. */
  readonly isSlot: boolean;
}

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];
/** PLACEHOLDER until a portrait is approved: first frame of the in-game Keeper. */
const KEEPER_SHEET_URL = 'assets/sprites/keeper_spritesheet.png';

/** Where supplies are used, for those whose description does not say it. */
const PLACE_HINT = 'Placed by day from the building bar.';

/** What equips an item; null for supplies. */
function getEquipAction({ ref }: InventoryItem): GearAction | null {
  switch (ref.kind) {
    case 'gun':
      return { kind: 'equip_gun', gunId: ref.gunId };
    case 'own_spade':
      return { kind: 'equip_rare_tool', itemId: null };
    case 'rare_spade':
      return { kind: 'equip_rare_tool', itemId: ref.itemId };
    default:
      return null;
  }
}

/** The one button of an item: equips it and closes its dialog. Supplies have none. */
function EquipButton({
  dialog,
  bridge,
  item,
  onDone,
}: PlayerDialogProps & { item: InventoryItem; onDone: () => void }) {
  const action = getEquipAction(item);
  if (!action) {
    return null;
  }
  const blocked = item.isInUse ? 'In use' : dialog.canChange ? null : 'Only by day';
  return (
    <button
      type="button"
      class="shop-action"
      disabled={blocked !== null}
      onClick={() => {
        bridge.dispatchIntent({ type: 'GEAR_ACTION', action });
        onDone();
      }}
    >
      {blocked ?? 'Equip'}
    </button>
  );
}

/** The Keeper with what is in use on the left, everything owned on the right. */
function EquipmentTab({
  dialog,
  onSelect,
  onPointerDown,
  dropArea,
}: PlayerDialogProps & {
  onSelect: (ref: ItemRef) => void;
  onPointerDown: (item: InventoryItem, event: PointerEvent) => void;
  /** Where the item being dragged can go. */
  dropArea: 'keeper' | 'inventory' | null;
}) {
  const { run } = dialog;
  const gun = findItem(run, { kind: 'gun', gunId: getEquippedGun(run).id })!;
  const spade = findItem(
    run,
    run.equippedRareTool
      ? { kind: 'rare_spade', itemId: run.equippedRareTool }
      : { kind: 'own_spade' },
  )!;
  const slot = (label: string, item: InventoryItem) => (
    <button
      type="button"
      class={`item-slot equipped-slot is-in-use${item.isRare ? ' is-rare' : ''}`}
      data-slot={label}
      title={item.name}
      aria-label={`${label}: ${item.name}, Lv ${item.level}`}
      onClick={() => onSelect(item.ref)}
      onPointerDown={(event) => onPointerDown(item, event)}
    >
      <span class="item-name">{describeItem(run, item.ref).shortName}</span>
      <ItemIcon icon={describeItem(run, item.ref).icon} />
      <span class="item-note">
        {label} · Lv {item.level}
      </span>
    </button>
  );

  return (
    <div class="equipment">
      <div
        class={`equipment-keeper${dropArea === 'keeper' ? ' is-drop-target' : ''}`}
        data-drop="keeper"
      >
        <div class="equipment-figure">
          {slot('Gun', gun)}
          <div class="keeper-portrait" style={{ backgroundImage: `url(${KEEPER_SHEET_URL})` }} />
          {slot('Spade', spade)}
        </div>
        <p class="equipment-stats">
          <span>Max HP {KEEPER_BASE_STATS.baseHp}</span>
          <span>Max Mana {getMaxMana(run)}</span>
        </p>
      </div>
      <div
        class={`equipment-items${dropArea === 'inventory' ? ' is-drop-target' : ''}`}
        data-drop="inventory"
      >
        <InventoryGrid
          run={run}
          items={getInventory(run)}
          onSelect={({ ref }) => onSelect(ref)}
          onPointerDown={onPointerDown}
        />
      </div>
    </div>
  );
}

function getSkillStatsLine(skill: SkillDefinition, level: number): string {
  if (level === 0) {
    const teacher = skill.branch === 'martial' ? 'Weapons Master' : 'Chapel Altar';
    return `Learn it at the ${teacher}`;
  }
  const { manaCost, cooldownSec } = getSkillStats(skill.id, level);
  const mana = manaCost > 0 ? `${manaCost} Mana · ` : '';
  const upgrade = level > 1 ? ` · Lv ${level}: ${skill.upgradeNotes[level - 2]}` : '';
  return `${mana}Wait ${cooldownSec} s${upgrade}`;
}

/** The 4 slots; without a selected skill they only show what is in them. */
function SkillSlots({ dialog, bridge, skillId }: PlayerDialogProps & { skillId: SkillId | null }) {
  const { run, canChange } = dialog;
  const isLearned = skillId !== null && run.skillLevels[skillId] !== undefined;
  return (
    <div class="shop-slots" role="group" aria-label="Skill slots">
      {SLOT_INDICES.map((slotIndex) => {
        const occupantId = run.skillLoadout[slotIndex];
        const isHere = skillId !== null && occupantId === skillId;
        return (
          <button
            key={slotIndex}
            type="button"
            class={`shop-slot${isHere ? ' is-selected' : ''}`}
            disabled={!isLearned || !canChange}
            aria-pressed={isHere}
            onClick={() =>
              skillId !== null &&
              bridge.dispatchIntent({
                type: 'GEAR_ACTION',
                action: { kind: 'place_skill', slotIndex, skillId },
              })
            }
          >
            {occupantId && <ItemIcon icon={occupantId} />}
            <span class="shop-item-text">
              <span class="shop-item-note">Slot {slotIndex + 1}</span>
              <span>{SKILL_LIST.find(({ id }) => id === occupantId)?.name ?? 'Empty'}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

function SkillsTab(props: PlayerDialogProps) {
  const { run, unlockedZone, canChange } = props.dialog;
  const items = SKILL_LIST.map((skill): PickerItem => {
    const level = run.skillLevels[skill.id] ?? 0;
    const lockedNote = skill.unlockZone <= unlockedZone ? 'Not learned' : `Zone ${skill.unlockZone}`;
    return {
      id: skill.id,
      name: skill.name,
      icon: skill.id,
      note: level > 0 ? `Lv ${level}` : lockedNote,
      isAvailable: level > 0,
      description: skill.description,
      stats: getSkillStatsLine(skill, level),
      actions: <SkillSlots {...props} skillId={skill.id} />,
    };
  });
  return (
    <div class="keeper-skills">
      <ItemPicker
        items={items}
        unselected={
          <>
            <div class="shop-detail">
              <p>{canChange ? 'Tap a skill, then the slot for it.' : 'Tap a skill to read about it.'}</p>
            </div>
            <SkillSlots {...props} skillId={null} />
          </>
        }
      />
    </div>
  );
}

/** The Keeper Screen: the only place where gear and skill slots are managed. */
export function PlayerDialog(props: PlayerDialogProps) {
  const { dialog, bridge } = props;
  const [openedRef, setOpenedRef] = useState<ItemRef | null>(null);
  const closeItem = useCallback(() => setOpenedRef(null), []);
  const opened = openedRef && findItem(dialog.run, openedRef);
  const notice = useNotice();
  const isGun = ({ ref }: InventoryItem) => ref.kind === 'gun';

  /** From the inventory onto the Keeper, or from a slot onto the item to swap with. */
  const drop = (source: DragSource, area: string | null, itemKey: string | null): boolean => {
    const refuse = (reason: string) => {
      notice.show(reason);
      return false;
    };
    if (area !== (source.isSlot ? 'inventory' : 'keeper')) return false;
    let { item } = source;
    if (source.isSlot) {
      const other = getInventory(dialog.run).find(({ key }) => key === itemKey);
      if (!other || !getEquipAction(other) || isGun(other) !== isGun(item)) {
        return refuse(isGun(item) ? 'Drop it on another gun' : 'Drop it on another spade');
      }
      item = other;
    }
    const action = getEquipAction(item);
    if (!action) return refuse('Cannot be equipped');
    if (item.isInUse) return refuse('In use');
    if (!dialog.canChange) return refuse('Only by day');
    bridge.dispatchIntent({ type: 'GEAR_ACTION', action });
    return true;
  };
  const { drag, start } = useMouseDrag(drop);
  const dropArea = !drag || drag.isReturning ? null : drag.source.isSlot ? 'inventory' : 'keeper';
  const isSupply = opened?.ref.kind === 'potion' || opened?.ref.kind === 'defense';

  return (
    <>
      <DialogFrame
        title="Keeper"
        subtitle={dialog.canChange ? 'Get ready for the night' : 'You can change this by day'}
        className="is-full is-keeper"
        onClose={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
      >
        <Tabs
          tabs={[
            {
              label: 'Equipment',
              content: (
                <>
                  <EquipmentTab
                    {...props}
                    onSelect={setOpenedRef}
                    onPointerDown={(item, event) =>
                      start(
                        { item, isSlot: (event.currentTarget as Element).matches('[data-slot]') },
                        describeItem(dialog.run, item.ref).icon,
                        event,
                      )
                    }
                    dropArea={dropArea}
                  />
                  {notice.element}
                </>
              ),
            },
            { label: 'Skills', content: <SkillsTab {...props} /> },
          ]}
        />
      </DialogFrame>
      <DragGhost drag={drag} />

      {opened && (
        <ItemDialog
          info={describeItem(dialog.run, opened.ref)}
          note={describeState(opened)}
          owned={isSupply ? opened.count : undefined}
          hint={opened.ref.kind === 'defense' ? PLACE_HINT : undefined}
          onClose={closeItem}
        >
          {!isSupply && <EquipButton {...props} item={opened} onDone={closeItem} />}
        </ItemDialog>
      )}
    </>
  );
}

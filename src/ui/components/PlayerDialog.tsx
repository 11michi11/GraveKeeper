import { useCallback, useState } from 'preact/hooks';
import type { ActiveDialog, GameBridge } from '../../bridge';
import {
  KEEPER_BASE_STATS,
  SKILL_LIST,
  type GearAction,
  type ItemRef,
  type SkillDefinition,
  type SkillSlotIndex,
} from '../../data';
import { getEquippedGun, getMaxMana } from '../../game/core/gear';
import { findItem, getInventory, type InventoryItem } from '../../game/core/inventory';
import { getSkillStats } from '../../game/core/skills';
import { describeItem } from '../itemInfo';
import { DialogFrame } from './DialogFrame';
import { InventoryGrid } from './InventoryGrid';
import { describeState, ItemDialog } from './ItemDialog';
import { ItemIcon } from './ItemIcon';
import { ItemPicker, Tabs, type PickerItem } from './ItemPicker';

interface PlayerDialogProps {
  dialog: Extract<ActiveDialog, { kind: 'player' }>;
  bridge: GameBridge;
}

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];
/** PLACEHOLDER until a portrait is approved: first frame of the in-game Keeper. */
const KEEPER_SHEET_URL = 'assets/sprites/keeper_spritesheet.png';

/** Where supplies are used, for those whose description does not say it. */
const PLACE_HINT = 'Placed by day from the building bar.';

/** The one button of an item: equips it and closes its dialog. Supplies have none. */
function EquipButton({
  dialog,
  bridge,
  item,
  onDone,
}: PlayerDialogProps & { item: InventoryItem; onDone: () => void }) {
  const { ref, isInUse } = item;
  if (ref.kind === 'potion' || ref.kind === 'defense') {
    return null;
  }
  const action: GearAction =
    ref.kind === 'gun'
      ? { kind: 'equip_gun', gunId: ref.gunId }
      : { kind: 'equip_rare_tool', itemId: ref.kind === 'rare_spade' ? ref.itemId : null };
  const blocked = isInUse ? 'In use' : dialog.canChange ? null : 'Only by day';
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
}: PlayerDialogProps & { onSelect: (ref: ItemRef) => void }) {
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
    >
      <span class="item-note">{label}</span>
      <ItemIcon icon={describeItem(run, item.ref).icon} />
      <span class="item-note">Lv {item.level}</span>
    </button>
  );

  return (
    <div class="equipment">
      <div class="equipment-keeper">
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
      <div class="equipment-items">
        <InventoryGrid
          run={run}
          items={getInventory(run)}
          onSelect={({ ref }) => onSelect(ref)}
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

function SkillsTab({ dialog, bridge }: PlayerDialogProps) {
  const { run, unlockedZone, canChange } = dialog;
  const firstLearned = SKILL_LIST.find(({ id }) => run.skillLevels[id] !== undefined);
  const items = SKILL_LIST.map((skill): PickerItem => {
    const level = run.skillLevels[skill.id] ?? 0;
    const lockedNote = skill.unlockZone <= unlockedZone ? 'Not learned' : `Zone ${skill.unlockZone}`;
    return {
      id: skill.id,
      name: skill.name,
      note: level > 0 ? `Lv ${level}` : lockedNote,
      isAvailable: level > 0,
      description: skill.description,
      stats: getSkillStatsLine(skill, level),
      actions: (
        <div class="shop-slots" role="group" aria-label="Skill slots">
          {SLOT_INDICES.map((slotIndex) => {
            const occupantId = run.skillLoadout[slotIndex];
            const isHere = occupantId === skill.id;
            return (
              <button
                key={slotIndex}
                type="button"
                class={`shop-slot${isHere ? ' is-selected' : ''}`}
                disabled={level === 0 || !canChange}
                aria-pressed={isHere}
                onClick={() =>
                  bridge.dispatchIntent({
                    type: 'GEAR_ACTION',
                    action: { kind: 'place_skill', slotIndex, skillId: skill.id },
                  })
                }
              >
                <span class="shop-item-note">Slot {slotIndex + 1}</span>
                <span>{SKILL_LIST.find(({ id }) => id === occupantId)?.name ?? 'Empty'}</span>
              </button>
            );
          })}
        </div>
      ),
    };
  });
  return (
    <div class="keeper-skills">
      <ItemPicker items={items} initialId={firstLearned?.id} />
    </div>
  );
}

/** The Keeper Screen: the only place where gear and skill slots are managed. */
export function PlayerDialog(props: PlayerDialogProps) {
  const { dialog, bridge } = props;
  const [openedRef, setOpenedRef] = useState<ItemRef | null>(null);
  const closeItem = useCallback(() => setOpenedRef(null), []);
  const opened = openedRef && findItem(dialog.run, openedRef);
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
            { label: 'Equipment', content: <EquipmentTab {...props} onSelect={setOpenedRef} /> },
            { label: 'Skills', content: <SkillsTab {...props} /> },
          ]}
        />
      </DialogFrame>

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

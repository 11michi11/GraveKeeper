import { useState } from 'preact/hooks';
import type { ActiveDialog, GameBridge } from '../../bridge';
import {
  FUNERAL_TOOLS,
  KEEPER_BASE_STATS,
  RARE_ITEMS,
  SKILL_LIST,
  type GearAction,
  type SkillDefinition,
  type SkillSlotIndex,
} from '../../data';
import { getFuneralDurationHours } from '../../game/core/dayLoop';
import { getDefenseCount } from '../../game/core/defenses';
import { getEquippedGun, getMaxMana, resolveWeapon } from '../../game/core/gear';
import { getSkillStats } from '../../game/core/skills';
import { describeGun } from '../itemInfo';
import { DialogFrame } from './DialogFrame';
import { ItemPicker, Tabs, type PickerItem } from './ItemPicker';

interface PlayerDialogProps {
  dialog: Extract<ActiveDialog, { kind: 'player' }>;
  bridge: GameBridge;
}

type GearSlot = 'gun' | 'spade';

const SLOT_INDICES: readonly SkillSlotIndex[] = [0, 1, 2, 3];
/** PLACEHOLDER until a portrait is approved: first frame of the in-game Keeper. */
const KEEPER_SHEET_URL = 'assets/sprites/keeper_spritesheet.png';

function EquipButton({
  dialog,
  bridge,
  action,
  label,
  isDisabled = false,
}: PlayerDialogProps & { action: GearAction; label: string; isDisabled?: boolean }) {
  return (
    <div class="shop-actions">
      <button
        type="button"
        class="shop-action"
        disabled={isDisabled || !dialog.canChange}
        onClick={() => bridge.dispatchIntent({ type: 'GEAR_ACTION', action })}
      >
        {label}
      </button>
    </div>
  );
}

function GunList(props: PlayerDialogProps) {
  const { run } = props.dialog;
  const equippedId = getEquippedGun(run).id;
  const items = run.guns.map(({ id, weaponId, level }): PickerItem => {
    const isInUse = id === equippedId;
    return {
      ...describeGun(weaponId, level),
      id: String(id),
      note: `Lv ${level}${isInUse ? ' · In use' : ''}`,
      isAvailable: true,
      actions: (
        <EquipButton
          {...props}
          action={{ kind: 'equip_gun', gunId: id }}
          label={isInUse ? 'In use' : 'Equip'}
          isDisabled={isInUse}
        />
      ),
    };
  });
  return <ItemPicker items={items} initialId={String(equippedId)} isLongList />;
}

function SpadeList(props: PlayerDialogProps) {
  const { run } = props.dialog;
  const spade = FUNERAL_TOOLS[run.funeralToolLevel]!;
  const rareSpades = run.ownedRareTools.map((itemId): PickerItem => {
    const isInUse = run.equippedRareTool === itemId;
    return {
      id: itemId,
      name: RARE_ITEMS[itemId].name,
      note: isInUse ? 'Rare · In use' : 'Rare',
      isAvailable: true,
      description: RARE_ITEMS[itemId].description,
      stats: `Funeral ${getFuneralDurationHours(run.funeralToolLevel, itemId)} h`,
      actions: (
        <EquipButton
          {...props}
          action={{ kind: 'equip_rare_tool', itemId: isInUse ? null : itemId }}
          label={isInUse ? 'Put away' : 'Equip'}
        />
      ),
    };
  });
  const items: PickerItem[] = [
    {
      id: 'spade',
      name: spade.name,
      note: `Lv ${spade.level}${run.equippedRareTool === null ? ' · In use' : ''}`,
      isAvailable: true,
      description:
        rareSpades.length > 0
          ? 'Your own spade. A rare spade is used instead: put it away to use this one.'
          : 'Your own spade. Zombies rarely drop a rare one with a bonus.',
      stats: `Funeral ${spade.hoursPerFuneral} h`,
    },
    ...rareSpades,
  ];
  return <ItemPicker items={items} initialId={run.equippedRareTool ?? 'spade'} isLongList />;
}

function EquipmentTab(props: PlayerDialogProps) {
  const { run } = props.dialog;
  const [openSlot, setOpenSlot] = useState<GearSlot>('gun');
  const spadeName = run.equippedRareTool
    ? RARE_ITEMS[run.equippedRareTool].name
    : FUNERAL_TOOLS[run.funeralToolLevel]!.name;
  const slots = [
    { slot: 'gun', label: 'Gun', name: resolveWeapon(getEquippedGun(run).weaponId).name },
    { slot: 'spade', label: 'Spade', name: spadeName },
  ] as const;

  return (
    <div class="gear">
      <div class="gear-keeper">
        <div class="gear-column">
          {slots.map(({ slot, label, name }) => (
            <button
              key={slot}
              type="button"
              class={`shop-slot gear-slot${slot === openSlot ? ' is-selected' : ''}`}
              aria-pressed={slot === openSlot}
              onClick={() => setOpenSlot(slot)}
            >
              <span class="shop-item-note">{label}</span>
              <span>{name}</span>
            </button>
          ))}
        </div>
        <div class="gear-portrait" style={{ backgroundImage: `url(${KEEPER_SHEET_URL})` }} />
        <div class="gear-column">
          <div class="gear-supply is-hp">
            <span class="shop-item-note">HP Potion</span>
            <strong>{run.potions.hp}</strong>
          </div>
          <div class="gear-supply is-mana">
            <span class="shop-item-note">Mana Potion</span>
            <strong>{run.potions.mana}</strong>
          </div>
        </div>
        <p class="gear-stats">
          Max HP {KEEPER_BASE_STATS.baseHp} · Max Mana {getMaxMana(run)}
          <br />
          Iron Spikes {getDefenseCount(run.defenseInventory, 'iron_spikes')} · Lantern Posts{' '}
          {getDefenseCount(run.defenseInventory, 'lantern_post')}
        </p>
      </div>
      <div class={`gear-list is-${openSlot}`} key={openSlot}>
        {openSlot === 'gun' ? <GunList {...props} /> : <SpadeList {...props} />}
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
  return <ItemPicker items={items} initialId={firstLearned?.id} />;
}

/** The Keeper Screen: the only place where gear and skill slots are managed. */
export function PlayerDialog(props: PlayerDialogProps) {
  return (
    <DialogFrame
      title="Keeper"
      subtitle={props.dialog.canChange ? 'Get ready for the night' : 'You can change this by day'}
      wide
      onClose={() => props.bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
    >
      <Tabs
        tabs={[
          { label: 'Equipment', content: <EquipmentTab {...props} /> },
          { label: 'Skills', content: <SkillsTab {...props} /> },
        ]}
      />
    </DialogFrame>
  );
}

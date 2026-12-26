import type { ActiveDialog } from '../../bridge';
import {
  KEEPER_BASE_STATS,
  SACRIFICIAL_ALTAR_CONFIG,
  SKILL_LIST,
  type SkillBranch,
} from '../../data';
import { getMaxMana } from '../../game/core/gear';
import { ActionButton, type ShopProps as BaseShopProps } from './ActionButton';
import { BlacksmithDialog } from './BlacksmithDialog';
import { DialogFrame } from './DialogFrame';
import { ItemPicker, Tabs, type PickerItem } from './ItemPicker';

type StationDialogData = Extract<ActiveDialog, { kind: 'station' }>;

interface ShopProps extends BaseShopProps {
  dialog: StationDialogData;
}

function SkillsTab({ branch, ...props }: ShopProps & { branch: SkillBranch }) {
  const { run, unlockedZone } = props.dialog;
  const items = SKILL_LIST.filter((skill) => skill.branch === branch).map((skill): PickerItem => {
    const level = run.skillLevels[skill.id] ?? 0;
    const isOpen = skill.unlockZone <= unlockedZone;
    const unlearnedNote = isOpen ? 'New' : `Zone ${skill.unlockZone}`;
    const mana = skill.manaCost > 0 ? `${skill.manaCost} Mana · ` : '';
    const [level2, level3] = skill.upgradeNotes;
    return {
      id: skill.id,
      name: skill.name,
      icon: skill.id,
      note: level > 0 ? `Lv ${level}` : unlearnedNote,
      isAvailable: isOpen,
      description: skill.description,
      stats: `${mana}Wait ${skill.cooldownSec} s · Lv 2: ${level2} · Lv 3: ${level3}`,
      actions: (
        <div class="shop-actions">
          <ActionButton
            {...props}
            label={level === 0 ? 'Learn' : `Upgrade to Lv ${level + 1}`}
            action={{ kind: 'improve_skill', skillId: skill.id }}
          />
        </div>
      ),
    };
  });
  return <ItemPicker items={items} />;
}

function SanctumTab(props: ShopProps) {
  const { run } = props.dialog;
  const items: PickerItem[] = [
    {
      id: 'mana',
      name: 'Max Mana',
      note: `Lv ${run.maxManaLevel}`,
      isAvailable: true,
      description: 'More Mana lets you use more holy skills each night.',
      stats: `Max Mana ${getMaxMana(run)}`,
      actions: (
        <div class="shop-actions">
          <ActionButton
            {...props}
            label={`+${KEEPER_BASE_STATS.maxManaPerLevel} Max Mana`}
            action={{ kind: 'upgrade_mana' }}
          />
        </div>
      ),
    },
  ];
  return <ItemPicker items={items} />;
}

function SacrificialAltar(props: ShopProps) {
  const { run } = props.dialog;
  const { faithPerRelic } = SACRIFICIAL_ALTAR_CONFIG;
  if (!run.sacrificialAltarUnlocked) {
    return (
      <>
        <div class="shop-detail">
          <p>
            The altar is closed. Open it once, then turn Relics into Faith here: each Relic gives{' '}
            {faithPerRelic} Faith.
          </p>
        </div>
        <div class="shop-actions">
          <ActionButton {...props} label="Open" action={{ kind: 'unlock_sacrificial_altar' }} />
        </div>
      </>
    );
  }
  const { relics } = run.wallet;
  return (
    <>
      <div class="shop-detail">
        <p>Each Relic gives {faithPerRelic} Faith. A Relic can also consecrate a grave.</p>
      </div>
      <div class="shop-actions">
        <ActionButton
          {...props}
          label={`Get ${faithPerRelic} Faith`}
          action={{ kind: 'sacrifice_relics', count: 1 }}
        />
        {relics > 1 && (
          <ActionButton
            {...props}
            label={`Get ${relics * faithPerRelic} Faith`}
            action={{ kind: 'sacrifice_relics', count: relics }}
          />
        )}
      </div>
    </>
  );
}

function StationBody({
  stationId,
  ...props
}: ShopProps & { stationId: Exclude<StationDialogData['stationId'], 'blacksmith'> }) {
  switch (stationId) {
    case 'weapons_master':
      return <SkillsTab {...props} branch="martial" />;
    case 'chapel_altar':
      return (
        <Tabs
          tabs={[
            { label: 'Spirit Skills', content: <SkillsTab {...props} branch="spirit" /> },
            { label: 'Sanctum', content: <SanctumTab {...props} /> },
          ]}
        />
      );
    case 'sacrificial_altar':
      return <SacrificialAltar {...props} />;
  }
}

export function StationDialog({ dialog, bridge }: ShopProps) {
  if (dialog.stationId === 'blacksmith') {
    return <BlacksmithDialog dialog={dialog} bridge={bridge} />;
  }
  const { gold, faith, relics } = dialog.run.wallet;
  const money = {
    weapons_master: `${gold} Gold`,
    chapel_altar: `${faith} Faith`,
    sacrificial_altar: `${relics} ${relics === 1 ? 'Relic' : 'Relics'} · ${faith} Faith`,
  }[dialog.stationId];
  return (
    <DialogFrame
      title={dialog.title}
      subtitle={money}
      wide
      onClose={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
    >
      <StationBody stationId={dialog.stationId} dialog={dialog} bridge={bridge} />
    </DialogFrame>
  );
}

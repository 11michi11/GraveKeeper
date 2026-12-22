import { useState } from 'preact/hooks';
import type { ActiveDialog, GameBridge } from '../../bridge';
import {
  DEFENSES,
  FIREARMS,
  FUNERAL_TOOLS,
  KEEPER_BASE_STATS,
  POTIONS,
  SACRIFICIAL_ALTAR_CONFIG,
  SKILL_LIST,
  TILE_SIZE,
  type DefenseType,
  type OwnedGun,
  type ShopAction,
  type SkillBranch,
} from '../../data';
import { getDefenseMaxDurability, getDefensePower } from '../../game/core/defenses';
import { getEquippedGun, getMaxMana } from '../../game/core/gear';
import { formatPrice, getGunSellValue, getShopQuote } from '../../game/core/shop';
import { DialogFrame } from './DialogFrame';
import { describeGun, ItemPicker, Tabs, type PickerItem } from './ItemPicker';

type StationDialogData = Extract<ActiveDialog, { kind: 'station' }>;

interface ShopProps {
  dialog: StationDialogData;
  bridge: GameBridge;
}

const GUNS_FOR_SALE = ['blunderbuss', 'crossbow'] as const;

/** Button that performs one station action in one tap and shows its price or why it is blocked. */
function ActionButton({
  dialog,
  bridge,
  action,
  label,
}: ShopProps & { action: ShopAction; label: string }) {
  const quote = getShopQuote(dialog.run, action, dialog.unlockedZone);
  const priceTone = quote.canAfford ? `is-${quote.currency}` : 'is-short';
  return (
    <button
      type="button"
      class="shop-action"
      disabled={quote.blocked !== null || !quote.canAfford}
      onClick={() => bridge.dispatchIntent({ type: 'SHOP_ACTION', action })}
    >
      <span>{quote.blocked ?? label}</span>
      {quote.blocked === null && quote.cost > 0 && (
        <span class={`shop-price ${priceTone}`}>{formatPrice(quote)}</span>
      )}
    </button>
  );
}

/** Selling cannot be undone, so it takes a second tap. */
function SellButton({ dialog, bridge, gun }: ShopProps & { gun: OwnedGun }) {
  const [isAsking, setIsAsking] = useState(false);
  const action: ShopAction = { kind: 'sell_gun', gunId: gun.id };
  const { blocked } = getShopQuote(dialog.run, action, dialog.unlockedZone);
  const gold = getGunSellValue(gun);
  return (
    <button
      type="button"
      class={`shop-action${isAsking ? ' is-asking' : ''}`}
      disabled={blocked !== null}
      onClick={() =>
        isAsking ? bridge.dispatchIntent({ type: 'SHOP_ACTION', action }) : setIsAsking(true)
      }
    >
      {isAsking ? (
        <span>Sell for {gold} Gold?</span>
      ) : (
        <>
          <span>{blocked ?? 'Sell'}</span>
          {blocked === null && <span class="shop-price is-gold">+{gold} Gold</span>}
        </>
      )}
    </button>
  );
}

function GunsTab(props: ShopProps) {
  const { run, unlockedZone } = props.dialog;
  const equippedId = getEquippedGun(run).id;
  const forSale = GUNS_FOR_SALE.map((weaponId): PickerItem => {
    const { unlockZone, buyCost } = FIREARMS[weaponId];
    const isOpen = unlockZone <= unlockedZone;
    return {
      ...describeGun(weaponId, 1),
      id: weaponId,
      note: isOpen ? `Buy: ${buyCost} Gold` : `Zone ${unlockZone}`,
      isAvailable: isOpen,
      actions: (
        <div class="shop-actions">
          <ActionButton {...props} label="Buy" action={{ kind: 'buy_weapon', weaponId }} />
        </div>
      ),
    };
  });
  const owned = run.guns.map(
    (gun): PickerItem => ({
      ...describeGun(gun.weaponId, gun.level),
      id: String(gun.id),
      note: `Lv ${gun.level}${gun.id === equippedId ? ' · In use' : ''}`,
      isAvailable: true,
      actions: (
        <div class="shop-actions">
          <ActionButton
            {...props}
            label={`Upgrade to Lv ${gun.level + 1}`}
            action={{ kind: 'upgrade_gun', gunId: gun.id }}
          />
          <SellButton key={`${gun.id}:${gun.level}`} {...props} gun={gun} />
        </div>
      ),
    }),
  );
  return <ItemPicker items={[...forSale, ...owned]} initialId={String(equippedId)} isLongList />;
}

function SpadesTab(props: ShopProps) {
  const { run } = props.dialog;
  const spade = FUNERAL_TOOLS[run.funeralToolLevel]!;
  const next = FUNERAL_TOOLS[run.funeralToolLevel + 1];
  const items: PickerItem[] = [
    {
      id: 'spade',
      name: spade.name,
      note: `Lv ${spade.level}`,
      isAvailable: true,
      description: 'A better spade makes every funeral shorter, so more fit into one day.',
      stats: `Funeral ${spade.hoursPerFuneral} h${
        next ? ` · Next: ${next.name}, ${next.hoursPerFuneral} h` : ''
      }`,
      actions: (
        <div class="shop-actions">
          <ActionButton
            {...props}
            label={`Upgrade to Lv ${spade.level + 1}`}
            action={{ kind: 'upgrade_spade' }}
          />
        </div>
      ),
    },
  ];
  return <ItemPicker items={items} />;
}

const DEFENSE_COPY: Record<
  DefenseType,
  { description: string; durability: string; power: string }
> = {
  iron_spikes: {
    description: 'Hurt and slow (35%) zombies that walk over them. Each hit wears them down.',
    durability: '+8 hits',
    power: '+5 damage',
  },
  lantern_post: {
    description: 'Zombies in its light are 20% slower and take 20% more damage.',
    durability: '+1 night',
    power: 'Wider light',
  },
};

function SuppliesTab(props: ShopProps) {
  const { run } = props.dialog;
  const potions = (['hp', 'mana'] as const).map(
    (potionType): PickerItem => ({
      id: potionType,
      name: POTIONS[potionType].name,
      note: `You have ${run.potions[potionType]}`,
      isAvailable: true,
      description: `Drink it at night to restore ${POTIONS[potionType].restoreAmount} ${
        potionType === 'hp' ? 'HP' : 'Mana'
      } at once.`,
      actions: (
        <div class="shop-actions">
          <ActionButton {...props} label="Buy" action={{ kind: 'buy_potion', potionType }} />
        </div>
      ),
    }),
  );
  const defenses = (['iron_spikes', 'lantern_post'] as const).map((defenseType): PickerItem => {
    const copy = DEFENSE_COPY[defenseType];
    const durability = getDefenseMaxDurability(run, defenseType);
    const power = getDefensePower(run, defenseType);
    return {
      id: defenseType,
      name: DEFENSES[defenseType].name,
      note: `You have ${run.defenseInventory[defenseType]}`,
      isAvailable: true,
      description: copy.description,
      stats:
        defenseType === 'iron_spikes'
          ? `Damage ${power} · Lasts ${durability} hits`
          : `Light ${power / TILE_SIZE} squares · Lasts ${durability} nights`,
      actions: (
        <div class="shop-actions">
          <ActionButton {...props} label="Buy" action={{ kind: 'buy_defense', defenseType }} />
          <ActionButton
            {...props}
            label={copy.durability}
            action={{ kind: 'upgrade_defense', defenseType, track: 'durability' }}
          />
          <ActionButton
            {...props}
            label={copy.power}
            action={{ kind: 'upgrade_defense', defenseType, track: 'power' }}
          />
        </div>
      ),
    };
  });
  return <ItemPicker items={[...potions, ...defenses]} />;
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
    {
      id: 'altar',
      name: 'Sacrificial Altar',
      note: run.sacrificialAltarUnlocked ? 'Open' : 'Closed',
      isAvailable: true,
      description: 'Opens the altar in the Courtyard, where you can turn Relics into Faith.',
      stats: `1 Relic gives ${SACRIFICIAL_ALTAR_CONFIG.faithPerRelic} Faith`,
      actions: (
        <div class="shop-actions">
          <ActionButton {...props} label="Open" action={{ kind: 'unlock_sacrificial_altar' }} />
        </div>
      ),
    },
  ];
  return <ItemPicker items={items} />;
}

function SacrificialAltar(props: ShopProps) {
  const { run } = props.dialog;
  const { faithPerRelic, unlockFaithCost } = SACRIFICIAL_ALTAR_CONFIG;
  if (!run.sacrificialAltarUnlocked) {
    return (
      <div class="shop-detail">
        <p>
          The altar is closed. Open it at the Chapel Altar for {unlockFaithCost} Faith, then turn
          Relics into Faith here.
        </p>
      </div>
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

function StationBody(props: ShopProps) {
  switch (props.dialog.stationId) {
    case 'blacksmith':
      return (
        <Tabs
          tabs={[
            { label: 'Guns', content: <GunsTab {...props} /> },
            { label: 'Spades', content: <SpadesTab {...props} /> },
            { label: 'Supplies', content: <SuppliesTab {...props} /> },
          ]}
        />
      );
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
  const { gold, faith, relics } = dialog.run.wallet;
  const money = {
    blacksmith: `${gold} Gold`,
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
      <StationBody dialog={dialog} bridge={bridge} />
    </DialogFrame>
  );
}

import { useCallback, useEffect, useState } from 'preact/hooks';
import type { ActiveDialog, GameBridge } from '../../bridge';
import type { ItemRef, ShopAction } from '../../data';
import { getDefenseStackCount } from '../../game/core/defenses';
import {
  findItem,
  getInventory,
  getItemKey,
  getSellPrice,
  type InventoryItem,
} from '../../game/core/inventory';
import { applyShopAction, formatPrice, getShopQuote } from '../../game/core/shop';
import { describeGood, describeItem, type BuyAction } from '../itemInfo';
import { ActionButton, type ShopProps } from './ActionButton';
import { DialogFrame } from './DialogFrame';
import { InventoryGrid } from './InventoryGrid';
import { describeState, ItemDialog } from './ItemDialog';
import { ItemIcon } from './ItemIcon';
import { StatList } from './StatList';
import { useMouseDrag } from './useMouseDrag';

const GOODS: readonly BuyAction[] = [
  { kind: 'buy_weapon', weaponId: 'blunderbuss' },
  { kind: 'buy_weapon', weaponId: 'crossbow' },
  { kind: 'buy_potion', potionType: 'hp' },
  { kind: 'buy_potion', potionType: 'mana' },
  { kind: 'buy_defense', defenseType: 'iron_spikes' },
  { kind: 'buy_defense', defenseType: 'lantern_post' },
];

const TABS = ['Shop', 'Upgrade'] as const;
type Tab = (typeof TABS)[number];

/** What the small item dialog shows. */
type Opened =
  | { readonly good: BuyAction }
  | { readonly item: ItemRef; readonly isAsking?: boolean };

type DragSource =
  | { readonly from: 'shop'; readonly good: BuyAction }
  | { readonly from: 'inventory'; readonly item: InventoryItem }
  | { readonly from: 'slot' };

const NOTICE_MS = 2200;

/** Guns and spades cannot be bought back once sold, so selling them is asked twice. */
const needsConfirm = ({ kind }: ItemRef) => kind !== 'potion' && kind !== 'defense';

/** How many the Keeper has of a supply the shop sells; undefined for guns. */
function getOwned({ dialog }: ShopProps, good: BuyAction): number | undefined {
  const { run, unlockedZone } = dialog;
  switch (good.kind) {
    case 'buy_weapon':
      return undefined;
    case 'buy_potion':
      return run.potions[good.potionType];
    case 'buy_defense':
      return getDefenseStackCount(run.defenseInventory, good.defenseType, unlockedZone);
  }
}

/** Selling cannot be undone for guns and spades, so those take a second tap. */
function SellButton({
  dialog,
  bridge,
  item,
  startAsking,
  onSold,
}: ShopProps & { item: InventoryItem; startAsking: boolean; onSold: () => void }) {
  const [isAsking, setIsAsking] = useState(startAsking);
  const action: ShopAction = { kind: 'sell_item', item: item.ref };
  const { blocked } = getShopQuote(dialog.run, action, dialog.unlockedZone);
  const gold = getSellPrice(dialog.run, item.ref);
  return (
    <button
      type="button"
      class={`shop-action${isAsking ? ' is-asking' : ''}`}
      disabled={blocked !== null}
      onClick={() => {
        if (needsConfirm(item.ref) && !isAsking) {
          setIsAsking(true);
          return;
        }
        bridge.dispatchIntent({ type: 'SHOP_ACTION', action });
        if (needsConfirm(item.ref) || item.count === 1) {
          onSold();
        }
      }}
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

function ShopGoods({
  dialog,
  onSelect,
  onPointerDown,
}: ShopProps & {
  onSelect: (good: BuyAction) => void;
  onPointerDown: (good: BuyAction, event: PointerEvent) => void;
}) {
  return (
    <>
      <div class="goods-grid">
        {GOODS.map((good) => {
          const { icon, name, level } = describeGood(good, dialog.unlockedZone);
          const quote = getShopQuote(dialog.run, good, dialog.unlockedZone);
          const isLocked = quote.blocked !== null;
          const price = isLocked ? quote.blocked!.replace('Opens in ', '') : formatPrice(quote);
          return (
            <button
              key={name}
              type="button"
              class={`item-slot${isLocked ? ' is-unavailable' : ''}`}
              data-good={name}
              title={name}
              aria-label={`${name}, ${price}`}
              onClick={() => onSelect(good)}
              onPointerDown={(event) => onPointerDown(good, event)}
            >
              <ItemIcon icon={icon} />
              <span class="item-notes">
                {good.kind === 'buy_defense' && <span class="item-note">Lv {level}</span>}
                <span class={`item-note shop-price ${quote.canAfford ? 'is-gold' : 'is-short'}`}>
                  {price}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p class="smithy-hint">Tap an item to buy it, or one of yours to sell it.</p>
    </>
  );
}

function UpgradeBench({
  dialog,
  bridge,
  slot,
  onTakeOut,
  onUpgraded,
  onPointerDown,
}: ShopProps & {
  slot: InventoryItem | null;
  onTakeOut: () => void;
  onUpgraded: (ref: ItemRef) => void;
  onPointerDown: (event: PointerEvent) => void;
}) {
  const info = slot && describeItem(dialog.run, slot.ref, true);
  return (
    <div class="upgrade-bench">
      <div class="upgrade-top">
        {slot && info ? (
          <button
            type="button"
            class={`item-slot upgrade-slot${slot.isInUse ? ' is-in-use' : ''}`}
            title={info.name}
            aria-label={`${info.name}, take it out`}
            onClick={onTakeOut}
            onPointerDown={onPointerDown}
          >
            <ItemIcon icon={info.icon} />
            <span class="item-note">Lv {info.level}</span>
          </button>
        ) : (
          <div class="item-slot upgrade-slot is-empty">
            <span class="item-note">Empty</span>
          </div>
        )}
        <p class="upgrade-text">
          {info ? info.description : 'Tap one of your items to put it here.'}
        </p>
      </div>
      {info && (
        <div class="upgrade-stats">
          <p class="stat-list">
            <span>
              Lv {info.level}
              {info.nextLevel !== null && (
                <strong class="stat-next"> → {info.nextLevel}</strong>
              )}
            </span>
          </p>
          <StatList stats={info.stats} />
        </div>
      )}
      <div class="shop-actions">
        {slot ? (
          <ActionButton
            dialog={dialog}
            bridge={bridge}
            label="Upgrade"
            action={{ kind: 'upgrade_item', item: slot.ref }}
            onDone={() =>
              // A defense moves to the stack of its new level.
              onUpgraded(
                slot.ref.kind === 'defense'
                  ? { ...slot.ref, level: (slot.ref.level + 1) as typeof slot.ref.level }
                  : slot.ref,
              )
            }
          />
        ) : (
          <button type="button" class="shop-action" disabled>
            Upgrade
          </button>
        )}
      </div>
    </div>
  );
}

export function BlacksmithDialog({
  dialog,
  bridge,
}: {
  dialog: Extract<ActiveDialog, { kind: 'station' }>;
  bridge: GameBridge;
}) {
  const props = { dialog, bridge };
  const { run, unlockedZone } = dialog;
  const [tab, setTab] = useState<Tab>('Shop');
  const [opened, setOpened] = useState<Opened | null>(null);
  /** Only a view: the run keeps owning the item. */
  const [slotRef, setSlotRef] = useState<ItemRef | null>(null);
  const [notice, setNotice] = useState<{ text: string; id: number } | null>(null);
  const closeItem = useCallback(() => setOpened(null), []);

  useEffect(() => {
    if (!notice) {
      return;
    }
    const timer = window.setTimeout(() => setNotice(null), NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const slot = slotRef && findItem(run, slotRef);
  const slotKey = slot && getItemKey(slot.ref);
  // The piece in the slot is not shown a second time.
  const items = getInventory(run).flatMap((item) => {
    if (item.key !== slotKey) {
      return [item];
    }
    return item.count > 1 ? [{ ...item, count: item.count - 1 }] : [];
  });

  const canEnterSlot = (ref: ItemRef) =>
    getShopQuote(run, { kind: 'upgrade_item', item: ref }, unlockedZone).blocked !==
    'Cannot be upgraded';

  /** False and a notice when the action is not possible. */
  const attempt = (action: ShopAction): boolean => {
    const result = applyShopAction(run, action, unlockedZone);
    if (!result.ok) {
      setNotice({ text: result.reason, id: performance.now() });
    }
    return result.ok;
  };

  const drop = (source: DragSource, area: string | null): boolean => {
    if (source.from === 'slot') {
      if (area !== 'inventory') return false;
      setSlotRef(null);
      return true;
    }
    if (source.from === 'shop') {
      if (area !== 'inventory' || !attempt(source.good)) return false;
      bridge.dispatchIntent({ type: 'SHOP_ACTION', action: source.good });
      return true;
    }
    if (area !== 'left') return false;
    const { ref } = source.item;
    if (tab === 'Upgrade') {
      if (!canEnterSlot(ref)) {
        setNotice({ text: 'Cannot be upgraded', id: performance.now() });
        return false;
      }
      setSlotRef(ref);
      return true;
    }
    const sale: ShopAction = { kind: 'sell_item', item: ref };
    if (!attempt(sale)) return false;
    if (needsConfirm(ref)) {
      setOpened({ item: ref, isAsking: true });
    } else {
      bridge.dispatchIntent({ type: 'SHOP_ACTION', action: sale });
    }
    return true;
  };
  const { drag, start } = useMouseDrag(drop);

  const dropClass = (area: 'left' | 'inventory') => {
    if (!drag || drag.isReturning) return '';
    const accepts = drag.source.from === 'inventory' ? 'left' : 'inventory';
    return area === accepts ? ' is-drop-target' : '';
  };

  const changeTab = (next: Tab) => {
    setTab(next);
    setSlotRef(null);
  };

  const openedItem = opened && 'item' in opened ? findItem(run, opened.item) : null;

  return (
    <>
      <DialogFrame
        title={dialog.title}
        subtitle={`${run.wallet.gold} Gold`}
        className="is-full"
        onClose={() => bridge.dispatchIntent({ type: 'CLOSE_DIALOG' })}
      >
        <div class="smithy">
          <section class={`smithy-left${dropClass('left')}`} data-drop="left">
            <div class="shop-tabs" role="tablist">
              {TABS.map((label) => (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={label === tab}
                  class={`shop-tab${label === tab ? ' is-selected' : ''}`}
                  onClick={() => changeTab(label)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div class="smithy-panel" role="tabpanel">
              {tab === 'Shop' ? (
                <ShopGoods
                  {...props}
                  onSelect={(good) => setOpened({ good })}
                  onPointerDown={(good, event) =>
                    start({ from: 'shop', good }, describeGood(good, unlockedZone).icon, event)
                  }
                />
              ) : (
                <UpgradeBench
                  {...props}
                  slot={slot}
                  onTakeOut={() => setSlotRef(null)}
                  onUpgraded={setSlotRef}
                  onPointerDown={(event) => start({ from: 'slot' }, describeItem(run, slot!.ref).icon, event)}
                />
              )}
            </div>
          </section>
          <section class={`smithy-right${dropClass('inventory')}`} data-drop="inventory">
            <InventoryGrid
              run={run}
              items={items}
              onSelect={({ ref }) => setOpened({ item: ref })}
              isDimmed={tab === 'Upgrade' ? ({ ref }) => !canEnterSlot(ref) : undefined}
              onPointerDown={(item, event) =>
                start({ from: 'inventory', item }, describeItem(run, item.ref).icon, event)
              }
            />
          </section>
          <div class="smithy-notice" role="status">
            {notice && <span>{notice.text}</span>}
          </div>
        </div>
      </DialogFrame>

      {drag && (
        <div
          class={`drag-ghost${drag.isReturning ? ' is-returning' : ''}`}
          style={{ left: `${drag.x}px`, top: `${drag.y}px` }}
          aria-hidden="true"
        >
          <ItemIcon icon={drag.icon} />
        </div>
      )}

      {opened && 'good' in opened && (
        <ItemDialog
          info={describeGood(opened.good, unlockedZone)}
          owned={getOwned(props, opened.good)}
          onClose={closeItem}
        >
          <ActionButton
            {...props}
            label="Buy"
            action={opened.good}
            onDone={opened.good.kind === 'buy_weapon' ? closeItem : undefined}
          />
        </ItemDialog>
      )}

      {openedItem && opened && 'item' in opened && (
        <ItemDialog
          info={describeItem(run, openedItem.ref)}
          note={describeState(openedItem)}
          owned={needsConfirm(openedItem.ref) ? undefined : openedItem.count}
          onClose={closeItem}
        >
          {tab === 'Shop' ? (
            <SellButton
              key={openedItem.key}
              {...props}
              item={openedItem}
              startAsking={opened.isAsking ?? false}
              onSold={closeItem}
            />
          ) : (
            <button
              type="button"
              class="shop-action"
              disabled={!canEnterSlot(openedItem.ref)}
              onClick={() => {
                setSlotRef(openedItem.ref);
                closeItem();
              }}
            >
              {canEnterSlot(openedItem.ref) ? 'Upgrade' : 'Cannot be upgraded'}
            </button>
          )}
        </ItemDialog>
      )}
    </>
  );
}

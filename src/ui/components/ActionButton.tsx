import type { GameBridge } from '../../bridge';
import type { ShopAction, ZoneId } from '../../data';
import type { DaySimulationState } from '../../game/core/graves';
import { formatPrice, getShopQuote } from '../../game/core/shop';

export interface ShopProps {
  dialog: { readonly run: DaySimulationState; readonly unlockedZone: ZoneId };
  bridge: GameBridge;
}

/** Button that performs one station action in one tap and shows its price or why it is blocked. */
export function ActionButton({
  dialog,
  bridge,
  action,
  label,
  onDone,
}: ShopProps & { action: ShopAction; label: string; onDone?: () => void }) {
  const quote = getShopQuote(dialog.run, action, dialog.unlockedZone);
  const priceTone = quote.canAfford ? `is-${quote.currency}` : 'is-short';
  return (
    <button
      type="button"
      class="shop-action"
      disabled={quote.blocked !== null || !quote.canAfford}
      onClick={() => {
        bridge.dispatchIntent({ type: 'SHOP_ACTION', action });
        onDone?.();
      }}
    >
      <span>{quote.blocked ?? label}</span>
      {quote.blocked === null && quote.cost > 0 && (
        <span class={`shop-price ${priceTone}`}>{formatPrice(quote)}</span>
      )}
    </button>
  );
}

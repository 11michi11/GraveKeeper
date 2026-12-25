import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import type { InventoryItem } from '../../game/core/inventory';
import type { ItemInfo } from '../itemInfo';
import { DialogFrame } from './DialogFrame';
import { ItemIcon } from './ItemIcon';
import { StatList } from './StatList';

interface ItemDialogProps {
  info: ItemInfo;
  /** Short state beside the level, e.g. `In use`. */
  note?: string;
  /** How many the Keeper has; shown for supplies. */
  owned?: number;
  /** One more line under the description. */
  hint?: string;
  onClose: () => void;
  /** The one button, if the screen offers one. */
  children?: ComponentChildren;
}

/** Short state of an owned item, e.g. `Rare · In use`. */
export function describeState({ isRare, isInUse }: InventoryItem): string {
  return [isRare && 'Rare', isInUse && 'In use'].filter(Boolean).join(' · ');
}

/**
 * Small dialog on top of a screen with one item. Render it beside that screen's dialog, not inside
 * it, so its clicks do not reach the screen below.
 */
export function ItemDialog({ info, note, owned, hint, onClose, children }: ItemDialogProps) {
  // `Esc` closes only this dialog: caught before the game and the app see it.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const subtitle = [info.level === null ? '' : `Lv ${info.level}`, note]
    .filter(Boolean)
    .join(' · ');
  return (
    <DialogFrame
      title={info.name}
      subtitle={subtitle || undefined}
      className="is-item-dialog"
      onClose={onClose}
    >
      <div class="shop-detail">
        <div class="item-summary">
          <ItemIcon icon={info.icon} />
          <p>{info.description}</p>
        </div>
        <StatList stats={info.stats} />
        {hint !== undefined && <p class="shop-stats">{hint}</p>}
        {owned !== undefined && <p class="shop-stats">You have {owned}</p>}
      </div>
      {children && <div class="shop-actions">{children}</div>}
    </DialogFrame>
  );
}

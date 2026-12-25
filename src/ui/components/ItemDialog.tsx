import type { ComponentChildren } from 'preact';
import { useEffect } from 'preact/hooks';
import type { ItemInfo } from '../itemInfo';
import { DialogFrame } from './DialogFrame';
import { StatList } from './StatList';

interface ItemDialogProps {
  info: ItemInfo;
  /** Short state beside the level, e.g. `In use`. */
  note?: string;
  /** How many the Keeper has; shown for supplies. */
  owned?: number;
  onClose: () => void;
  /** The one button. */
  children: ComponentChildren;
}

/**
 * Small dialog on top of a screen with one item. Render it beside that screen's dialog, not inside
 * it, so its clicks do not reach the screen below.
 */
export function ItemDialog({ info, note, owned, onClose, children }: ItemDialogProps) {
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
        <p>{info.description}</p>
        <StatList stats={info.stats} />
        {owned !== undefined && <p class="shop-stats">You have {owned}</p>}
      </div>
      <div class="shop-actions">{children}</div>
    </DialogFrame>
  );
}

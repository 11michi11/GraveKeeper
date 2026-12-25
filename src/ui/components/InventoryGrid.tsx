import type { DaySimulationState } from '../../game/core/graves';
import type { InventoryItem } from '../../game/core/inventory';
import { describeItem } from '../itemInfo';
import { ItemIcon } from './ItemIcon';

interface InventoryGridProps {
  run: DaySimulationState;
  items: readonly InventoryItem[];
  onSelect: (item: InventoryItem) => void;
  /** Items the current screen cannot use; they stay tappable. */
  isDimmed?: (item: InventoryItem) => boolean;
  onPointerDown?: (item: InventoryItem, event: PointerEvent) => void;
}

/** Everything the Keeper owns. Only this box may scroll. */
export function InventoryGrid({
  run,
  items,
  onSelect,
  isDimmed,
  onPointerDown,
}: InventoryGridProps) {
  return (
    <div class="inventory-grid is-long-list" role="group" aria-label="Inventory">
      {items.map((item) => {
        const { key, name, level, count, isInUse, isRare } = item;
        const { icon, shortName } = describeItem(run, item.ref);
        const levelText = level === null ? '' : `Lv ${level}`;
        const classes = [
          'item-slot',
          isInUse && 'is-in-use',
          isRare && 'is-rare',
          isDimmed?.(item) && 'is-unavailable',
        ];
        return (
          <button
            key={key}
            type="button"
            class={classes.filter(Boolean).join(' ')}
            data-item={key}
            title={name}
            aria-label={[name, levelText, count > 1 && `×${count}`, isInUse && 'in use']
              .filter(Boolean)
              .join(', ')}
            onClick={() => onSelect(item)}
            onPointerDown={(event) => onPointerDown?.(item, event)}
          >
            <span class="item-name">{shortName}</span>
            <ItemIcon icon={icon} />
            {(levelText || count > 1) && (
              <span class="item-note">
                {[levelText, count > 1 && `×${count}`].filter(Boolean).join(' ')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

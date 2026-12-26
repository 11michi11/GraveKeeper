import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { ItemIconId } from '../itemInfo';
import { ItemIcon } from './ItemIcon';

export interface PickerItem {
  readonly id: string;
  readonly name: string;
  readonly icon?: ItemIconId;
  /** Short state under the name, e.g. `Lv 2` or `Zone 3`. */
  readonly note: string;
  readonly isAvailable: boolean;
  readonly description: string;
  readonly stats?: string;
  readonly actions?: ComponentChildren;
}

interface ItemPickerProps {
  items: readonly PickerItem[];
  /** Shown until something is selected; without it the first item is selected at once. */
  unselected?: ComponentChildren;
}

/** Selectable tiles with the details and buttons of the selected one below. */
export function ItemPicker({ items, unselected }: ItemPickerProps) {
  const [selectedId, setSelectedId] = useState<string>();
  const selected =
    items.find(({ id }) => id === selectedId) ?? (unselected === undefined ? items[0] : undefined);

  return (
    <>
      <div class="shop-items" role="radiogroup" aria-label="Items">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={item === selected}
            class={`shop-item${item === selected ? ' is-selected' : ''}${
              item.isAvailable ? '' : ' is-unavailable'
            }`}
            onClick={() => setSelectedId(item.id)}
          >
            {item.icon && <ItemIcon icon={item.icon} />}
            <span class="shop-item-text">
              <span>{item.name}</span>
              <span class="shop-item-note">{item.note}</span>
            </span>
          </button>
        ))}
      </div>
      {selected ? (
        <>
          <div class="shop-detail">
            <p>{selected.description}</p>
            {selected.stats !== undefined && <p class="shop-stats">{selected.stats}</p>}
          </div>
          {selected.actions}
        </>
      ) : (
        unselected
      )}
    </>
  );
}

export function Tabs({ tabs }: { tabs: readonly { label: string; content: ComponentChildren }[] }) {
  const [index, setIndex] = useState(0);
  return (
    <>
      <div class="shop-tabs" role="tablist">
        {tabs.map(({ label }, i) => (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={i === index}
            class={`shop-tab${i === index ? ' is-selected' : ''}`}
            onClick={() => setIndex(i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div key={index} role="tabpanel">
        {tabs[index]!.content}
      </div>
    </>
  );
}

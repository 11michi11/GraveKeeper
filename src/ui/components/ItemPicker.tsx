import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

export interface PickerItem {
  readonly id: string;
  readonly name: string;
  /** Short state under the name, e.g. `Lv 2` or `Zone 3`. */
  readonly note: string;
  readonly isAvailable: boolean;
  readonly description: string;
  readonly stats?: string;
  readonly actions?: ComponentChildren;
}

interface ItemPickerProps {
  items: readonly PickerItem[];
  initialId?: string;
  /** For lists without a size limit: the tiles scroll inside their own box. */
  isLongList?: boolean;
}

/** Selectable tiles with the details and buttons of the selected one below. */
export function ItemPicker({ items, initialId, isLongList = false }: ItemPickerProps) {
  const [selectedId, setSelectedId] = useState(initialId);
  const selected =
    items.find(({ id }) => id === selectedId) ??
    items.find(({ id }) => id === initialId) ??
    items[0]!;

  const listRef = useRef<HTMLDivElement>(null);
  // A long list opens at the selected item, which may lie below the visible part.
  useEffect(() => {
    const list = listRef.current;
    const tile = list?.querySelector<HTMLElement>('.is-selected');
    if (list && tile) {
      const hiddenPx = tile.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom;
      list.scrollTop += Math.max(0, hiddenPx);
    }
  }, []);

  return (
    <>
      <div
        ref={listRef}
        class={`shop-items${isLongList ? ' is-long-list' : ''}`}
        role="radiogroup"
        aria-label="Items"
      >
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
            <span>{item.name}</span>
            <span class="shop-item-note">{item.note}</span>
          </button>
        ))}
      </div>
      <div class="shop-detail">
        <p>{selected.description}</p>
        {selected.stats !== undefined && <p class="shop-stats">{selected.stats}</p>}
      </div>
      {selected.actions}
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

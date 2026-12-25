import { ItemIcon } from './ItemIcon';
import type { Drag } from './useMouseDrag';

/** The dragged item under the pointer. Render it beside the dialog, not inside it. */
export function DragGhost({ drag }: { drag: Drag<unknown> | null }) {
  return (
    drag && (
      <div
        class={`drag-ghost${drag.isReturning ? ' is-returning' : ''}`}
        style={{ left: `${drag.x}px`, top: `${drag.y}px` }}
        aria-hidden="true"
      >
        <ItemIcon icon={drag.icon} />
      </div>
    )
  );
}

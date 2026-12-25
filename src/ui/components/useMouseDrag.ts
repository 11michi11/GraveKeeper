import { useEffect, useRef, useState } from 'preact/hooks';
import type { ItemIconId } from '../itemInfo';

const DRAG_START_PX = 6;
const SNAP_BACK_MS = 150;

export interface Drag<T> {
  readonly source: T;
  /** Picture of the ghost that follows the pointer. */
  readonly icon: ItemIconId;
  readonly x: number;
  readonly y: number;
  readonly isReturning: boolean;
}

/** Eats the click that the browser sends after a drag, wherever the button was released. */
function swallowNextClick(): void {
  const swallow = (event: Event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  const remove = () => {
    window.removeEventListener('click', swallow, true);
    window.removeEventListener('pointerup', removeLater, true);
    window.removeEventListener('pointerdown', remove, true);
  };
  const removeLater = () => void window.setTimeout(remove);
  window.addEventListener('click', swallow, true);
  window.addEventListener('pointerup', removeLater, true);
  window.addEventListener('pointerdown', remove, true);
}

/**
 * Drag and drop for the mouse only; touch keeps its taps and scrolling. Drop areas carry
 * `data-drop`; `itemKey` is the inventory item under the pointer.
 * `onDrop` returns false to send the ghost back.
 */
export function useMouseDrag<T>(
  onDrop: (source: T, area: string | null, itemKey: string | null) => boolean,
) {
  const [drag, setDrag] = useState<Drag<T> | null>(null);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  const stopRef = useRef<() => void>(() => {});
  const returnTimer = useRef(0);

  const cleanUp = () => {
    stopRef.current();
    window.clearTimeout(returnTimer.current);
  };
  useEffect(() => cleanUp, []);

  const start = (source: T, icon: ItemIconId, down: PointerEvent) => {
    if (down.pointerType !== 'mouse' || down.button !== 0) {
      return;
    }
    cleanUp();
    let isDragging = false;
    const move = (event: PointerEvent) => {
      const { clientX: x, clientY: y } = event;
      if (!isDragging) {
        if (Math.hypot(x - down.clientX, y - down.clientY) < DRAG_START_PX) {
          return;
        }
        isDragging = true;
        swallowNextClick();
      }
      setDrag({ source, icon, x, y, isReturning: false });
    };
    const cancel = () => {
      stop();
      setDrag(null);
    };
    const up = (event: PointerEvent) => {
      stop();
      if (!isDragging) {
        return;
      }
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const area = target?.closest<HTMLElement>('[data-drop]')?.dataset.drop ?? null;
      const itemKey = target?.closest<HTMLElement>('[data-item]')?.dataset.item ?? null;
      if (dropRef.current(source, area, itemKey)) {
        setDrag(null);
        return;
      }
      setDrag({ source, icon, x: down.clientX, y: down.clientY, isReturning: true });
      returnTimer.current = window.setTimeout(() => setDrag(null), SNAP_BACK_MS);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isDragging) {
        event.preventDefault();
        event.stopPropagation();
        cancel();
      }
    };
    const stop = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
      window.removeEventListener('keydown', onKeyDown, true);
    };
    stopRef.current = stop;
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    window.addEventListener('keydown', onKeyDown, true);
  };

  return { drag, start };
}

/**
 * Fires as soon as a finger or mouse button goes down. Phones send no click for a second finger
 * while the thumbs hold the sticks, so combat buttons cannot rely on clicks; those still work
 * for the keyboard.
 */
export function onPress(action: () => void) {
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button === 0) {
        action();
      }
    },
    onClick: (e: MouseEvent) => {
      if (e.detail === 0) {
        action();
      }
    },
  };
}

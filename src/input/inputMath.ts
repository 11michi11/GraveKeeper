import type { Phase, Vec2 } from '../data';

export const STICK_MAX_RADIUS = 56;
export const STICK_DEADZONE = 0.15;
export const RIGHT_STICK_FIRE_THRESHOLD = 0.65;
export const TAP_MAX_DRAG_PX = 16;
/** By day a mouse button held this long fires the gun instead of selecting a square. */
export const DAY_FIRE_HOLD_SEC = 0.18;

/** Whether a held left button fires. In Build Mode a press only places the structure. */
export function isMousePressFiring(phase: Phase, isBuildMode: boolean, heldSec: number): boolean {
  return !isBuildMode && (phase === 'night' || heldSec >= DAY_FIRE_HOLD_SEC);
}

/** Whether releasing the left button selects the square under the pointer. */
export function isMouseReleaseSelecting(
  phase: Phase,
  isBuildMode: boolean,
  heldSec: number,
  dragPx: number,
  hasFired: boolean,
): boolean {
  return (
    phase === 'day' &&
    !hasFired &&
    !isMousePressFiring(phase, isBuildMode, heldSec) &&
    dragPx <= TAP_MAX_DRAG_PX
  );
}

export function normalizeStickVector(
  dx: number,
  dy: number,
  maxRadius = STICK_MAX_RADIUS,
  deadzone = STICK_DEADZONE,
): { x: number; y: number; magnitude: number } {
  const dist = Math.hypot(dx, dy);
  if (dist <= 0 || maxRadius <= 0) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const rawMag = Math.min(1, dist / maxRadius);
  if (rawMag < deadzone) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const scaledMag = (rawMag - deadzone) / (1 - deadzone);
  const nx = dx / dist;
  const ny = dy / dist;
  return {
    x: nx * scaledMag,
    y: ny * scaledMag,
    magnitude: rawMag,
  };
}

export function normalizeDigitalAxes(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len === 0) {
    return { x: 0, y: 0 };
  }
  return { x: x / len, y: y / len };
}

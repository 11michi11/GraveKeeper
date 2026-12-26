/** Camera zoom: automatic for the screen size, times the level chosen with the mouse wheel. */

export const ZOOM_STORAGE_KEY = 'gravekeeper_zoom_level';
export const MIN_ZOOM_LEVEL = 0.75;
export const MAX_ZOOM_LEVEL = 1.5;

/** The shorter screen side shows at least this many world pixels, about 10 squares. */
const MIN_VIEW_PX = 656;
/** One mouse notch, in wheel pixels; a single event never counts for more. */
const NOTCH_PX = 100;
const ZOOM_PER_NOTCH = 1.1;
/** `WheelEvent.deltaMode` 0 is pixels, 1 lines, 2 pages. */
const PX_PER_DELTA_UNIT = [1, 33, 800];

export function getAutoZoom(width: number, height: number): number {
  const side = Math.min(width, height);
  return side > 0 ? Math.min(1, side / MIN_VIEW_PX) : 1;
}

export function clampZoomLevel(level: number): number {
  return Math.min(MAX_ZOOM_LEVEL, Math.max(MIN_ZOOM_LEVEL, level));
}

/** The level after one wheel event; wheel up (negative) is closer. */
export function getNextZoomLevel(level: number, deltaY: number, deltaMode = 0): number {
  const px = deltaY * (PX_PER_DELTA_UNIT[deltaMode] ?? 1);
  const limited = Math.min(NOTCH_PX, Math.max(-NOTCH_PX, px));
  return clampZoomLevel(level * ZOOM_PER_NOTCH ** (-limited / NOTCH_PX));
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof globalThis.localStorage !== 'undefined' ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function loadZoomLevel(storage?: Pick<Storage, 'getItem'> | null): number {
  const target = storage === undefined ? getDefaultStorage() : storage;
  try {
    const level = Number.parseFloat(target?.getItem(ZOOM_STORAGE_KEY) ?? '');
    return Number.isFinite(level) && level > 0 ? clampZoomLevel(level) : 1;
  } catch {
    return 1;
  }
}

export function saveZoomLevel(level: number, storage?: Pick<Storage, 'setItem'> | null): void {
  const target = storage === undefined ? getDefaultStorage() : storage;
  try {
    target?.setItem(ZOOM_STORAGE_KEY, String(level));
  } catch {
    // A full or blocked storage only loses the setting.
  }
}

/**
 * Position and scale for an object with scroll factor 0, so that its own coordinates are screen
 * pixels. Phaser still zooms such an object around the middle of the screen.
 */
export function getScreenPin(width: number, height: number, zoom: number) {
  const scale = 1 / zoom;
  return { x: (width / 2) * (1 - scale), y: (height / 2) * (1 - scale), scale };
}

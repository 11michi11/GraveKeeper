import { describe, expect, it } from 'vitest';
// @ts-expect-error A plain script without types.
import { cleanUp, countResidue, cutOut, getMargins, mirror, OUTLINE, place } from '../scripts/art/convert.mjs';

const KEYS = { cyan: [0, 255, 255], magenta: [255, 0, 255] } as const;
const SIZE = 40;
const AREA = { x: 0, y: 0, width: SIZE, height: SIZE };
const STEEL = [150, 150, 145];

/** A steel ring with a dark outline: background outside and in the middle, mixed pixels between. */
function ring(key: keyof typeof KEYS) {
  const data = new Uint8Array(SIZE * SIZE * 3);
  for (let i = 0; i < SIZE * SIZE; i++) {
    const distance = Math.hypot((i % SIZE) - 19.5, Math.floor(i / SIZE) - 19.5);
    const fromEdge = Math.min(16 - distance, distance - 5);
    const art = fromEdge < 2 ? OUTLINE : STEEL;
    const share = Math.max(0, Math.min(1, fromEdge + 0.5));
    for (let c = 0; c < 3; c++) {
      data[i * 3 + c] = Math.round(art[c]! * share + KEYS[key][c]! * (1 - share));
    }
  }
  return { data, width: SIZE, height: SIZE };
}

function convert(key: keyof typeof KEYS) {
  const cell = cutOut(ring(key), AREA, key, { band: 4 });
  const out = place(cell, 20, 20, 0.5, 0, 0);
  cleanUp(out, 20, 20, key, { kind: 'images' });
  return out as Uint8Array;
}
const pixel = (out: Uint8Array, x: number, y: number) => [...out.subarray((y * 20 + x) * 4, (y * 20 + x) * 4 + 4)];

describe('art conversion', () => {
  it.each(['cyan', 'magenta'] as const)('removes a %s background, also inside a hole', (key) => {
    const out = convert(key);
    expect(pixel(out, 0, 0)[3]).toBe(0);
    expect(pixel(out, 10, 10)[3]).toBe(0);
    expect(pixel(out, 10, 4)).toEqual([...STEEL, 255]);
    expect(countResidue(out, key)).toBe(0);
  });

  it('keeps a closed dark outline and only solid pixels', () => {
    const out = convert('magenta');
    expect(new Set(out.filter((_, i) => i % 4 === 3))).toEqual(new Set([0, 255]));
    for (let y = 0; y < 20; y++) {
      const first = Array.from({ length: 20 }, (_, x) => pixel(out, x, y)).find(([, , , a]) => a);
      if (first) expect(first.slice(0, 3)).toEqual(OUTLINE);
    }
  });

  it('measures free space, and reports an empty cell', () => {
    expect(getMargins(convert('cyan'), 20, 20)).toEqual({ left: 2, top: 2, right: 2, bottom: 2 });
    expect(getMargins(new Uint8Array(16), 2, 2)).toBeNull();
  });

  it('mirrors a picture left to right', () => {
    const [a, b, c, d] = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16]] as const;
    const out = mirror(new Uint8Array([...a, ...b, ...c, ...d]), 2, 2);
    expect([...out]).toEqual([...b, ...a, ...d, ...c]);
  });
});

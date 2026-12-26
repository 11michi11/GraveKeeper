import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { MARK_CENTER, MARK_RADIUS, RUNE_RING, TEMPEST_HOLES } from '../src/game/core/skillMarks';

const SIZE = 512;

/** Solid pixels of a finished mark. */
async function solidPixels(name: string): Promise<[number, number][]> {
  const { data, info } = await sharp(`public/assets/fx/fx_${name}.png`)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([SIZE, SIZE]);
  const pixels: [number, number][] = [];
  for (let i = 0; i < SIZE * SIZE; i++) {
    if (data[i * 4 + 3]) pixels.push([i % SIZE, Math.floor(i / SIZE)]);
  }
  return pixels;
}

const range = (values: number[]) =>
  values.reduce(([min, max], v) => [Math.min(min!, v), Math.max(max!, v)], [Infinity, -Infinity]);

describe('ground mark pictures match their measurements', () => {
  it('the rune ring is centred and its outer edge is the hit radius', async () => {
    const pixels = await solidPixels('rune_ring');
    const { centerX, centerY, outerRadius } = RUNE_RING;
    for (const axis of [0, 1] as const) {
      const [min, max] = range(pixels.map((p) => p[axis]));
      const centre = axis === 0 ? centerX : centerY;
      expect((min! + max! + 1) / 2).toBeCloseTo(centre, 5);
      expect(Math.abs((max! + 1 - min!) / 2 - outerRadius)).toBeLessThan(0.5);
    }
    // Round all the way: the outermost pixel in each direction lies on the circle.
    const reach = new Array<number>(72).fill(0);
    for (const [x, y] of pixels) {
      const dx = x + 0.5 - centerX;
      const dy = y + 0.5 - centerY;
      const slice = Math.floor(((Math.atan2(dy, dx) + Math.PI) / (Math.PI * 2)) * 72) % 72;
      reach[slice] = Math.max(reach[slice]!, Math.hypot(dx, dy));
    }
    const [least, most] = range(reach);
    expect(least).toBeGreaterThan(outerRadius - 3);
    expect(most).toBeLessThan(outerRadius + 2.5);
  });

  it('the loose marks reach the measured radius', async () => {
    for (const [name, radius] of Object.entries(MARK_RADIUS)) {
      const pixels = await solidPixels(name);
      const [, most] = range(pixels.map(([x, y]) => Math.hypot(x + 0.5 - MARK_CENTER, y + 0.5 - MARK_CENTER)));
      expect(Math.abs(most! - radius), `${name}: ${most}`).toBeLessThan(4);
    }
  });

  it('every bullet hole lies whole in its own frame', async () => {
    const counts = TEMPEST_HOLES.map(() => 0);
    for (const [px, py] of await solidPixels('mark_tempest')) {
      const inside = TEMPEST_HOLES.flatMap(([x, y, w, h], i) =>
        px >= x && px < x + w && py >= y && py < y + h ? [i] : [],
      );
      expect(inside).toHaveLength(1);
      counts[inside[0]!]! += 1;
    }
    expect(Math.min(...counts)).toBeGreaterThan(50);
  });
});

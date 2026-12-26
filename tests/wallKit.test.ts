import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
// @ts-expect-error A plain script without types.
import { cutOut } from '../scripts/art/convert.mjs';
// @ts-expect-error A plain script without types.
import { buildWallFrames } from '../scripts/art/wallKit.mjs';
// @ts-expect-error A plain script without types.
import { findJoints, findPieces, LAYOUT } from '../scripts/art/wallKitLayout.mjs';
import { createGraveyardMap } from '../src/data';
import {
  getWallSides,
  resolveWallFrame,
  TALL_WALL_FRAME_H_B,
  TALL_WALL_FRAME_V_B,
} from '../src/game/core/wallAutoTile';

const FRAME = { width: 128, height: 160, columns: 8 };

async function readSheet(name: string) {
  const { data, info } = await sharp(`public/assets/tiles/${name}.png`)
    .raw()
    .toBuffer({ resolveWithObject: true });
  const isSolid = (frame: number, x: number, y: number) => {
    const px = (frame % FRAME.columns) * FRAME.width + x;
    const py = Math.floor(frame / FRAME.columns) * FRAME.height + y;
    return data[(py * info.width + px) * 4 + 3]! > 0;
  };
  return { info, isSolid };
}

describe('tall wall frames', () => {
  const map = createGraveyardMap();

  it('picks the frame by the connected sides, with two drawings of straight walls', () => {
    const used = new Set<number>();
    for (const { x, y, type, wallVariant, smallStructure } of map.tiles) {
      if (type !== 'WALL' || smallStructure || wallVariant !== 'stone_wall') continue;
      const frame = resolveWallFrame(map, 'stone_wall', x, y);
      const { n, e, s, w } = getWallSides(map, x, y);
      const sides = +n + +e * 2 + +s * 4 + +w * 8;
      if (frame === TALL_WALL_FRAME_H_B) expect(sides).toBe(10);
      else if (frame === TALL_WALL_FRAME_V_B) expect(sides).toBe(5);
      else expect(frame).toBe(sides);
      used.add(frame);
    }
    expect([5, 10, TALL_WALL_FRAME_H_B, TALL_WALL_FRAME_V_B].every((f) => used.has(f))).toBe(true);
  });

  it.each([
    'stone_wall', 'garden_wall', 'hedge', 'crypt_wall', 'ossuary_wall', 'ossuary_wall_plain', 'catacomb_wall',
  ])('has %s art up to each connected side, on the same lines in every frame', async (name) => {
    const { info, isSolid } = await readSheet(`wall_${name}`);
    // Leaves may stick out above the coping or beside a vertical wall.
    const free = name === 'hedge' ? expect.any(Boolean) : false;
    expect([info.width, info.height, info.channels]).toEqual([1024, 480, 4]);
    for (let frame = 0; frame < 18; frame++) {
      const sides = frame === 16 ? 10 : frame === 17 ? 5 : frame;
      const has = (bit: number) => (sides & bit) !== 0;
      const message = `frame ${frame}`;
      expect(isSolid(frame, 127, 60), message).toBe(has(2));
      expect(isSolid(frame, 0, 60), message).toBe(has(8));
      expect(isSolid(frame, 64, 159), message).toBe(has(4));
      if (has(2)) expect([17, 19, 154, 158].map((y) => isSolid(frame, 126, y)), message).toEqual([free, true, true, false]);
      if (has(8)) expect([17, 19, 154, 158].map((y) => isSolid(frame, 1, y)), message).toEqual([free, true, true, false]);
      if (has(4)) expect([44, 48, 80, 84].map((x) => isSolid(frame, x, 158)), message).toEqual([free, true, true, free]);
    }
  });

  it('has all 7 pillars in the tall format, standing on the same line', async () => {
    const { info, isSolid } = await readSheet('gate_pillars');
    expect([info.width, info.height]).toEqual([896, 160]);
    for (let frame = 0; frame < 7; frame++) expect(isSolid(frame, 64, 154), `pillar ${frame}`).toBe(true);
  });
});

interface Picture {
  pixels: Float32Array;
  width: number;
  height: number;
}

async function readKit(name: string): Promise<Picture> {
  const { data, info } = await sharp(`docs/art-references/${name}.jpg`)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  return cutOut({ data, width, height }, { x: 0, y: 0, width, height }, 'magenta', { band: 4 });
}

/** A leaf cluster as Nano Banana draws it: green, with a dark outline of 2 px. */
function paintLeaves({ pixels, width }: Picture, [x0, y0, x1, y1]: number[]) {
  for (let y = y0!; y < y1!; y++) {
    for (let x = x0!; x < x1!; x++) {
      const isOutline = Math.min(x - x0!, y - y0!, x1! - 1 - x, y1! - 1 - y) < 2;
      pixels.set(isOutline ? [18, 24, 18, 255] : [34, 66, 30, 255], (y * width + x) * 4);
    }
  }
}

const WANTED = Object.keys(LAYOUT);
const JOINTS = { northEnd: 552, first: [412, 621], second: [480, 699] };

describe('measuring a wall kit picture', () => {
  it('finds the pieces and joints of the approved stone wall, and names a missing piece', async () => {
    const picture = await readKit('ref_option_a_stone_wall');
    const { pieces, problems } = findPieces(picture, WANTED);
    expect(problems).toEqual([]);
    // Measured by hand for Order 16.
    expect(pieces.run).toEqual([44, 32, 457, 252]);
    expect(pieces.westEnd).toEqual([491, 28, 662, 256]);
    expect(pieces.column).toEqual([32, 328, 91, 744]);
    expect(pieces.teeNorth).toEqual([424, 667, 646, 962]);
    expect(findJoints(picture, pieces).joints).toEqual(JOINTS);

    const { width } = picture;
    for (let y = 0; y < 300; y++) {
      for (let x = 880; x < width; x++) picture.pixels[(y * width + x) * 4 + 3] = 0;
    }
    expect(findPieces(picture, WANTED).problems).toEqual([expect.stringContaining('pillar')]);
  });

  it('is not misled by leaves on the slabs, across a joint or above the coping', async () => {
    const picture = await readKit('ref_option_a_stone_wall');
    const bare = findPieces(picture, WANTED).pieces;
    // Dark clusters in the middle of slabs (Order 17, attempt 2), and one that hides half a joint.
    for (const y of [436, 505, 575, 640]) paintLeaves(picture, [46, y, 77, y + 24]);
    paintLeaves(picture, [36, 610, 62, 630]);
    // Leaves that poke out above the run and beside a corner.
    for (const x of [60, 200, 330]) paintLeaves(picture, [x, 26, x + 60, 48]);
    paintLeaves(picture, [214, 420, 240, 450]);
    const { pieces } = findPieces(picture, WANTED);
    expect(pieces).toEqual(bare);
    const { joints, rows } = findJoints(picture, pieces);
    expect(joints).toEqual(JOINTS);
    expect(rows).toEqual([331, 412, 480, 552, 621, 699]);
  });
});

describe('cutting a wall kit into frames', () => {
  it.each([
    'ref_option_a_stone_wall', 'ref_option_a_garden_wall', 'ref_option_a_crypt_wall',
    'ref_option_a_ossuary_wall', 'ref_option_a_catacomb_wall',
  ])('joins all walls of %s', async (name) => {
    const picture = await readKit(name);
    const { pieces } = findPieces(picture, WANTED);
    const { joints } = findJoints(picture, pieces);
    const frames: Uint8Array[] = buildWallFrames(picture, 'magenta', { pieces, joints });
    const at = (x: number, y: number) => (y * FRAME.width + x) * 4;
    const isSolid = (frame: number, x: number, y: number) => frames[frame]![at(x, y) + 3]! > 0;
    const light = (frame: number, x: number, y: number) => {
      const [r, g, b] = frames[frame]!.subarray(at(x, y));
      return 0.3 * r! + 0.59 * g! + 0.11 * b!;
    };
    const rows = Array.from({ length: FRAME.height }, (_, y) => y);

    // Every side that joins another wall starts and ends on the same rows.
    for (let frame = 0; frame < 18; frame++) {
      const sides = frame === 16 ? 10 : frame === 17 ? 5 : frame;
      for (const [bit, x] of [[2, 127], [8, 0]] as const) {
        if (!(sides & bit)) continue;
        const solid = rows.filter((y) => isSolid(frame, x, y));
        expect([solid[0], solid.at(-1), solid.length], `frame ${frame}, side ${bit}`).toEqual([18, 155, 138]);
      }
    }

    // Side junctions and the crossing turn into the arm inside one stone, without a dark line.
    const [NES, NSW, NESW] = [7, 13, 15];
    const arms = [[NES, 1], [NSW, -1], [NESW, 1], [NESW, -1]] as const;
    for (const [frame, step] of arms) {
      for (let y = 22; y < 40; y++) {
        for (let i = 12; i <= 24; i++) {
          expect(light(frame, 63.5 + step * (i + 0.5), y), `frame ${frame}, ${i}, ${y}`).toBeGreaterThan(name.includes('catacomb') ? 60 : 75);
        }
      }
    }
    // The side without an arm is one straight outline from top to bottom.
    for (const [frame, edge, outside] of [[NES, 46, 45], [NSW, 81, 82]] as const) {
      expect(rows.every((y) => isSolid(frame, edge, y) && light(frame, edge, y) < 30), `frame ${frame}`).toBe(true);
      expect(rows.some((y) => isSolid(frame, outside, y)), `frame ${frame}`).toBe(false);
    }
  });

  it('gives upper corners the arches of the T piece when their own do not fit the square', async () => {
    const picture = await readKit('ref_option_a_ossuary_wall');
    const { pieces } = findPieces(picture, WANTED);
    const { joints } = findJoints(picture, pieces);
    const build = (cornerFronts?: string): Uint8Array[] =>
      buildWallFrames(picture, 'magenta', { pieces, joints, cornerFronts });
    const [own, withTee] = [build(), build('tee')];
    const [ES, SW, ESW] = [6, 12, 14];
    const area = (frame: Uint8Array, [x0, x1]: readonly number[], [y0, y1]: readonly number[]) => {
      const rows: string[] = [];
      for (let y = y0!; y < y1!; y++) rows.push(frame.subarray((y * 128 + x0!) * 4, (y * 128 + x1!) * 4).join());
      return rows.join();
    };
    for (const [corner, front, rest] of [[ES, [82, 128], [0, 82]], [SW, [0, 46], [46, 128]]] as const) {
      expect(area(withTee[corner]!, front, [52, 160])).toEqual(area(own[ESW]!, front, [52, 160]));
      expect(area(withTee[corner]!, front, [0, 52])).toEqual(area(own[corner]!, front, [0, 52]));
      expect(area(withTee[corner]!, rest, [0, 160])).toEqual(area(own[corner]!, rest, [0, 160]));
    }
    // Nothing else changes.
    for (let i = 0; i < 18; i++) if (i !== ES && i !== SW) expect(withTee[i]!.join()).toBe(own[i]!.join());
  });
});

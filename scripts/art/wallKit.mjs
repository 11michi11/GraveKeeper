// Cuts a wall kit picture (straight pieces, ends, corners, junctions, pillars) into 128x160 game frames.
// Pure functions: keyed picture in, RGBA frames out.
import { cleanUp, mirror, OUTLINE, place } from './convert.mjs';
import { isLeaf } from './wallKitLayout.mjs';

export const FRAME_WIDTH = 128;
export const FRAME_HEIGHT = 160;
export const WALL_COLUMNS = 8;
export const WALL_ROWS = 3;

/** Lines every frame shares, in frame pixels. The own square of a wall starts at row 32. */
const WALL_TOP = 18;
const WALL_BOTTOM = 156;
const SQUARE_TOP = 32;
const SPINE_LEFT = 46;
const SPINE_RIGHT = 82;
const LOWER_CAP_TOP = 40;
/** Free space around a frame while a piece is worked on, so cut sides never count as outlines. */
const PAD = 64;
/** Leaves may stick out above a piece by this many picture pixels; they are drawn, but never move it. */
const OVERHANG = 10;
/** Where the two T pieces may be joined: inside the flat top of the coping, a little wider than the spine. */
const MERGE_ROWS = [22, 40];
const MERGE_MARGIN = 2;
/** The straight outer side of a side junction: rows without a side of their own, and where its seam may run. */
const SIDE_ROWS = [16, 54];
const SIDE_SEAM = [5, 17];
/** First row below the coping, in the dark line that all pieces share. */
const FRONT_TOP = 52;
const CAP_SHADOW_ROWS = 6;
const CAP_SHADOW = 0.45;

const createFrame = () => Buffer.alloc(FRAME_WIDTH * FRAME_HEIGHT * 4);

function crop(picture, [x0, y0, x1, y1]) {
  const [width, height] = [x1 - x0, y1 - y0];
  const pixels = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const from = ((y0 + y) * picture.width + x0) * 4;
    pixels.set(picture.pixels.subarray(from, from + width * 4), y * width * 4);
  }
  return { pixels, width, height };
}

/**
 * Draws one piece into a frame. `left` and `top` are where its box starts, `clip` limits what is
 * copied, `cutSides` names the sides of a box (`L`, `R`) that are cuts through the wall, not its outline.
 */
function draw(frame, picture, box, key, { left, top, scaleX, scaleY, clip, cutSides = '' }) {
  const [width, height] = [FRAME_WIDTH + PAD * 2, FRAME_HEIGHT + PAD * 2];
  const above = Math.min(OVERHANG, box[1]);
  const art = crop(picture, [box[0], box[1] - above, box[2], box[3]]);
  const canvas = place(art, width, height, scaleX, left + PAD, top - above * scaleY + PAD, true, scaleY);
  if (cutSides) {
    const first = Math.round(left) + PAD;
    const last = Math.round(left + (box[2] - box[0]) * scaleX) + PAD - 1;
    const edges = [...cutSides].map((side) => (side === 'L' ? [first, -1] : [last, 1]));
    for (let y = 0; y < height; y++) {
      for (const [from, step] of edges) {
        if (from < 0 || from >= width) continue;
        const at = (y * width + from) * 4;
        for (const x of [from + step, from + step * 2]) {
          if (x >= 0 && x < width) canvas.copy(canvas, (y * width + x) * 4, at, at + 4);
        }
      }
    }
  }
  cleanUp(canvas, width, height, key, { kind: 'images' });
  const [x0, y0, x1, y1] = clip ?? [0, 0, FRAME_WIDTH, FRAME_HEIGHT];
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const from = ((y + PAD) * width + x + PAD) * 4;
      if (canvas[from + 3]) canvas.copy(frame, (y * FRAME_WIDTH + x) * 4, from, from + 4);
    }
  }
}

/** First row of a box that is stone in column `x`. Leaves above the coping do not count. */
function firstSolidRow({ pixels, width }, [, top, , bottom], x) {
  for (let y = top; y < bottom; y++) {
    const [r, g, b, alpha] = pixels.subarray((y * width + x) * 4);
    if (alpha > 127 && !isLeaf(r, g, b)) return y;
  }
  return top;
}

const difference = (a, b, at) =>
  Math.abs(a[at] - b[at]) + Math.abs(a[at + 1] - b[at + 1]) + Math.abs(a[at + 2] - b[at + 2]) +
  Math.abs(a[at + 3] - b[at + 3]);

/**
 * The line along which two frames differ least, one step per line from `from` to `to`, always between
 * `low` and `high`. `offsetOf(line, across)` is the place of a pixel. Returns the line and its cost.
 */
function findSeam(a, b, [from, to], [low, high], offsetOf) {
  const steps = high - low;
  const costs = [];
  for (let line = from; line < to; line++) {
    const before = costs.at(-1);
    costs.push(
      Array.from({ length: steps }, (_, i) => {
        const own = difference(a, b, offsetOf(line, low + i));
        if (!before) return own;
        return own + Math.min(before[i - 1] ?? Infinity, before[i], before[i + 1] ?? Infinity);
      }),
    );
  }
  const seam = new Array(to - from);
  let at = costs.at(-1).indexOf(Math.min(...costs.at(-1)));
  const cost = costs.at(-1)[at];
  for (let line = seam.length - 1; line >= 0; line--) {
    seam[line] = low + at;
    if (line === 0) break;
    const before = costs[line - 1];
    at = [at, at - 1, at + 1].filter((i) => i in before).sort((x, y) => before[x] - before[y])[0];
  }
  return { seam, cost };
}

/** Makes everything left of the spine empty and closes the side with an outline. */
function closeLeftSide(frame) {
  for (let y = 0; y < FRAME_HEIGHT; y++) {
    const row = y * FRAME_WIDTH;
    frame.fill(0, row * 4, (row + SPINE_LEFT) * 4);
    if (frame[(row + SPINE_LEFT) * 4 + 3]) frame.set(OUTLINE, (row + SPINE_LEFT) * 4);
  }
}

/** Arms beside a wall that goes on to the south end on the same line as a straight wall. */
function levelBase(frame) {
  for (let x = 0; x < FRAME_WIDTH; x++) {
    if (x >= SPINE_LEFT - 1 && x <= SPINE_RIGHT) continue;
    if (frame[(WALL_BOTTOM * FRAME_WIDTH + x) * 4 + 3]) {
      frame.set(OUTLINE, ((WALL_BOTTOM - 1) * FRAME_WIDTH + x) * 4);
    }
    for (let y = WALL_BOTTOM; y < FRAME_HEIGHT; y++) {
      const at = (y * FRAME_WIDTH + x) * 4;
      frame.fill(0, at, at + 4);
    }
  }
  return frame;
}

/** One finished frame per wall state, in sheet order; unused cells stay empty. */
export function buildWallFrames(picture, key, { pieces, joints, cornerFronts }) {
  const { run, column } = pieces;
  const scaleX = (FRAME_WIDTH * 2) / (run[2] - run[0]);
  const scaleY = (WALL_BOTTOM - WALL_TOP) / (run[3] - run[1]);
  const widthOf = (box) => (box[2] - box[0]) * scaleX;
  const standing = (box) => WALL_BOTTOM - (box[3] - box[1]) * scaleY;
  const centred = (box) => (FRAME_WIDTH - widthOf(box)) / 2;
  // End pillars stand out a little above and below, so ends and corners line up by the wall beside them.
  const endTop = (box) => WALL_TOP + (box[1] - run[1]) * scaleY;
  // Pieces with a wall above: their arms may be drawn a little higher than the run, but must end on its lines.
  const armTop = firstSolidRow(picture, pieces.teeNorth, pieces.teeNorth[2] - 5);
  const armScale = (WALL_BOTTOM - WALL_TOP) / (pieces.teeNorth[3] - armTop);
  const fromAbove = (box) => ({ top: WALL_BOTTOM - (pieces.teeNorth[3] - box[1]) * armScale, scaleY: armScale });
  const add = (frame, box, options) => {
    draw(frame, picture, box, key, { scaleX, scaleY, ...options });
    return frame;
  };
  const spine = (frame, [from, to]) =>
    add(frame, column, {
      left: centred(column),
      top: SQUARE_TOP - ((from - column[1]) * (FRAME_HEIGHT - SQUARE_TOP)) / (to - from),
      scaleY: (FRAME_HEIGHT - SQUARE_TOP) / (to - from),
      clip: [0, SQUARE_TOP, FRAME_WIDTH, FRAME_HEIGHT],
    });
  const straight = (offset) => add(createFrame(), run, { left: -offset, top: WALL_TOP, cutSides: 'LR' });
  const westEnd = (frame, clip) =>
    add(frame, pieces.westEnd, {
      left: FRAME_WIDTH - widthOf(pieces.westEnd),
      top: endTop(pieces.westEnd),
      cutSides: 'R',
      clip,
    });
  const eastEnd = (frame, clip) =>
    add(frame, pieces.eastEnd, { left: 0, top: endTop(pieces.eastEnd), cutSides: 'L', clip });
  // Corners stand exactly on the line of the vertical run.
  const spineAtLeft = { left: centred(column) };
  const spineAtRight = (box) => ({ left: FRAME_WIDTH - centred(column) - widthOf(box) });

  const southTee = () =>
    levelBase(add(createFrame(), pieces.teeSouth, { left: centred(pieces.teeSouth), top: WALL_TOP }));

  /** A corner with a wall below; `cornerFronts: 'tee'` gives it the wall front of the T piece. */
  const upperCorner = (box, options) => {
    const frame = levelBase(add(createFrame(), box, { ...options, top: WALL_TOP }));
    if (cornerFronts !== 'tee') return frame;
    const tee = southTee();
    const [from, to] = box === pieces.southEast ? [SPINE_RIGHT, FRAME_WIDTH] : [0, SPINE_LEFT];
    for (let y = FRONT_TOP; y < FRAME_HEIGHT; y++) {
      const row = y * FRAME_WIDTH;
      tee.copy(frame, (row + from) * 4, (row + from) * 4, (row + to) * 4);
    }
    return frame;
  };

  /**
   * All four sides. Both T pieces have the same coping: the upper one brings the turn to the wall above,
   * the lower one the arms, the wall front and the wall below. They are joined inside the flat stone.
   */
  const crossing = () => {
    const frame = southTee();
    const upper = add(createFrame(), pieces.teeNorth, {
      left: centred(pieces.teeNorth),
      ...fromAbove(pieces.teeNorth),
    });
    const columns = [SPINE_LEFT - MERGE_MARGIN, SPINE_RIGHT + MERGE_MARGIN];
    const { seam } = findSeam(frame, upper, columns, MERGE_ROWS, (x, y) => (y * FRAME_WIDTH + x) * 4);
    seam.forEach((end, i) => {
      for (let y = 0; y < end; y++) {
        const at = (y * FRAME_WIDTH + columns[0] + i) * 4;
        upper.copy(frame, at, at, at + 4);
      }
    });
    return frame;
  };
  /** The slabs of the vertical run between two joints, as [top, bottom] in the picture. */
  const slabs = [...new Set([column[1], joints.northEnd, ...joints.first, ...joints.second])]
    .sort((x, y) => x - y)
    .map((top, i, tops) => [top, tops[i + 1]])
    .filter(([top, bottom]) => (bottom - top) * scaleY >= SIDE_ROWS[1] - SIDE_ROWS[0]);
  /**
   * No arm on one side: that side gets the straight edge of a slab of the vertical run, the slab that
   * fits best. Works on the left side; for the right side everything is mirrored.
   */
  const withoutArm = (side) => {
    const turn = (frame) => (side === 'E' ? Buffer.from(mirror(frame, FRAME_WIDTH, FRAME_HEIGHT)) : frame);
    const frame = turn(crossing());
    const columns = SIDE_SEAM.map((x) => SPINE_LEFT + x);
    const best = slabs
      .map(([top, bottom]) => {
        const middle = (SIDE_ROWS[0] + SIDE_ROWS[1]) / 2;
        const slab = turn(
          add(createFrame(), column, {
            left: centred(column),
            top: middle - ((top + bottom) / 2 - column[1]) * scaleY,
          }),
        );
        return { slab, ...findSeam(frame, slab, SIDE_ROWS, columns, (y, x) => (y * FRAME_WIDTH + x) * 4) };
      })
      .sort((x, y) => x.cost - y.cost)[0];
    best.seam.forEach((end, i) => {
      const row = (SIDE_ROWS[0] + i) * FRAME_WIDTH;
      best.slab.copy(frame, row * 4, row * 4, (row + end) * 4);
    });
    closeLeftSide(frame);
    return turn(frame);
  };

  const frames = Array.from({ length: WALL_COLUMNS * WALL_ROWS }, createFrame);
  const set = (sides, frame) => {
    const index = [...sides].reduce((sum, side) => sum + { N: 1, E: 2, S: 4, W: 8 }[side], 0);
    frames[index] = frame;
  };
  const middle = FRAME_WIDTH / 2;
  const { southEast, southWest, northEast, northWest, teeNorth, southEnd } = pieces;
  set('', eastEnd(westEnd(createFrame(), [0, 0, middle, FRAME_HEIGHT]), [middle, 0, FRAME_WIDTH, FRAME_HEIGHT]));
  set('E', westEnd(createFrame()));
  set('W', eastEnd(createFrame()));
  set('EW', straight(0));
  set('N', add(createFrame(), southEnd, { left: centred(southEnd), top: standing(southEnd) }));
  set('S', add(createFrame(), column, {
    left: centred(column),
    top: WALL_TOP,
    scaleY: (FRAME_HEIGHT - WALL_TOP) / (joints.northEnd - column[1]),
  }));
  set('NS', spine(createFrame(), joints.first));
  set('ES', upperCorner(southEast, spineAtLeft));
  set('SW', upperCorner(southWest, spineAtRight(southWest)));
  set('ESW', southTee());
  set('NE', add(createFrame(), northEast, { ...spineAtLeft, ...fromAbove(northEast) }));
  set('NW', add(createFrame(), northWest, { ...spineAtRight(northWest), ...fromAbove(northWest) }));
  set('NEW', add(createFrame(), teeNorth, { left: centred(teeNorth), ...fromAbove(teeNorth) }));
  // The kit has no piece that goes on in both directions, so these are put together from the two T pieces.
  set('NES', withoutArm('W'));
  set('NSW', withoutArm('E'));
  set('NESW', crossing());
  frames[16] = straight(FRAME_WIDTH);
  frames[17] = spine(createFrame(), joints.second);
  return frames;
}

/** Pillar frames of this wall family: `horizontal`, and for vertical gates `upper` and `lower`. */
export function buildPillarFrames(picture, key, { pieces, joints }) {
  const { run, column, pillar, upperPillar, lowerCap } = pieces;
  const scaleX = (FRAME_WIDTH * 2) / (run[2] - run[0]);
  const scaleY = (WALL_BOTTOM - WALL_TOP) / (run[3] - run[1]);
  const centred = (box) => (FRAME_WIDTH - (box[2] - box[0]) * scaleX) / 2;
  const standing = (box) => {
    const frame = createFrame();
    const top = WALL_BOTTOM - (box[3] - box[1]) * scaleY;
    draw(frame, picture, box, key, { left: centred(box), top, scaleX, scaleY });
    return frame;
  };
  const result = {};
  if (pillar) result.horizontal = standing(pillar);
  if (upperPillar) result.upper = standing(upperPillar);
  if (lowerCap) {
    const frame = createFrame();
    const neckTop = Math.round(LOWER_CAP_TOP + (lowerCap[3] - lowerCap[1]) * scaleY);
    draw(frame, picture, column, key, {
      left: centred(column),
      top: FRAME_HEIGHT - (joints.first[1] - column[1]) * scaleY,
      scaleX,
      scaleY,
      clip: [0, neckTop, FRAME_WIDTH, FRAME_HEIGHT],
    });
    for (let row = 0; row < CAP_SHADOW_ROWS; row++) {
      const light = CAP_SHADOW + ((1 - CAP_SHADOW) * row) / CAP_SHADOW_ROWS;
      for (let x = 0; x < FRAME_WIDTH; x++) {
        const at = ((neckTop + row) * FRAME_WIDTH + x) * 4;
        for (let c = 0; c < 3; c++) frame[at + c] = Math.round(frame[at + c] * light);
      }
    }
    draw(frame, picture, lowerCap, key, {
      left: centred(lowerCap),
      top: LOWER_CAP_TOP,
      scaleX,
      scaleY,
      clip: [0, 0, FRAME_WIDTH, neckTop],
    });
    result.lower = frame;
  }
  return result;
}

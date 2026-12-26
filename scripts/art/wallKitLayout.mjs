// Where the pieces of a wall kit picture are: the plan for the blueprint, and finding them again in the result.

/** Boxes [left, top, right, bottom] on the 2048x2048 canvas; 3.25 canvas pixels are 1 game pixel. */
export const CANVAS = 2048;
export const CANVAS_SCALE = 3.25;
export const LAYOUT = {
  run: [86, 64, 918, 513],
  westEnd: [986, 58, 1324, 513],
  eastEnd: [1384, 58, 1722, 513],
  pillar: [1810, 58, 1963, 513],
  column: [64, 656, 181, 1488],
  southEnd: [239, 1426, 356, 1933],
  southEast: [442, 656, 780, 1235],
  teeSouth: [848, 656, 1290, 1235],
  southWest: [1358, 656, 1696, 1235],
  northEast: [442, 1335, 780, 1933],
  teeNorth: [848, 1335, 1290, 1933],
  northWest: [1358, 1335, 1696, 1933],
  upperPillar: [1792, 656, 1948, 1235],
};

const MIN_PIECE_SHARE = 0.3;
/** Rows and columns without an unbroken line of stone this long are leaves or grass that stick out of it. */
const MIN_LINE_SHARE = 0.2;
/** The cut sides of a wall piece are left out by this much, because the picture is soft there. */
const CUT_INSET = 2;
/** A joint is this much darker than the stones, on average over the width of the wall. */
const JOINT_DARKNESS = 0.72;
/** A joint is dark over the whole width: this share of its bare stone may not be brighter than the limit. */
const JOINT_SHARE = 0.75;
/** Rows with less bare stone than this are hidden by leaves and tell nothing. */
const MIN_BARE_SHARE = 0.3;
/** Leaves and moss are greener than any stone, bone or brick. */
const LEAF_GREEN = 14;
/** Width of the dark outline around leaves. */
const LEAF_OUTLINE = 3;
const MAX_STRETCH = 0.08;
const SQUARE = 128;
const NORTH_END = 142;

/** Finds each planned piece as the connected area nearest to its place. Boxes hug the stone. */
export function findPieces({ pixels, width, height }, wanted) {
  const label = new Int32Array(width * height);
  const areas = [];
  for (let start = 0; start < label.length; start++) {
    if (label[start] || !pixels[start * 4 + 3]) continue;
    const id = areas.length + 1;
    label[start] = id;
    const list = [start];
    const box = [width, height, 0, 0];
    for (let n = 0; n < list.length; n++) {
      const i = list[n];
      const x = i % width;
      const y = (i - x) / width;
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x + 1);
      box[3] = Math.max(box[3], y + 1);
      const near = [x > 0 && i - 1, x < width - 1 && i + 1, y > 0 && i - width, y < height - 1 && i + width];
      for (const j of near) {
        if (j !== false && !label[j] && pixels[j * 4 + 3]) {
          label[j] = id;
          list.push(j);
        }
      }
    }
    areas.push({ id, box, count: list.length });
  }

  const scale = width / CANVAS;
  const pieces = {};
  const problems = [];
  const taken = new Set();
  for (const name of wanted) {
    const plan = LAYOUT[name].map((v) => v * scale);
    const planned = (plan[2] - plan[0]) * (plan[3] - plan[1]);
    const middle = ({ box }) =>
      Math.hypot(box[0] + box[2] - plan[0] - plan[2], box[1] + box[3] - plan[1] - plan[3]) / 2;
    const found = areas
      .filter(({ count }) => count > planned * MIN_PIECE_SHARE)
      .sort((a, b) => middle(a) - middle(b))[0];
    if (!found || middle(found) > (plan[2] - plan[0]) / 2 || taken.has(found.id)) {
      problems.push(`${name}: not found at its place, or grown together with another piece`);
      continue;
    }
    taken.add(found.id);
    const box = hugStone({ pixels, width }, label, found);
    if (name === 'run' || name === 'eastEnd') box[0] += CUT_INSET;
    if (name === 'run' || name === 'westEnd') box[2] -= CUT_INSET;
    pieces[name] = box;
  }
  return { pieces, problems };
}

/** The box of the stone itself: a leaf that pokes out must not move the piece. */
function hugStone(picture, label, { id, box }) {
  const { pixels, width } = picture;
  const [x0, y0, x1, y1] = box;
  const look = (x, y) => {
    const at = y * width + x;
    if (label[at] !== id) return 'empty';
    return isLeaf(...pixels.subarray(at * 4, at * 4 + 3)) ? 'leaf' : 'stone';
  };
  const [left, right] = stoneEdges(x1 - x0, y1 - y0, (column, i) => look(x0 + column, y0 + i));
  const [top, bottom] = stoneEdges(y1 - y0, x1 - x0, (row, i) => look(x0 + i, y0 + row));
  return [x0 + left, y0 + top, x0 + right, y0 + bottom];
}

/** First and one past the last line that holds a long unbroken line of stone. Leaves on it do not break it. */
function stoneEdges(count, length, look) {
  const isEdge = (line) => {
    let unbroken = 0;
    for (let i = 0; i < length; i++) {
      const found = look(line, i);
      if (found === 'stone') unbroken++;
      else if (found === 'empty') unbroken = 0;
      if (unbroken >= length * MIN_LINE_SHARE) return true;
    }
    return false;
  };
  const lines = Array.from({ length: count }, (_, line) => line);
  return [lines.find(isEdge), lines.findLast(isEdge) + 1];
}

/** Leaves and moss. Their brown stems and dark outlines are not told apart from stone. */
export const isLeaf = (r, g, b) => g - b > LEAF_GREEN && g >= r;

/**
 * Finds the dark joints across the vertical run, and stretches between two joints that are about one
 * square long. Such stretches repeat without a visible seam. Positions are the row below a joint.
 * Leaves are left out, so neither a dark cluster on a slab nor a bright leaf on a joint changes the result.
 */
export function findJoints({ pixels, width }, { run, column }) {
  const [x0, y0, x1, y1] = column;
  const inset = Math.round((x1 - x0) / 6);
  const isNearLeaf = (x, y) => {
    for (let ny = Math.max(y0, y - LEAF_OUTLINE); ny <= Math.min(y1 - 1, y + LEAF_OUTLINE); ny++) {
      for (let nx = Math.max(x0, x - LEAF_OUTLINE); nx <= Math.min(x1 - 1, x + LEAF_OUTLINE); nx++) {
        const [r, g, b] = pixels.subarray((ny * width + nx) * 4);
        if (isLeaf(r, g, b)) return true;
      }
    }
    return false;
  };
  /** Per row, how bright its bare stone gets. */
  const light = [];
  for (let y = y0; y < y1; y++) {
    const bare = [];
    for (let x = x0 + inset; x < x1 - inset; x++) {
      if (isNearLeaf(x, y)) continue;
      const [r, g, b] = pixels.subarray((y * width + x) * 4);
      bare.push(0.3 * r + 0.59 * g + 0.11 * b);
    }
    const isHidden = bare.length < (x1 - x0 - inset * 2) * MIN_BARE_SHARE;
    bare.sort((a, b) => a - b);
    light.push(isHidden ? Infinity : bare[Math.floor((bare.length - 1) * JOINT_SHARE)]);
  }
  const limit = [...light].sort((a, b) => a - b)[Math.floor(light.length / 2)] * JOINT_DARKNESS;
  const rows = [];
  for (let i = 0; i < light.length; i++) {
    if (light[i] >= limit) continue;
    while (i + 1 < light.length && light[i + 1] < limit) i++;
    rows.push(y0 + i + 1);
  }

  const perPixel = (run[3] - run[1]) / 138;
  const square = SQUARE * perPixel;
  const inner = rows.filter((y) => y - y0 > square * 0.15);
  const pairs = inner
    .flatMap((from) => inner.filter((to) => to > from).map((to) => [from, to]))
    .map((pair) => ({ pair, miss: Math.abs(pair[1] - pair[0] - square) / square }))
    .filter(({ miss }) => miss <= MAX_STRETCH)
    .sort((a, b) => a.miss - b.miss);
  const first = pairs[0]?.pair;
  const second = pairs.find(({ pair }) => pair[0] !== first[0] && pair[1] !== first[1])?.pair;
  const end = y0 + NORTH_END * perPixel;
  const northEnd = [...inner].sort((a, b) => Math.abs(a - end) - Math.abs(b - end))[0];
  const problems = [];
  if (!first) problems.push(`joints: no two are about one square (${Math.round(square)} rows) apart: ${rows}`);
  const isEndNear = northEnd && Math.abs(northEnd - end) <= NORTH_END * perPixel * MAX_STRETCH;
  if (!isEndNear) problems.push(`joints: none near row ${Math.round(end)}: ${rows}`);
  return { joints: { northEnd, first, second: second ?? first }, problems, rows, hasSecond: Boolean(second) };
}

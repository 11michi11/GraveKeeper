// Turns one cell of a generated picture into game art. Pure functions on pixel arrays (RGB in, RGBA out).

export const OUTLINE = [0x14, 0x15, 0x1a];

/** How much of the key colour is in a pixel: 255 = pure key, 0 or less = none. */
export const keyness = {
  cyan: (r, g, b) => Math.min(g, b) - r,
  magenta: (r, g, b) => Math.min(r, b) - g,
};

/** Key colour in a mixed pixel, and the limits for gaps so small that they never show it clearly. */
const CLEAR = 170;
const HALF_MIXED = 135;
const SMALL_GAPS = {
  cyan: { seed: 80, grow: 60 },
  magenta: { seed: 90, grow: 70 },
  // Glass and other art close to the key colour: only its clear form is background.
  keepColours: { seed: 170, grow: 95 },
};
/** Dark pixels at the edge get exactly the outline colour. */
const OUTLINE_BRIGHTNESS = { images: 75, sheet: 85 };
const MIN_SPECK_PX = 6;

const brightness = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;

function forNeighbours(i, width, height, visit) {
  const x = i % width;
  const y = Math.floor(i / width);
  for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
    for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
      if (nx !== x || ny !== y) visit(ny * width + nx);
    }
  }
}

function subtractKey(pixels, at, key, amount, blueShare = 1) {
  pixels[at + (key === 'cyan' ? 1 : 0)] -= amount;
  pixels[at + 2] -= amount * blueShare;
}

/** Copies a cell and makes its background transparent, also inside handles and tiny gaps. */
export function cutOut(image, area, key, { band, keepColours = false }) {
  const { x: left, y: top, width, height } = area;
  const count = width * height;
  const pixels = new Float32Array(count * 4);
  const amount = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const from = ((top + Math.floor(i / width)) * image.width + left + (i % width)) * 3;
    const [r, g, b] = [image.data[from], image.data[from + 1], image.data[from + 2]];
    pixels.set([r, g, b, 255], i * 4);
    amount[i] = key ? keyness[key](r, g, b) : 0;
  }
  if (!key) return { pixels, width, height };

  const background = new Uint8Array(count);
  const flood = (isSeed, isPart) => {
    const queue = [];
    for (let i = 0; i < count; i++) {
      if (!background[i] && isSeed(i)) {
        background[i] = 1;
        queue.push(i);
      }
    }
    while (queue.length > 0) {
      forNeighbours(queue.pop(), width, height, (j) => {
        if (!background[j] && isPart(j)) {
          background[j] = 1;
          queue.push(j);
        }
      });
    }
  };
  // Stops at half-mixed pixels, so the thin dark outline survives.
  flood((i) => amount[i] > CLEAR, (i) => amount[i] > HALF_MIXED);
  const near = distances(background, width, height, 3);
  const gaps = SMALL_GAPS[keepColours ? 'keepColours' : key];
  flood(
    (i) => near[i] > 3 && amount[i] > gaps.seed,
    (i) => near[i] > 3 && amount[i] > gaps.grow,
  );

  // JPEG spreads the key colour a few pixels into the art.
  const distance = distances(background, width, height, band);
  for (let i = 0; i < count; i++) {
    if (background[i]) pixels[i * 4 + 3] = 0;
    else if (distance[i] <= band && amount[i] > 0) subtractKey(pixels, i * 4, key, amount[i], 0.9);
  }
  return { pixels, width, height };
}

/** Steps to the nearest marked pixel, counted up to `limit`. */
function distances(marked, width, height, limit) {
  const result = new Int16Array(marked.length).fill(limit + 1);
  let front = [];
  marked.forEach((isMarked, i) => {
    if (isMarked) {
      result[i] = 0;
      front.push(i);
    }
  });
  for (let step = 1; step <= limit; step++) {
    const next = [];
    for (const i of front) {
      forNeighbours(i, width, height, (j) => {
        if (result[j] > step) {
          result[j] = step;
          next.push(j);
        }
      });
    }
    front = next;
  }
  return result;
}

/** Warms cold highlights: every bluish pixel in the area becomes a shade of `colour`. */
export function tint({ pixels, width, height }, [x0, y0, x1, y1], colour) {
  for (let y = Math.floor(y0 * height); y < y1 * height; y++) {
    for (let x = Math.floor(x0 * width); x < x1 * width; x++) {
      const at = (y * width + x) * 4;
      const [r, g, b, alpha] = pixels.subarray(at, at + 4);
      if (alpha === 0 || b <= r + 4) continue;
      const shade = brightness(r, g, b) / 235;
      for (let c = 0; c < 3; c++) pixels[at + c] = Math.min(255, colour[c] * shade);
    }
  }
}

/** Exact area scaling onto a new canvas; every pixel ends up solid or empty. */
export function place(cell, width, height, scale, offsetX, offsetY, isSolid = true, scaleY = scale) {
  const { pixels } = cell;
  const out = Buffer.alloc(width * height * 4);
  const step = 1 / scale;
  const stepY = 1 / scaleY;
  const sum = [0, 0, 0, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [x0, y0] = [(x - offsetX) * step, (y - offsetY) * stepY];
      const [x1, y1] = [x0 + step, y0 + stepY];
      sum.fill(0);
      for (let sy = Math.max(0, Math.floor(y0)); sy < Math.min(cell.height, y1); sy++) {
        for (let sx = Math.max(0, Math.floor(x0)); sx < Math.min(cell.width, x1); sx++) {
          const share =
            (Math.min(x1, sx + 1) - Math.max(x0, sx)) * (Math.min(y1, sy + 1) - Math.max(y0, sy));
          const at = (sy * cell.width + sx) * 4;
          const alpha = pixels[at + 3] / 255;
          if (share <= 0 || alpha === 0) continue;
          for (let c = 0; c < 3; c++) sum[c] += share * alpha * pixels[at + c];
          sum[3] += share * alpha;
        }
      }
      if (sum[3] * scale * scaleY < (isSolid ? 0.4999999 : 0.001)) continue;
      const at = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        out[at + c] = Math.max(0, Math.min(255, Math.round(sum[c] / sum[3])));
      }
      out[at + 3] = 255;
    }
  }
  return out;
}

/** Removes specks and the last tint of the key colour, and closes the dark outline. */
export function cleanUp(out, width, height, key, { kind, keepColours = false }) {
  if (!keepColours) {
    for (let at = 0; at < out.length; at += 4) {
      const amount = keyness[key](out[at], out[at + 1], out[at + 2]);
      if (out[at + 3] && amount > RESIDUE[key]) subtractKey(out, at, key, amount);
    }
  }

  const seen = new Uint8Array(width * height);
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || !out[i * 4 + 3]) continue;
    seen[i] = 1;
    const speck = [i];
    for (let n = 0; n < speck.length; n++) {
      forNeighbours(speck[n], width, height, (j) => {
        if (!seen[j] && out[j * 4 + 3]) {
          seen[j] = 1;
          speck.push(j);
        }
      });
    }
    if (speck.length < MIN_SPECK_PX) for (const j of speck) out.fill(0, j * 4, j * 4 + 4);
  }

  const isEmpty = (x, y) =>
    x < 0 || y < 0 || x >= width || y >= height || !out[(y * width + x) * 4 + 3];
  const edge = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isEmpty(x, y)) continue;
      if (isEmpty(x + 1, y) || isEmpty(x - 1, y) || isEmpty(x, y + 1) || isEmpty(x, y - 1)) {
        edge.push((y * width + x) * 4);
      }
    }
  }
  for (const at of edge) {
    const [r, g, b] = out.subarray(at, at + 3);
    if (brightness(r, g, b) < OUTLINE_BRIGHTNESS[kind]) {
      out.set(OUTLINE, at);
    } else {
      const amount = keyness[key](r, g, b);
      if (amount > 4) subtractKey(out, at, key, amount);
    }
  }
}

/** Greyish steel is a little cyan by nature, dead skin is never magenta. */
export const RESIDUE = { cyan: 50, magenta: 13 };

/** Pixels that still show the key colour. */
export function countResidue(out, key) {
  let count = 0;
  for (let at = 0; at < out.length; at += 4) {
    if (out[at + 3] && keyness[key](out[at], out[at + 1], out[at + 2]) > RESIDUE[key]) count++;
  }
  return count;
}

/** Free space around the art, or null for an empty cell. */
export function getMargins(pixels, width, height) {
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let i = 0; i < width * height; i++) {
    if (!pixels[i * 4 + 3]) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  return right < 0
    ? null
    : { left, top, right: width - 1 - right, bottom: height - 1 - bottom };
}

/** The same picture facing the other way. */
export function mirror(pixels, width, height) {
  const flipped = new Uint8Array(pixels.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      flipped.set(pixels.subarray(from, from + 4), (y * width + width - 1 - x) * 4);
    }
  }
  return flipped;
}

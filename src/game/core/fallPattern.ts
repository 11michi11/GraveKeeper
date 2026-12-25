/** Where and when the falling objects of a skill land: fixed, even, and without a visible order. */

export interface FallLanding {
  /** Place in the unit disc. */
  readonly x: number;
  readonly y: number;
  readonly timeSec: number;
}

/** Candidates per place; the one farthest from all earlier places wins. */
const CANDIDATES = 40;
/** How far consecutive landings are apart at least, in disc radii. */
export const FALL_MIN_STEP = 0.6;
/** Share of a time slot by which a landing may move from its middle. */
export const FALL_TIME_JITTER = 0.3;

/** Patterns by count, with times from 0 to 1. */
const cache = new Map<number, readonly FallLanding[]>();

function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Point = readonly [x: number, y: number];

const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Best-candidate sampling: even over the disc without rings or rows. */
function spreadPlaces(count: number, random: () => number): Point[] {
  const places: Point[] = [];
  while (places.length < count) {
    let best: Point = [0, 0];
    let bestScore = -1;
    for (let i = 0; i < CANDIDATES; i++) {
      const angle = random() * Math.PI * 2;
      const radius = Math.sqrt(random());
      const place: Point = [Math.cos(angle) * radius, Math.sin(angle) * radius];
      // The rim counts as a neighbour too, or the places would crowd along it.
      let score = (1 - radius) * 2.5 + 0.04;
      for (const other of places) {
        score = Math.min(score, distance(place, other));
      }
      if (score > bestScore) {
        best = place;
        bestScore = score;
      }
    }
    places.push(best);
  }
  return places;
}

/** Orders the places so that one landing is never next to the one before. */
function scatterInTime(places: Point[], random: () => number): Point[] {
  const rest = [...places];
  const order: Point[] = [];
  while (rest.length > 0) {
    const last = order.at(-1);
    const far = last ? rest.filter((p) => distance(p, last) >= FALL_MIN_STEP) : rest;
    const next = far.length
      ? far[Math.floor(random() * far.length)]!
      : rest.reduce((a, b) => (distance(a, last!) > distance(b, last!) ? a : b));
    order.push(next);
    rest.splice(rest.indexOf(next), 1);
  }
  // The last picks can be left with no far neighbour: move them to a better spot in the order.
  const fits = (a: Point | undefined, b: Point | undefined) =>
    !a || !b || distance(a, b) >= FALL_MIN_STEP;
  for (let i = 1; i < order.length; i++) {
    if (fits(order[i - 1], order[i])) {
      continue;
    }
    const moved = order[i]!;
    order.splice(i, 1);
    const at = order.findIndex((p, j) => fits(order[j - 1], moved) && fits(moved, p));
    order.splice(at < 0 ? i : at, 0, moved);
  }
  return order;
}

/** `count` landings within `durationSec`, one per equal slot of time. The same on every call. */
export function getFallPattern(count: number, durationSec: number): readonly FallLanding[] {
  let pattern = cache.get(count);
  if (!pattern) {
    const random = seeded(count * 7919);
    pattern = scatterInTime(spreadPlaces(count, random), random).map(([x, y], i) => ({
      x,
      y,
      timeSec: (i + 0.5 + (random() * 2 - 1) * FALL_TIME_JITTER) / count,
    }));
    cache.set(count, pattern);
  }
  return pattern.map(({ x, y, timeSec }) => ({ x, y, timeSec: timeSec * durationSec }));
}

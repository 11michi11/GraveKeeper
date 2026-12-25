/**
 * PLACEHOLDER: code-drawn shapes of the aimed skills, until the Nano Banana sprites of Orders 13 and
 * 14 are approved. One function per sprite, so a sprite can replace a body; `beam` and the marks
 * are named after their sprites too. Everything is drawn from its arguments only (no random state).
 */
import type Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

/** Fixed pseudo random number 0..1. */
export function hash(i: number, salt = 0): number {
  const raw = Math.sin((i + 1) * 12.9898 + salt * 78.233) * 43758.5453;
  return raw - Math.floor(raw);
}

/** A rectangle on the 2 px detail grid. */
function px(g: G, color: number, alpha: number, x: number, y: number, w: number, h: number): void {
  g.fillStyle(color, alpha);
  g.fillRect(Math.round(x / 2) * 2, Math.round(y / 2) * 2, w, h);
}

/** A triangle from a base of `width` to a point. */
function shard(
  g: G,
  color: number,
  alpha: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  width: number,
): void {
  const length = Math.hypot(x1 - x0, y1 - y0) || 1;
  const nx = (-(y1 - y0) / length) * width * 0.5;
  const ny = ((x1 - x0) / length) * width * 0.5;
  g.fillStyle(color, alpha);
  g.fillTriangle(x0 + nx, y0 + ny, x0 - nx, y0 - ny, x1, y1);
}

/** A flat pixel oval, for shadows and puffs. */
function oval(g: G, color: number, alpha: number, x: number, y: number, rx: number, ry: number): void {
  px(g, color, alpha, x - rx, y - ry * 0.5, rx * 2, Math.max(2, ry));
  px(g, color, alpha, x - rx * 0.6, y - ry, rx * 1.2, Math.max(2, ry * 0.5));
  px(g, color, alpha, x - rx * 0.6, y + ry * 0.5, rx * 1.2, Math.max(2, ry * 0.5));
}

/** A jagged crack that gets thinner to its end. */
function crack(
  g: G,
  color: number,
  alpha: number,
  x: number,
  y: number,
  angle: number,
  length: number,
  width: number,
  seed: number,
): void {
  const steps = 4;
  let fromX = x;
  let fromY = y;
  for (let i = 0; i < steps; i++) {
    const a = angle + (hash(seed, i) - 0.5) * 1.3;
    const toX = fromX + (Math.cos(a) * length) / steps;
    const toY = fromY + (Math.sin(a) * length) / steps;
    const w = width * (1 - i / steps);
    shard(g, color, alpha, fromX, fromY, toX + Math.cos(a) * 2, toY + Math.sin(a) * 2, w + 1);
    fromX = toX;
    fromY = toY;
  }
}

/** Small loose pieces between two distances, so a mark breaks up instead of ending at a border. */
function crumbs(
  g: G,
  color: number,
  alpha: number,
  x: number,
  y: number,
  from: number,
  to: number,
  count: number,
  seed: number,
): void {
  for (let i = 0; i < count; i++) {
    const angle = hash(i, seed) * Math.PI * 2;
    const distance = from + (to - from) * hash(i, seed + 1);
    const size = hash(i, seed + 2) > 0.7 ? 4 : 2;
    px(g, color, alpha * (1.1 - distance / to / 2), x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, size, 2);
  }
}

export function ground_shadow(g: G, x: number, y: number, size: number, alpha: number): void {
  oval(g, 0x000000, alpha, x, y, size, size * 0.45);
}

/**
 * One link of a chain running upright, or level when `isLevel`: a long ring seen face on, or its
 * narrow side. Links a step of 8 px apart overlap and read as one chain.
 */
function link(g: G, x: number, y: number, isEdge: boolean, isLevel: boolean, alpha: number): void {
  const part = (color: number, across: number, along: number, w: number, h: number) =>
    isLevel
      ? px(g, color, alpha, x + along, y + across, h, w)
      : px(g, color, alpha, x + across, y + along, w, h);
  if (isEdge) {
    part(0x10151f, -4, -6, 6, 12);
    part(0x53668c, -2, -6, 2, 12);
    part(0x9db4da, -2, -4, 2, 6);
    return;
  }
  part(0x10151f, -6, -6, 10, 12);
  part(0x10151f, -4, -8, 6, 16);
  part(0x7288b0, -4, -6, 2, 12);
  part(0x53668c, 0, -6, 2, 12);
  part(0x9db4da, -2, -6, 2, 2);
  part(0x53668c, -2, 4, 2, 2);
}

/** A chain standing on its spike; `sunk` hides the spike in the ground. `lean` bends the top. */
export function chain_fall(g: G, x: number, y: number, links: number, lean: number, sunk: boolean, alpha: number): void {
  const foot = sunk ? y - 2 : y - 18;
  if (sunk) {
    // Broken stones around the buried spike.
    px(g, 0x131a29, 0.8 * alpha, x - 8, foot - 2, 16, 4);
    px(g, 0x8b93a6, alpha, x - 10, foot, 4, 2);
    px(g, 0x8b93a6, alpha, x + 6, foot - 2, 4, 4);
  } else {
    shard(g, 0x131a29, alpha, x, foot - 6, x, y + 2, 14);
    shard(g, 0x8399c2, alpha, x, foot - 4, x, y, 9);
    shard(g, 0xdcebff, alpha, x - 1, foot - 2, x, y, 3);
    px(g, 0x39445c, alpha, x - 6, foot - 8, 12, 4);
  }
  for (let i = 0; i < links; i++) {
    const t = (i + 1) / links;
    link(g, x + lean * t * t, foot - 12 - i * 10, i % 2 === 1, false, alpha * (1 - 0.45 * t * t));
  }
}

/** A four-cornered shape whose top and bottom have their own widths and middles. */
function taper(g: G, color: number, x0: number, y0: number, w0: number, x1: number, y1: number, w1: number): void {
  g.fillStyle(color, 1);
  g.fillTriangle(x0 - w0 / 2, y0, x0 + w0 / 2, y0, x1 + w1 / 2, y1);
  g.fillTriangle(x0 - w0 / 2, y0, x1 + w1 / 2, y1, x1 - w1 / 2, y1);
}

/** A tumbling graveyard lantern, its flames streaming upwards behind it. */
export function lantern_fall(g: G, x: number, y: number, time: number): void {
  const lean = Math.sin(time * 11) * 5;
  const top = x + lean;
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(time * 40 + i * 2.4) * 5;
    shard(g, [0xb8391a, 0xff7a22, 0xffd873][i]!, 0.9, top, y - 22, top + lean + sway - 6 + i * 5, y - 66 + i * 11, 14 - i * 3);
  }
  taper(g, 0x14151a, top, y - 26, 22, x, y - 3, 14);
  taper(g, 0xd9741f, top, y - 24, 16, x, y - 6, 9);
  taper(g, 0xffb03a, top - 1, y - 22, 10, x - 1, y - 9, 6);
  shard(g, 0xfff0b8, 1, x + lean * 0.4, y - 11, x + lean * 0.7, y - 22, 6);
  shard(g, 0x9a6b2f, 1, x, y - 5, top, y - 25, 3);
  shard(g, 0x14151a, 1, top, y - 24, top, y - 37, 24);
  shard(g, 0x6b6f7c, 1, top - 1, y - 27, top - 1, y - 34, 10);
  px(g, 0x14151a, 1, top - 4, y - 42, 8, 6);
  px(g, 0xc99a48, 1, top - 2, y - 40, 4, 2);
  shard(g, 0xc99a48, 1, x, y - 6, x - lean * 0.2, y + 1, 12);
}

export function bullet_fall(g: G, x: number, y: number, slantX: number, slantY: number, length: number): void {
  shard(g, 0x8f9bb0, 0.5, x, y - 4, x + slantX * length * 1.7, y + slantY * length * 1.7, 6);
  shard(g, 0xeef4ff, 0.95, x, y - 4, x + slantX * length, y + slantY * length, 4);
  px(g, 0x14151a, 1, x - 3, y - 8, 6, 8);
  px(g, 0xcdd6e6, 1, x - 2, y - 6, 4, 4);
  px(g, 0xffffff, 1, x - 2, y - 4, 2, 2);
}

/** A spear of light, pointing along its fall. */
export function spear_fall(g: G, x: number, y: number, slantX: number, slantY: number, size: number): void {
  const at = (d: number): [number, number] => [x + slantX * d * size, y + slantY * d * size];
  const [mx, my] = at(16);
  shard(g, 0xd9a84e, 0.55, mx, my, ...at(92), 8);
  shard(g, 0xf3cf6a, 0.95, mx, my, x, y, 12);
  shard(g, 0xf3cf6a, 0.95, mx, my, ...at(60), 8);
  shard(g, 0xfffbe8, 1, mx, my, x, y, 4);
  shard(g, 0xfffbe8, 1, mx, my, ...at(40), 4);
}

/** Splinters and dust thrown up and aside; `k` goes 0..1. */
function burst(g: G, x: number, y: number, k: number, seed: number, colors: readonly number[], count: number, reach: number): void {
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * (0.05 + 0.9 * hash(i, seed));
    const speed = reach * (0.4 + 0.6 * hash(i, seed + 1));
    const bx = x + Math.cos(angle) * speed * k * 1.3;
    const by = y + Math.sin(angle) * speed * k + 26 * k * k;
    const size = k < 0.5 && i % 3 === 0 ? 4 : 2;
    px(g, colors[i % colors.length]!, 1 - k * k, bx, by, size, size);
  }
}

export function chain_hit(g: G, x: number, y: number, k: number, seed: number): void {
  oval(g, 0x8b93a6, 0.4 * (1 - k), x, y, 8 + 14 * k, 4 + 5 * k);
  burst(g, x, y, k, seed, [0x9fb6d8, 0xe4f0ff, 0x4a5266], 10, 34);
}

export function lantern_hit(g: G, x: number, y: number, k: number, seed: number): void {
  for (let i = 0; i < 6; i++) {
    const angle = -Math.PI * (i / 5) * 0.9 - 0.15;
    const reach = (16 + 26 * hash(i, seed)) * (0.4 + k);
    shard(g, i % 2 ? 0xff7a22 : 0xb8391a, 1 - k, x, y, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 11 * (1 - k));
  }
  shard(g, 0xffd873, 1 - k, x, y, x, y - 30 * (1 - k * 0.5), 12 * (1 - k));
  burst(g, x, y, k, seed + 5, [0xffd873, 0xd8e8e0, 0x9a6b2f], 10, 38);
}

export function bullet_hit(g: G, x: number, y: number, k: number, seed: number): void {
  oval(g, 0xa7adb9, 0.65 * (1 - k), x, y - 6 * k, 5 + 14 * k, 3 + 6 * k);
  burst(g, x, y, k, seed, [0xeef4ff, 0xaab4c4, 0x6c6f78], 7, 28);
  if (k < 0.35) {
    // One short glint, leaning its own way.
    const lean = (hash(seed, 83) - 0.5) * 16;
    shard(g, 0xffffff, 1 - k * 2, x, y, x + lean, y - 12, 4);
  }
}

/** Where the pillar of Divine Judgment meets the ground. */
export function pillar_foot(sky: G, glow: G, x: number, y: number, width: number, alpha: number): void {
  const foot = (g: G, color: number, strength: number, size: number) => {
    g.fillStyle(color, strength * alpha);
    g.fillEllipse(x, y + 5, size * width, size * width * 0.36);
  };
  foot(sky, 0xd9a84e, 0.4, 190);
  foot(sky, 0xf3cf6a, 0.65, 122);
  foot(glow, 0xffd873, 0.55, 82);
  foot(glow, 0xfffbe8, 1, 34);
}

export function spear_hit(g: G, x: number, y: number, k: number, seed: number): void {
  for (let i = 0; i < 5; i++) {
    const angle = -Math.PI * (0.1 + 0.2 * i) + (hash(i, seed) - 0.5) * 0.4;
    const reach = (14 + 20 * hash(i, seed + 1)) * (0.4 + k);
    shard(g, i % 2 ? 0xffe29a : 0xd9a84e, 1 - k, x, y, x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 7 * (1 - k));
  }
  oval(g, 0xfffbe8, 0.7 * (1 - k), x, y, 8 * (1 - k), 3);
}

/** A loop of chain around a standing body: the far half lies behind it, the near half in front. */
export function chain_loop(back: G, front: G, x: number, y: number, alpha: number, time: number): void {
  const strain = Math.sin(time * 9) * 0.8;
  // Slung slantwise around the waist, not a level ring.
  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.2;
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const lift = cos * 7 + sin * 7 + strain;
    link(sin > 0 ? front : back, x + cos * 24, y - 24 + lift, i % 2 === 1, Math.abs(sin) > 0.6, alpha);
  }
  // Two short ends pulling it to the ground.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      link(back, x + side * (27 + i * 5), y - 14 + side * 6 + i * 8, i % 2 === 0, false, alpha);
    }
  }
}

/** A low ground flame of three tongues. */
export function flame(g: G, x: number, y: number, height: number, time: number, seed: number, alpha: number): void {
  const bend = Math.sin(time * 9 + seed * 2.3) * height * 0.22;
  const lick = 0.75 + 0.25 * Math.sin(time * 17 + seed * 5.1);
  const w = 4 + height * 0.28;
  oval(g, 0xd9561a, 0.22 * alpha, x, y, w, w * 0.4);
  shard(g, 0x9c2a14, 0.85 * alpha, x - w * 0.35, y, x - w * 0.6 + bend * 0.4, y - height * 0.65 * (1.6 - lick), w * 0.8);
  shard(g, 0xe65a1c, 0.9 * alpha, x + w * 0.1, y + 1, x + bend, y - height * lick * 1.15, w);
  shard(g, 0xffa42e, 0.95 * alpha, x + w * 0.3, y, x + w * 0.5 + bend * 0.5, y - height * 0.6 * lick, w * 0.6);
  shard(g, 0xffe38a, alpha, x, y, x + bend * 0.5, y - height * 0.45 * lick, w * 0.45);
}

export function smoke_puff(g: G, x: number, y: number, radius: number, alpha: number, seed: number): void {
  for (let i = 0; i < 3; i++) {
    const dx = (hash(i, seed) - 0.5) * radius * 1.3;
    const dy = (hash(i, seed + 1) - 0.5) * radius * 0.9;
    const r = radius * (0.5 + 0.35 * hash(i, seed + 2));
    oval(g, i === 0 ? 0xb9b4bc : 0x7d7984, alpha, x + dx, y + dy, r, r * 0.75);
  }
}

/** Stone splinters and dust thrown back from a wall; `angle` points back. */
export function stone_burst(g: G, x: number, y: number, angle: number, k: number): void {
  smoke_puff(g, x + Math.cos(angle) * 18 * k, y + Math.sin(angle) * 18 * k, 8 + 18 * k, 0.5 * (1 - k), 71);
  for (let i = 0; i < 14; i++) {
    const a = angle + (hash(i, 72) - 0.5) * 2.2;
    const d = (20 + 55 * hash(i, 73)) * Math.sqrt(k);
    const size = i % 3 === 0 ? 6 : 4;
    px(g, [0xb6b2aa, 0x7b7872, 0xffc06a][i % 3]!, 1 - k * k, x + Math.cos(a) * d, y + Math.sin(a) * d + 30 * k * k, size, size - 2);
  }
}

/** The heavy lead bullet of Gravebreaker Shot, flying along `angle`. */
export function gravebreaker_bullet(g: G, x: number, y: number, angle: number): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  shard(g, 0xc4521a, 0.8, x, y, x - cos * 110, y - sin * 110, 12);
  shard(g, 0xffa42e, 0.95, x, y, x - cos * 70, y - sin * 70, 8);
  shard(g, 0x2a2c34, 1, x - cos * 6, y - sin * 6, x + cos * 14, y + sin * 14, 12);
  shard(g, 0xfff0c8, 1, x, y, x - cos * 34, y - sin * 34, 4);
}

/**
 * A ragged shaft of light from one point to another. `layers` are [width, color, alpha], outer
 * first; the last `fade` share of the length thins out.
 */
export function beam(
  g: G,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  layers: readonly (readonly [number, number, number])[],
  time: number,
  fade = 0.15,
): void {
  const length = Math.hypot(x1 - x0, y1 - y0);
  if (length < 1) {
    return;
  }
  const ux = (x1 - x0) / length;
  const uy = (y1 - y0) / length;
  const steps = Math.ceil(length / 36);
  const frame = Math.floor(time * 24);
  layers.forEach(([width, color, alpha], layer) => {
    let last: [number, number, number, number, number] | null = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x0 + ux * length * t;
      const y = y0 + uy * length * t;
      const tail = t > 1 - fade ? (1 - t) / fade : 1;
      // The two edges are ragged on their own.
      const left = width * 0.5 * (0.7 + 0.5 * hash(i + frame * 7, layer)) * (0.25 + 0.75 * tail);
      const right = width * 0.5 * (0.7 + 0.5 * hash(i + frame * 7, layer + 9)) * (0.25 + 0.75 * tail);
      const edge: [number, number, number, number, number] = [
        x - uy * left,
        y + ux * left,
        x + uy * right,
        y - ux * right,
        tail,
      ];
      if (last) {
        g.fillStyle(color, alpha * (0.3 + 0.7 * Math.min(last[4], 1)));
        g.fillTriangle(last[0], last[1], last[2], last[3], edge[0], edge[1]);
        g.fillTriangle(last[2], last[3], edge[2], edge[3], edge[0], edge[1]);
      }
      last = edge;
    }
  });
}

/** Cracks running from the middle of the circle, with gaps towards the rim. */
export function mark_chains(g: G, x: number, y: number, radius: number): void {
  for (let i = 0; i < 11; i++) {
    const angle = (i / 11) * Math.PI * 2 + hash(i, 1) * 0.5;
    let from = 8 + 14 * hash(i, 2);
    for (let part = 0; part < 3 && from < radius * 0.9; part++) {
      const length = Math.min(radius * (0.22 + 0.16 * hash(i, 3 + part)), radius - from);
      const a = angle + (hash(i, 6 + part) - 0.5) * 0.35;
      const cx = x + Math.cos(a) * from;
      const cy = y + Math.sin(a) * from;
      crack(g, 0x141b2c, 0.75, cx, cy, a, length, 9 - part * 2, i * 11 + part);
      crack(g, part === 0 ? 0xbfdcff : 0x6f93c4, 0.95, cx, cy, a, length - 4, 4 - part, i * 11 + part);
      from += length + 8 + 14 * hash(i, 9 + part);
    }
  }
  crumbs(g, 0x86aad8, 0.9, x, y, radius * 0.62, radius, 90, 20);
}

/** Where one chain struck: a small star of cracks and two loose links. */
export function mark_chain_strike(g: G, x: number, y: number, seed: number): void {
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2 + hash(i, seed);
    const length = 16 + 22 * hash(i, seed + 1);
    crack(g, 0x141b2c, 0.8, x, y, angle, length, 7, seed + i);
    crack(g, 0x9fc4f0, 0.9, x, y, angle, length * 0.7, 3, seed + i);
  }
  for (let i = 0; i < 2; i++) {
    const angle = hash(i, seed + 3) * Math.PI * 2;
    link(g, x + Math.cos(angle) * 20, y + Math.sin(angle) * 12, i === 0, true, 0.7);
  }
}

/** A patch of scorched, ragged earth with a few glowing embers. */
export function mark_flare(g: G, x: number, y: number, radius: number, seed: number): void {
  for (const [scale, color, alpha] of [[1, 0x1c0f0a, 0.45], [0.6, 0x0d0807, 0.5]] as const) {
    const points = 11;
    let lastX = 0;
    let lastY = 0;
    for (let i = 0; i <= points; i++) {
      const angle = ((i % points) / points) * Math.PI * 2;
      const r = radius * scale * (0.45 + 0.75 * hash(i % points, seed));
      const px1 = x + Math.cos(angle) * r;
      const py1 = y + Math.sin(angle) * r * 0.85;
      if (i > 0) {
        g.fillStyle(color, alpha);
        g.fillTriangle(x, y, lastX, lastY, px1, py1);
      }
      lastX = px1;
      lastY = py1;
    }
  }
  for (let i = 0; i < 3; i++) {
    crack(g, 0x93380f, 0.8, x, y, hash(i, seed + 4) * Math.PI * 2, radius * 0.75, 3, seed + i);
  }
  crumbs(g, 0xff9a30, 0.9, x, y, radius * 0.2, radius * 1.2, 12, seed + 6);
}

/** One bullet hole with its lip and short cracks. */
export function mark_tempest(g: G, x: number, y: number, seed: number): void {
  oval(g, 0xa9adb6, 0.4, x, y + 1, 6, 3);
  oval(g, 0x08090c, 0.85, x, y, 4, 2);
  crack(g, 0x0c0d11, 0.6, x, y, hash(0, seed) * Math.PI * 2, 8 + 6 * hash(1, seed), 2, seed);
  // Chips of stone thrown beside the hole.
  for (let i = 0; i < 3; i++) {
    const angle = hash(i, seed + 2) * Math.PI * 2;
    px(g, 0xb6bac4, 0.6, x + Math.cos(angle) * 9, y + Math.sin(angle) * 6, 2, 2);
  }
}

/** A sun burnt into the ground: a small cross, broken rays and fading embers of light. */
export function mark_judgment(g: G, x: number, y: number, radius: number): void {
  const ray = (angle: number, from: number, to: number, width: number, color: number, alpha: number) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    shard(g, color, alpha, x + cos * from, y + sin * from, x + cos * to, y + sin * to, width);
  };
  for (let i = 0; i < 20; i++) {
    const angle = (i / 20) * Math.PI * 2 + (hash(i, 30) - 0.5) * 0.12;
    const long = i % 2 === 0;
    const from = radius * (0.27 + 0.05 * hash(i, 31));
    const to = radius * (long ? 0.6 + 0.14 * hash(i, 32) : 0.42 + 0.08 * hash(i, 32));
    ray(angle, from, to, long ? 13 : 8, 0x7a5a22, 0.55);
    ray(angle, from + 2, to - 6, long ? 7 : 4, 0xf3cf6a, 0.8);
    if (long) {
      ray(angle + 0.05, to + 10, to + 10 + radius * 0.14 * hash(i, 33), 6, 0xd9a84e, 0.65);
    }
  }
  for (let i = 0; i < 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    if (hash(i, 34) > 0.3) {
      const r = radius * (0.2 + 0.02 * hash(i, 35));
      px(g, 0xf3cf6a, 0.85, x + Math.cos(angle) * r - 3, y + Math.sin(angle) * r - 2, 6, 4);
    }
  }
  for (const [angle, length] of [[-Math.PI / 2, 40], [Math.PI / 2, 46], [0, 32], [Math.PI, 32]] as const) {
    ray(angle, 0, length, 14, 0xfff0b8, 0.9);
  }
  crumbs(g, 0xffe29a, 0.9, x, y, radius * 0.7, radius, 90, 36);
}

/** Cracked stones where the pillar struck. */
export function mark_crater(g: G, x: number, y: number): void {
  oval(g, 0x17120c, 0.45, x, y, 46, 30);
  for (let i = 0; i < 9; i++) {
    crack(g, 0x0d0b09, 0.85, x, y, (i / 9) * Math.PI * 2 + hash(i, 40), 40 + 36 * hash(i, 41), 8, 40 + i);
  }
  crumbs(g, 0x8b8478, 0.9, x, y, 30, 80, 30, 42);
}

import { describe, expect, it } from 'vitest';
import {
  CONTACT_TOLERANCE_PX,
  isTouching,
  KEEPER_BODY_RADIUS_PX,
  moveKeeperAmongBodies,
  resolveBodies,
  type CircleBody,
  type KeeperBody,
  type WallMover,
} from '../src/game/core/bodyCollision';

const open: WallMover = (x, y, dx, dy) => ({ x: x + dx, y: y + dy });

/** A room bounded on the given sides; boxes stop flush with the wall. */
function room(minX: number, maxX: number, minY = -1e6, maxY = 1e6): WallMover {
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return (x, y, dx, dy, halfW, halfH) => ({
    x: clamp(x + dx, minX + halfW, maxX - halfW),
    y: clamp(y + dy, minY + halfH, maxY - halfH),
  });
}

const zombie = (id: number, x: number, y: number, radius = 16): CircleBody => ({
  id,
  x,
  y,
  radius,
});

const keeperAt = (x: number, y: number): KeeperBody => ({
  x,
  y,
  radius: KEEPER_BODY_RADIUS_PX,
  halfW: 18,
  halfH: 16,
});

function maxOverlap(bodies: { x: number; y: number; radius: number }[]): number {
  let worst = 0;
  bodies.forEach((a, i) => {
    for (const b of bodies.slice(i + 1)) {
      worst = Math.max(worst, a.radius + b.radius - Math.hypot(a.x - b.x, a.y - b.y));
    }
  });
  return worst;
}

describe('resolveBodies', () => {
  it('splits the push between two overlapping zombies', () => {
    const a = zombie(1, 100, 100);
    const b = zombie(2, 120, 100);
    resolveBodies([a, b], null, open);
    expect(maxOverlap([a, b])).toBeLessThan(0.1);
    expect(a.x).toBeCloseTo(94, 0);
    expect(b.x).toBeCloseTo(126, 0);
  });

  it('separates coincident centres the same way every time', () => {
    const run = () => {
      const pair = [zombie(3, 50, 50), zombie(4, 50, 50)];
      resolveBodies(pair, null, open);
      return pair;
    };
    const first = run();
    expect(maxOverlap(first)).toBeLessThan(0.1);
    expect(run()).toEqual(first);
  });

  it('gives the whole push to the other zombie when one is against a wall', () => {
    const a = zombie(1, 16, 100);
    const b = zombie(2, 36, 100);
    resolveBodies([a, b], null, room(0, 1000));
    expect(a.x).toBe(16);
    expect(b.x).toBeCloseTo(48, 0);
  });

  it('separates a brute and a shambler side by side in a 64px alley', () => {
    const a = zombie(1, 22, 100, 22);
    const b = zombie(2, 40, 101);
    resolveBodies([a, b], null, room(0, 64));
    expect(maxOverlap([a, b])).toBeLessThan(0.5);
    expect(a.x).toBeGreaterThanOrEqual(22);
    expect(b.x).toBeLessThanOrEqual(48);
  });

  it('moves the zombie, never the Keeper, when there is room', () => {
    const keeper = keeperAt(100, 100);
    const z = zombie(1, 110, 100);
    resolveBodies([z], keeper, open);
    expect(keeper).toMatchObject({ x: 100, y: 100 });
    expect(z.x).toBeCloseTo(134, 0);
    expect(isTouching(z, keeper)).toBe(true);
  });

  it('nudges the Keeper only when the zombie is wedged', () => {
    const keeper = keeperAt(40, 16);
    const z = zombie(1, 16, 16);
    // A dead-end slot one body tall: the zombie has nowhere to go.
    resolveBodies([z], keeper, room(0, 1000, 0, 32));
    expect(z.x).toBe(16);
    expect(keeper.x).toBeCloseTo(50, 0);
  });

  it('does not let a queue push the Keeper', () => {
    const keeper = keeperAt(100, 32);
    const queue = [1, 2, 3, 4].map((id) => zombie(id, 100 + id * 20, 32));
    resolveBodies(queue, keeper, room(0, 1000, 0, 64));
    expect(keeper).toMatchObject({ x: 100, y: 32 });
    expect(maxOverlap([keeper, ...queue])).toBeLessThan(0.5);
  });

  it('resolves a 30-zombie pile in the open', () => {
    const pile = Array.from({ length: 30 }, (_, i) => zombie(i + 1, 500, 500, i % 5 ? 16 : 22));
    // A pile this deep may take a few ticks, as it would in the game.
    for (let tick = 0; tick < 10; tick++) {
      resolveBodies(pile, null, open);
    }
    expect(maxOverlap(pile)).toBeLessThan(1);
  });
});

describe('moveKeeperAmongBodies', () => {
  const z = zombie(1, 100, 100);

  it('stops at contact instead of pushing', () => {
    const next = moveKeeperAmongBodies(keeperAt(50, 100), 40, 0, [z], open);
    expect(next.x).toBeCloseTo(66, 3);
    expect(next.y).toBe(100);
    expect(z.x).toBe(100);
  });

  it('cannot tunnel through with a long step', () => {
    expect(moveKeeperAmongBodies(keeperAt(50, 100), 200, 0, [z], open).x).toBeCloseTo(66, 3);
  });

  it('slides around a zombie', () => {
    let pos = { x: 66, y: 90 };
    for (let i = 0; i < 40; i++) {
      pos = moveKeeperAmongBodies(keeperAt(pos.x, pos.y), 4, 0, [z], open);
      expect(Math.hypot(pos.x - z.x, pos.y - z.y)).toBeGreaterThan(33.99);
    }
    expect(pos.x).toBeGreaterThan(130);
  });

  it('stops between two zombies without entering either', () => {
    const pair = [zombie(1, 100, 80), zombie(2, 100, 120)];
    let pos = { x: 40, y: 100 };
    for (let i = 0; i < 40; i++) {
      pos = moveKeeperAmongBodies(keeperAt(pos.x, pos.y), 4, 0, pair, open);
    }
    for (const body of pair) {
      expect(Math.hypot(pos.x - body.x, pos.y - body.y)).toBeGreaterThan(33.9);
    }
  });

  it('can always walk away from an overlap', () => {
    expect(moveKeeperAmongBodies(keeperAt(90, 100), -5, 0, [z], open).x).toBe(85);
    expect(moveKeeperAmongBodies(keeperAt(90, 100), 5, 0, [z], open).x).toBe(90);
  });
});

describe('isTouching', () => {
  it('allows a small tolerance beyond contact', () => {
    const keeper = keeperAt(0, 0);
    const reach = KEEPER_BODY_RADIUS_PX + 16;
    expect(isTouching(zombie(1, reach + CONTACT_TOLERANCE_PX, 0), keeper)).toBe(true);
    expect(isTouching(zombie(1, reach + CONTACT_TOLERANCE_PX + 0.5, 0), keeper)).toBe(false);
  });
});

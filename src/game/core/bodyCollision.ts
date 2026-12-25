/** Solid circular bodies: the Keeper and zombies never overlap (GAME_DESIGN_SPEC "Solid Bodies"). */
import type { Vec2 } from '../../data';

export const KEEPER_BODY_RADIUS_PX = 18;
/** Separated bodies rest exactly at contact, so "touching" needs a little slack. */
export const CONTACT_TOLERANCE_PX = 2;

const MAX_SOLVER_ITERATIONS = 24;
const SETTLED_OVERLAP_PX = 0.05;
const PUSH_SLOP_PX = 0.02;
/** Longest single wall-checked move; longer ones could jump across a wall tile. */
const WALL_STEP_PX = 16;
/** A push that achieves less than this share of its length counts as stopped by a wall. */
const BLOCKED_SHARE = 0.25;
/** Offset, as a share of the contact distance, under which a body may slide to either side. */
const EITHER_SIDE_SHARE = 0.25;
const STEP_CLIP_PASSES = 8;
const GOLDEN_ANGLE_RAD = 2.399963229728653;

export interface CircleBody {
  readonly id: number;
  x: number;
  y: number;
  readonly radius: number;
}

export interface KeeperBody {
  x: number;
  y: number;
  readonly radius: number;
  /** Half extents of the box the Keeper collides with walls with. */
  readonly halfW: number;
  readonly halfH: number;
}

/** Moves a box by a step, stopping at walls. */
export type WallMover = (
  x: number,
  y: number,
  dx: number,
  dy: number,
  halfW: number,
  halfH: number,
) => Vec2;

export function isTouching(
  a: { x: number; y: number; radius: number },
  b: { x: number; y: number; radius: number },
  tolerancePx = CONTACT_TOLERANCE_PX,
): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const reach = a.radius + b.radius + tolerancePx;
  return dx * dx + dy * dy <= reach * reach;
}

/**
 * Shortens a step so it does not enter any body, keeping the sideways part so the mover slides.
 * Moving away is never restricted, so an already overlapping mover can always get out.
 */
export function clipStepAgainstBodies(
  x: number,
  y: number,
  dx: number,
  dy: number,
  radius: number,
  bodies: readonly CircleBody[],
): Vec2 {
  let stepX = dx;
  let stepY = dy;
  for (let pass = 0; pass < STEP_CLIP_PASSES; pass++) {
    let clipped = false;
    for (const body of bodies) {
      const ox = x - body.x;
      const oy = y - body.y;
      const dist = Math.hypot(ox, oy);
      if (dist < 1e-6) {
        continue;
      }
      const nx = ox / dist;
      const ny = oy / dist;
      const gap = Math.max(0, dist - radius - body.radius);
      const excess = -(stepX * nx + stepY * ny) - gap;
      if (excess > 1e-3) {
        stepX += nx * excess;
        stepY += ny * excess;
        clipped = true;
      }
    }
    if (!clipped) {
      return { x: stepX, y: stepY };
    }
  }
  // Wedged between bodies.
  return { x: 0, y: 0 };
}

/** The Keeper's own step: blocked by zombies and walls, sliding along both. */
export function moveKeeperAmongBodies(
  keeper: KeeperBody,
  dx: number,
  dy: number,
  bodies: readonly CircleBody[],
  walls: WallMover,
): Vec2 {
  const { x, y, radius, halfW, halfH } = keeper;
  const step = clipStepAgainstBodies(x, y, dx, dy, radius, bodies);
  const walled = walls(x, y, step.x, step.y, halfW, halfH);
  // A wall can remove one axis of the step, turning what is left towards a zombie.
  const again = clipStepAgainstBodies(x, y, walled.x - x, walled.y - y, radius, bodies);
  if (Math.abs(x + again.x - walled.x) < 1e-3 && Math.abs(y + again.y - walled.y) < 1e-3) {
    return walled;
  }
  return walls(x, y, again.x, again.y, halfW, halfH);
}

function moveBody(
  body: { x: number; y: number },
  dx: number,
  dy: number,
  halfW: number,
  halfH: number,
  walls: WallMover,
): void {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / WALL_STEP_PX));
  for (let i = 0; i < steps; i++) {
    const next = walls(body.x, body.y, dx / steps, dy / steps, halfW, halfH);
    body.x = next.x;
    body.y = next.y;
  }
}

/** Pushes a zombie along a unit vector and returns how far it really got along it. */
function shove(body: CircleBody, nx: number, ny: number, dist: number, walls: WallMover): number {
  const { x, y } = body;
  moveBody(body, nx * dist, ny * dist, body.radius, body.radius, walls);
  return (body.x - x) * nx + (body.y - y) * ny;
}

/**
 * For a push that a wall stops: moves the body clear of `other` along one axis instead
 * (typically up or down an alley). Returns false, without moving it, if neither axis has room.
 */
function slideClear(
  body: CircleBody,
  other: { x: number; y: number; radius: number },
  walls: WallMover,
): boolean {
  const minDist = body.radius + other.radius;
  const startX = body.x;
  const startY = body.y;
  const verticalFirst = Math.abs(startX - other.x) >= Math.abs(startY - other.y);

  for (let attempt = 0; attempt < 4; attempt++) {
    const vertical = attempt < 2 ? verticalFirst : !verticalFirst;
    const across = vertical ? startX - other.x : startY - other.y;
    if (Math.abs(across) >= minDist) {
      continue;
    }
    const along = vertical ? startY - other.y : startX - other.x;
    const nearSide = Math.sign(along) || (body.id % 2 === 0 ? 1 : -1);
    const side = attempt % 2 === 0 ? nearSide : -nearSide;
    // Never jump through the other body: only a near-centred one may take either side.
    if (side !== nearSide && Math.abs(along) > minDist * EITHER_SIDE_SHARE) {
      continue;
    }
    const offset = side * (Math.sqrt(minDist * minDist - across * across) + PUSH_SLOP_PX) - along;
    moveBody(body, vertical ? 0 : offset, vertical ? offset : 0, body.radius, body.radius, walls);
    if (Math.hypot(body.x - other.x, body.y - other.y) >= minDist - SETTLED_OVERLAP_PX) {
      return true;
    }
    body.x = startX;
    body.y = startY;
  }
  return false;
}

// Scratch buffers reused every frame.
const order: CircleBody[] = [];
/** Touches the Keeper, directly or through other zombies: cannot give way towards them. */
const anchored: boolean[] = [];
/** Has a wall-stopped zombie behind it, so it cannot leave the Keeper's way. */
const backed: boolean[] = [];

/**
 * Separates overlapping zombies and moves zombies out of the Keeper, mutating positions.
 * The Keeper only moves when a zombie is wedged against walls. Pass `null` while rolling.
 */
export function resolveBodies(
  zombies: readonly CircleBody[],
  keeper: KeeperBody | null,
  walls: WallMover,
): void {
  order.length = 0;
  for (const z of zombies) {
    order.push(z);
  }
  // Working outwards from the Keeper settles a queue in a single pass.
  if (keeper !== null) {
    order.sort(
      (a, b) =>
        (a.x - keeper.x) ** 2 + (a.y - keeper.y) ** 2 -
          ((b.x - keeper.x) ** 2 + (b.y - keeper.y) ** 2) || a.id - b.id,
    );
  }
  const count = order.length;

  for (let iteration = 0; iteration < MAX_SOLVER_ITERATIONS; iteration++) {
    let settled = true;
    for (let i = 0; i < count; i++) {
      anchored[i] = keeper !== null && isTouching(order[i]!, keeper);
      backed[i] = false;
    }

    for (let i = 0; i < count; i++) {
      const a = order[i]!;
      for (let j = i + 1; j < count; j++) {
        const b = order[j]!;
        const minDist = a.radius + b.radius;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          if (minDist - dist > SETTLED_OVERLAP_PX) {
            settled = false;
            // Coincident centres get a fixed direction derived from the ids.
            const angle = (a.id * 31 + b.id) * GOLDEN_ANGLE_RAD;
            const nx = dist > 1e-4 ? dx / dist : Math.cos(angle);
            const ny = dist > 1e-4 ? dy / dist : Math.sin(angle);
            const need = minDist - dist + PUSH_SLOP_PX;
            const aHolds = anchored[i]! && !anchored[j];
            const share = aHolds ? need : need / 2;
            const bMoved = shove(b, nx, ny, share, walls);
            // Behind a body that cannot give way, a stopped zombie tries to slide past first.
            if (!(aHolds && bMoved < share - PUSH_SLOP_PX && slideClear(b, a, walls))) {
              if (aHolds && bMoved < share * BLOCKED_SHARE) {
                backed[i] = true;
              }
              const rest = need - bMoved;
              const left = rest - (rest > 0 ? shove(a, -nx, -ny, rest, walls) : 0);
              if (left > PUSH_SLOP_PX && left - shove(b, nx, ny, left, walls) > PUSH_SLOP_PX) {
                slideClear(b, a, walls);
              }
            }
          }
        }
        if (anchored[i] && isTouching(a, b)) {
          anchored[j] = true;
        }
      }
    }

    if (keeper !== null) {
      for (let i = 0; i < count; i++) {
        const z = order[i]!;
        const minDist = z.radius + keeper.radius;
        const dx = z.x - keeper.x;
        const dy = z.y - keeper.y;
        const dist = Math.hypot(dx, dy);
        if (minDist - dist <= SETTLED_OVERLAP_PX) {
          continue;
        }
        settled = false;
        const nx = dist > 1e-4 ? dx / dist : Math.cos(z.id * GOLDEN_ANGLE_RAD);
        const ny = dist > 1e-4 ? dy / dist : Math.sin(z.id * GOLDEN_ANGLE_RAD);
        let left = minDist - dist + PUSH_SLOP_PX;
        if (!backed[i]) {
          left -= shove(z, nx, ny, left, walls);
          if (left > PUSH_SLOP_PX && slideClear(z, keeper, walls)) {
            left = 0;
          }
        }
        if (left > PUSH_SLOP_PX) {
          moveBody(keeper, -nx * left, -ny * left, keeper.halfW, keeper.halfH, walls);
        }
      }
    }

    if (settled) {
      break;
    }
  }
}

import {
  getTileAt,
  isTileWalkable,
  TILE_SIZE,
  type GraveyardMapData,
  type MapTile,
  type TileCoord,
  type Vec2,
  type ZoneId,
} from '../../data';
import { resolveStandTile } from './collision';

export const FLOW_FIELD_UNREACHABLE = -1;

/** Squares apart on foot within which a near target is on the same side of every wall. */
const MAX_DIRECT_STEPS = 3;

export interface FlowField {
  readonly width: number;
  readonly height: number;
  readonly targetTileX: number;
  readonly targetTileY: number;
  readonly distances: Int16Array; // -1 = blocked/unreachable, 0 = target tile, >0 = BFS steps
}

export interface SeparationBody {
  readonly id: number;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

const CARDINAL_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1], // N
  [1, 0], // E
  [0, 1], // S
  [-1, 0], // W
];

const SPAWN_STAND_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], // S
  [1, 0], // E
  [-1, 0], // W
  [0, -1], // N
];

const OCTA_DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];

function isWalkableForFlow(
  tile: MapTile | null,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  if (unlockedZones !== undefined && tile?.type === 'GATE' && tile.zoneId !== undefined) {
    return !tile.gatePillar && unlockedZones.has(tile.zoneId);
  }
  return isTileWalkable(tile, unlockedZone);
}

function findNearestWalkableSeed(
  map: GraveyardMapData,
  tx: number,
  ty: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): TileCoord | null {
  const clampedX = Math.max(0, Math.min(map.width - 1, tx));
  const clampedY = Math.max(0, Math.min(map.height - 1, ty));

  if (isWalkableForFlow(getTileAt(map, clampedX, clampedY), unlockedZone, unlockedZones)) {
    return { x: clampedX, y: clampedY };
  }

  let best: TileCoord | null = null;
  let bestDistSq = Number.POSITIVE_INFINITY;

  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx === 0 && dy === 0) {
        continue;
      }
      const nx = clampedX + dx;
      const ny = clampedY + dy;
      if (!isWalkableForFlow(getTileAt(map, nx, ny), unlockedZone, unlockedZones)) {
        continue;
      }
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        best = { x: nx, y: ny };
      }
    }
  }

  return best;
}

export function computeFlowField(
  map: GraveyardMapData,
  targetTileX: number,
  targetTileY: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): FlowField {
  const { width, height } = map;
  const total = width * height;
  const distances = new Int16Array(total);
  distances.fill(FLOW_FIELD_UNREACHABLE);

  const seed = findNearestWalkableSeed(map, targetTileX, targetTileY, unlockedZone, unlockedZones);
  if (!seed) {
    return {
      width,
      height,
      targetTileX,
      targetTileY,
      distances,
    };
  }

  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const seedIdx = seed.y * width + seed.x;
  distances[seedIdx] = 0;
  queue[tail++] = seedIdx;

  while (head < tail) {
    const idx = queue[head++]!;
    const cx = idx % width;
    const cy = (idx - cx) / width;
    const nextDist = distances[idx]! + 1;

    // N
    if (cy > 0) {
      const nIdx = idx - width;
      if (
        distances[nIdx] === FLOW_FIELD_UNREACHABLE &&
        isWalkableForFlow(map.tiles[nIdx] ?? null, unlockedZone, unlockedZones)
      ) {
        distances[nIdx] = nextDist;
        queue[tail++] = nIdx;
      }
    }
    // E
    if (cx + 1 < width) {
      const nIdx = idx + 1;
      if (
        distances[nIdx] === FLOW_FIELD_UNREACHABLE &&
        isWalkableForFlow(map.tiles[nIdx] ?? null, unlockedZone, unlockedZones)
      ) {
        distances[nIdx] = nextDist;
        queue[tail++] = nIdx;
      }
    }
    // S
    if (cy + 1 < height) {
      const nIdx = idx + width;
      if (
        distances[nIdx] === FLOW_FIELD_UNREACHABLE &&
        isWalkableForFlow(map.tiles[nIdx] ?? null, unlockedZone, unlockedZones)
      ) {
        distances[nIdx] = nextDist;
        queue[tail++] = nIdx;
      }
    }
    // W
    if (cx > 0) {
      const nIdx = idx - 1;
      if (
        distances[nIdx] === FLOW_FIELD_UNREACHABLE &&
        isWalkableForFlow(map.tiles[nIdx] ?? null, unlockedZone, unlockedZones)
      ) {
        distances[nIdx] = nextDist;
        queue[tail++] = nIdx;
      }
    }
  }

  return {
    width,
    height,
    targetTileX: seed.x,
    targetTileY: seed.y,
    distances,
  };
}

function normalizeVec(x: number, y: number): Vec2 {
  const len = Math.hypot(x, y);
  if (len <= 1e-6) {
    return { x: 0, y: 0 };
  }
  return { x: x / len, y: y / len };
}

export function sampleFlowDirection(
  field: FlowField,
  map: GraveyardMapData,
  worldX: number,
  worldY: number,
  targetWorldX: number,
  targetWorldY: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): Vec2 {
  const toTargetX = targetWorldX - worldX;
  const toTargetY = targetWorldY - worldY;
  const directDist = Math.hypot(toTargetX, toTargetY);

  const { x: tx, y: ty } = resolveStandTile(map, worldX, worldY);
  const isNear = directDist <= 1.25 * TILE_SIZE;

  if (tx < 0 || ty < 0 || tx >= field.width || ty >= field.height) {
    return isNear ? normalizeVec(toTargetX, toTargetY) : { x: 0, y: 0 };
  }

  const curIdx = ty * field.width + tx;
  const curDist = field.distances[curIdx]!;
  // A target that is near but many squares away on foot is behind a thin wall: walk around it.
  if (curDist === 0 || (isNear && curDist <= MAX_DIRECT_STEPS)) {
    return normalizeVec(toTargetX, toTargetY);
  }

  const directDir = normalizeVec(toTargetX, toTargetY);

  let bestTx = -1;
  let bestTy = -1;
  let bestDist = Number.POSITIVE_INFINITY;
  let bestAlign = Number.NEGATIVE_INFINITY;

  const candidateDirs = curDist === FLOW_FIELD_UNREACHABLE ? CARDINAL_DIRS : OCTA_DIRS;

  for (const [dx, dy] of candidateDirs) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (nx < 0 || ny < 0 || nx >= field.width || ny >= field.height) {
      continue;
    }

    const nIdx = ny * field.width + nx;
    const nDist = field.distances[nIdx]!;
    if (nDist === FLOW_FIELD_UNREACHABLE) {
      continue;
    }

    if (dx !== 0 && dy !== 0) {
      // Prevent diagonal corner cutting through solid walls or locked gates
      const adjXWalkable = isWalkableForFlow(
        getTileAt(map, tx + dx, ty),
        unlockedZone,
        unlockedZones,
      );
      const adjYWalkable = isWalkableForFlow(
        getTileAt(map, tx, ty + dy),
        unlockedZone,
        unlockedZones,
      );
      if (!adjXWalkable || !adjYWalkable) {
        continue;
      }
    } else if (curDist === FLOW_FIELD_UNREACHABLE) {
      if (!isWalkableForFlow(getTileAt(map, nx, ny), unlockedZone, unlockedZones)) {
        continue;
      }
    }

    const stepDir = normalizeVec(dx, dy);
    const align = stepDir.x * directDir.x + stepDir.y * directDir.y;

    if (nDist < bestDist || (nDist === bestDist && align > bestAlign)) {
      bestDist = nDist;
      bestAlign = align;
      bestTx = nx;
      bestTy = ny;
    }
  }

  if (bestTx < 0 || bestTy < 0) {
    return { x: 0, y: 0 };
  }

  const nextCenterX = (bestTx + 0.5) * TILE_SIZE;
  const nextCenterY = (bestTy + 0.5) * TILE_SIZE;
  return normalizeVec(nextCenterX - worldX, nextCenterY - worldY);
}

export function findSpawnStandTile(
  map: GraveyardMapData,
  plotTileX: number,
  plotTileY: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
  plotWidth = 1,
  plotHeight = 1,
): TileCoord {
  for (const [dx, dy] of SPAWN_STAND_DIRS) {
    const nx = plotTileX + (dx > 0 ? plotWidth : dx);
    const ny = plotTileY + (dy > 0 ? plotHeight : dy);
    if (isWalkableForFlow(getTileAt(map, nx, ny), unlockedZone, unlockedZones)) {
      return { x: nx, y: ny };
    }
  }
  return { x: plotTileX, y: plotTileY };
}

export function computeSeparationVector(
  body: SeparationBody,
  others: readonly SeparationBody[],
  maxPush = 1,
): Vec2 {
  let pushX = 0;
  let pushY = 0;

  for (const other of others) {
    if (other.id === body.id) {
      continue;
    }

    const minDist = body.radius + other.radius;
    if (minDist <= 0) {
      continue;
    }

    const dx = body.x - other.x;
    const dy = body.y - other.y;
    const distSq = dx * dx + dy * dy;

    if (distSq >= minDist * minDist) {
      continue;
    }

    if (distSq <= 1e-8) {
      // Exact overlap: deterministically separate using entity IDs
      const angle = ((body.id - other.id) * 2.399963229728653) % (Math.PI * 2);
      pushX += Math.cos(angle);
      pushY += Math.sin(angle);
      continue;
    }

    const dist = Math.sqrt(distSq);
    const strength = (minDist - dist) / minDist;
    pushX += (dx / dist) * strength;
    pushY += (dy / dist) * strength;
  }

  const len = Math.hypot(pushX, pushY);
  if (len <= 1e-6) {
    return { x: 0, y: 0 };
  }

  if (len > maxPush) {
    const scale = maxPush / len;
    return { x: pushX * scale, y: pushY * scale };
  }

  return { x: pushX, y: pushY };
}

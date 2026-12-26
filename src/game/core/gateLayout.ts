import { getTileAt, type GraveyardMapData, type WallVariant, type ZoneId } from '../../data';

export type GateOrientation = 'horizontal' | 'vertical';
export type GateTextureKey = 'gate_locked_h2' | 'gate_locked_h3' | 'gate_locked_v3';

export const GATE_PILLAR_TEXTURE_KEY = 'gate_pillars' as const;

export const GATE_PILLAR_FRAMES = {
  stone_wall: 0,
  garden_wall: 1,
  crypt_wall: 2,
  ossuary_wall: 3,
  catacomb_wall: 4,
  stone_wall_vertical_upper: 5,
  stone_wall_vertical_lower: 6,
} as const;

export type GatePillarFrame = (typeof GATE_PILLAR_FRAMES)[keyof typeof GATE_PILLAR_FRAMES];

export interface GateSpan {
  readonly id: string;
  readonly zoneId: ZoneId;
  readonly orientation: GateOrientation;
  readonly x: number;
  readonly y: number;
  readonly widthTiles: number;
  readonly heightTiles: number;
  readonly spanTiles: number;
  readonly textureKey: GateTextureKey;
}

/**
 * One stone gateway pillar drawn from the dedicated `gate_pillars` spritesheet.
 * `(x, y)` is the top-left of its square in fractional tile units; the frame starts 1/4 above it.
 */
export interface GatewayPillar {
  readonly x: number;
  readonly y: number;
  readonly wallVariant: WallVariant;
  readonly frame: GatePillarFrame;
}

/** How far a horizontal pillar (shaft at x = 47..80) moves out of the opening, so it overlaps the wall end by 4 px. */
const PILLAR_TUCK_TILES = 51 / 128;
/** Where the iron door starts inside the opening (art px), so its bars reach the shaft. */
export const GATE_DOOR_INSET_PX = 26;

/** The always-open Zone 1 North Archway (no `GATE` tiles, so it has no `GateSpan`). */
export const ZONE_1_ARCHWAY = { x: 46, y: 39, widthTiles: 4 } as const;

/**
 * Maps a gate-adjoining structural wall variant to its horizontal pillar frame (`0..4`) in
 * `gate_pillars.png`, falling back safely to `stone_wall` (`0`) for non-gate variants.
 */
export function resolveHorizontalPillarFrame(wallVariant: WallVariant): GatePillarFrame {
  switch (wallVariant) {
    case 'stone_wall':
      return GATE_PILLAR_FRAMES.stone_wall;
    case 'garden_wall':
      return GATE_PILLAR_FRAMES.garden_wall;
    case 'crypt_wall':
      return GATE_PILLAR_FRAMES.crypt_wall;
    case 'ossuary_wall':
      return GATE_PILLAR_FRAMES.ossuary_wall;
    case 'catacomb_wall':
      return GATE_PILLAR_FRAMES.catacomb_wall;
    default:
      return GATE_PILLAR_FRAMES.stone_wall;
  }
}

function wallVariantAt(map: GraveyardMapData, x: number, y: number): WallVariant {
  return getTileAt(map, x, y)?.wallVariant ?? 'stone_wall';
}

function getHorizontalPillars(
  map: GraveyardMapData,
  x: number,
  y: number,
  widthTiles: number,
): readonly [GatewayPillar, GatewayPillar] {
  const leftVariant = wallVariantAt(map, x - 1, y);
  const rightVariant = wallVariantAt(map, x + widthTiles, y);
  const leftFrame = resolveHorizontalPillarFrame(leftVariant);
  const rightFrame = resolveHorizontalPillarFrame(rightVariant);

  return [
    {
      x: x - PILLAR_TUCK_TILES,
      y,
      wallVariant: leftVariant,
      frame: leftFrame,
    },
    {
      x: x + widthTiles - 1 + PILLAR_TUCK_TILES,
      y,
      wallVariant: rightVariant,
      frame: rightFrame,
    },
  ];
}

/**
 * Returns the two permanent pillars framing a gate, locked or open, at both ends of its opening.
 * Each pillar matches the wall variant it touches. On vertical gates the upper pillar shows its
 * 3/4 front face (`frame 5`) and the lower pillar shows only its beveled cap (`frame 6`), running
 * straight down into the continuing vertical wall coping below.
 */
export function getGatePillars(
  map: GraveyardMapData,
  span: GateSpan,
): readonly [GatewayPillar, GatewayPillar] {
  if (span.orientation === 'horizontal') {
    return getHorizontalPillars(map, span.x, span.y, span.widthTiles);
  }

  const bottomY = span.y + span.heightTiles - 1;
  return [
    {
      x: span.x,
      y: span.y,
      wallVariant: wallVariantAt(map, span.x, span.y - 1),
      frame: GATE_PILLAR_FRAMES.stone_wall_vertical_upper,
    },
    {
      x: span.x,
      y: bottomY,
      wallVariant: wallVariantAt(map, span.x, bottomY + 1),
      frame: GATE_PILLAR_FRAMES.stone_wall_vertical_lower,
    },
  ];
}

/** The two permanent stone pillars framing the always-open Zone 1 North Archway. */
export function getArchwayPillars(map: GraveyardMapData): readonly [GatewayPillar, GatewayPillar] {
  return getHorizontalPillars(map, ZONE_1_ARCHWAY.x, ZONE_1_ARCHWAY.y, ZONE_1_ARCHWAY.widthTiles);
}

const ORTHO_DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function resolveGateTextureKey(
  orientation: GateOrientation,
  spanTiles: number,
): GateTextureKey {
  if (orientation === 'vertical') {
    return 'gate_locked_v3';
  }
  return spanTiles >= 3 ? 'gate_locked_h3' : 'gate_locked_h2';
}

/**
 * Extracts all contiguous multi-tile `GATE` spans from a graveyard map in deterministic
 * row-major order. Connected orthogonal `GATE` tiles sharing the same `zoneId` are grouped
 * into a single `GateSpan` with orientation and locked-gate texture key resolved.
 */
export function extractGateSpans(map: GraveyardMapData): readonly GateSpan[] {
  const spans: GateSpan[] = [];
  const visited = new Set<number>();
  const width = map.width;
  const height = map.height;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const startKey = y * width + x;
      if (visited.has(startKey)) {
        continue;
      }

      const startTile = getTileAt(map, x, y);
      if (!startTile || startTile.type !== 'GATE' || startTile.zoneId === undefined) {
        continue;
      }

      const zoneId = startTile.zoneId;
      const queue: Array<readonly [number, number]> = [[x, y]];
      visited.add(startKey);

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;

      for (let head = 0; head < queue.length; head++) {
        const [cx, cy] = queue[head]!;
        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        for (const [dx, dy] of ORTHO_DIRS) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
            continue;
          }
          const nKey = ny * width + nx;
          if (visited.has(nKey)) {
            continue;
          }
          const neighbor = getTileAt(map, nx, ny);
          if (neighbor && neighbor.type === 'GATE' && neighbor.zoneId === zoneId) {
            visited.add(nKey);
            queue.push([nx, ny]);
          }
        }
      }

      const widthTiles = maxX - minX + 1;
      const heightTiles = maxY - minY + 1;
      const orientation: GateOrientation =
        widthTiles >= heightTiles ? 'horizontal' : 'vertical';
      const spanTiles = Math.max(widthTiles, heightTiles);
      const textureKey = resolveGateTextureKey(orientation, spanTiles);

      spans.push({
        id: `gate_z${zoneId}_${minX}_${minY}`,
        zoneId,
        orientation,
        x: minX,
        y: minY,
        widthTiles,
        heightTiles,
        spanTiles,
        textureKey,
      });
    }
  }

  return spans;
}

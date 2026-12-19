import { getTileAt, type GraveyardMapData, type ZoneId } from '../../data';

export type GateOrientation = 'horizontal' | 'vertical';
export type GateTextureKey = 'gate_locked_h2' | 'gate_locked_h3' | 'gate_locked_v3';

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

import {
  TILE_SIZE,
  type EnvPropPlacement,
  type GraveyardMapData,
  type SmallStructureKind,
  type ZoneId,
} from '../../data';
import { resolveWallFrame, resolveWallTextureKey } from './wallAutoTile';

export const LOCKABLE_ZONE_IDS = [2, 3, 4, 5] as const;
export type LockableZoneId = (typeof LOCKABLE_ZONE_IDS)[number];

/**
 * Outward world-unit bias added when sampling the permanent `VOID` signed distance field.
 * Ensures `rawVoidSd = 0` along the outer rim of perimeter walls evaluates to `+18 >= 14`,
 * guaranteeing 100% opaque Cold Slate mist over every `VOID` turf pixel, soft curling wisps
 * over the outer ~42px of the 64px perimeter wall, 0% bleed onto unlocked playable floor,
 * and seamless overlap with locked Zones 2–5.
 */
export const VOID_MIST_EDGE_BIAS_WORLD = 18;

export const ZONE_MIST_CONFIG = {
  pixelSize: 2,
  driftSpeed: 1.5,
  ditherStrength: 0.45,
  dissolveRate: 0.62,
  noiseSize: 128,
  palette: {
    deep: [40, 50, 66] as readonly [number, number, number],
    mid: [62, 76, 96] as readonly [number, number, number],
    bright: [92, 108, 132] as readonly [number, number, number],
    crest: [126, 144, 168] as readonly [number, number, number],
    mote: [216, 232, 248] as readonly [number, number, number],
  },
} as const;

export const BAYER_4X4: readonly number[] = [
  0, 8, 2, 10,
  12, 4, 14, 6,
  3, 11, 1, 9,
  15, 7, 13, 5,
];

const SDF_SUBDIV = 2;
const SDF_PADDING_TILES = 2;
const SDF_OUTSIDE_SENTINEL = -999;
const VOID_SDF_OUTSIDE_MAP_SENTINEL = 999;
const MIST_VISIBLE_EPSILON = 0.004;
const EDT_INF = 1e20;

export interface MistNoiseFields {
  readonly size: number;
  readonly deep: Float32Array;
  readonly mid: Float32Array;
  readonly upper: Float32Array;
}

export interface ProtrudingMonument {
  readonly x: number;
  readonly y: number;
  readonly smallStructure: SmallStructureKind;
}

export interface ProtrudingWallCrest {
  readonly x: number;
  readonly y: number;
  readonly textureKey: string;
  readonly frame: number;
}

export interface ZoneMistRegion {
  readonly zoneId: LockableZoneId;
  readonly minTileX: number;
  readonly minTileY: number;
  readonly maxTileX: number;
  readonly maxTileY: number;
  readonly sdfOriginTileX: number;
  readonly sdfOriginTileY: number;
  readonly sdfWidth: number;
  readonly sdfHeight: number;
  readonly sdfSubdiv: number;
  readonly signedDistWorld: Float32Array;
  readonly monuments: readonly ProtrudingMonument[];
  readonly wallCrests: readonly ProtrudingWallCrest[];
}

export interface VoidMistRegion {
  readonly sdfOriginTileX: number;
  readonly sdfOriginTileY: number;
  readonly sdfWidth: number;
  readonly sdfHeight: number;
  readonly sdfSubdiv: number;
  readonly signedDistWorld: Float32Array;
  readonly protrudingProps: readonly EnvPropPlacement[];
}

export type ZoneMistLevels = Record<LockableZoneId, number>;

function hash2D(ix: number, iy: number, seed: number): number {
  let h =
    (Math.imul(ix, 374761393) ^
      Math.imul(iy, 668265263) ^
      Math.imul(seed, 1442695041)) >>>
    0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}

function quinticFade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Tileable periodic 2D value noise over `[0, 1) x [0, 1)` at integer frequency `freq`.
 */
function periodicNoise(u: number, v: number, freq: number, seed: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const sx = quinticFade(x - ix);
  const sy = quinticFade(y - iy);

  const x0 = ((ix % freq) + freq) % freq;
  const y0 = ((iy % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq;
  const y1 = (y0 + 1) % freq;

  const n00 = hash2D(x0, y0, seed);
  const n10 = hash2D(x1, y0, seed);
  const n01 = hash2D(x0, y1, seed);
  const n11 = hash2D(x1, y1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

function buildWarpedNoiseLayer(size: number, seed: number): Float32Array {
  const data = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const rowOffset = y * size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const wu = (u + (periodicNoise(u, v, 2, seed + 11) - 0.5) * 0.34 + 1) % 1;
      const wv = (v + (periodicNoise(u, v, 2, seed + 29) - 0.5) * 0.34 + 1) % 1;
      const raw =
        periodicNoise(wu, wv, 2, seed) * 0.56 +
        periodicNoise(wu, wv, 4, seed + 53) * 0.3 +
        periodicNoise(wu, wv, 8, seed + 97) * 0.14;
      data[rowOffset + x] = raw < 0 ? 0 : raw > 1 ? 1 : raw;
    }
  }
  return data;
}

/**
 * Builds the three deterministic, seamlessly tileable 128x128 domain-warped noise layers
 * (`deep`, `mid`, `upper`) used for the Cold Slate locked-zone and `VOID` mist renderer.
 */
export function buildMistNoiseFields(): MistNoiseFields {
  const size = ZONE_MIST_CONFIG.noiseSize;
  return {
    size,
    deep: buildWarpedNoiseLayer(size, 13),
    mid: buildWarpedNoiseLayer(size, 41),
    upper: buildWarpedNoiseLayer(size, 89),
  };
}

function isLockableZoneId(zoneId: ZoneId | undefined): zoneId is LockableZoneId {
  return zoneId === 2 || zoneId === 3 || zoneId === 4 || zoneId === 5;
}

/**
 * Exact 1D squared Euclidean Distance Transform (Felzenszwalb & Huttenlocher).
 * Computes `d[q] = min_p ((q - p)^2 + f[p])` in O(n).
 */
function edt1d(
  f: Float64Array,
  n: number,
  d: Float64Array,
  v: Int32Array,
  z: Float64Array,
): void {
  let k = 0;
  v[0] = 0;
  z[0] = -EDT_INF;
  z[1] = EDT_INF;

  for (let q = 1; q < n; q++) {
    let s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
    while (k > 0 && s <= z[k]!) {
      k--;
      s = (f[q]! + q * q - (f[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!);
    }
    if (s <= z[k]!) {
      v[0] = q;
      z[0] = -EDT_INF;
      z[1] = EDT_INF;
      continue;
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = EDT_INF;
  }

  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1]! < q) {
      k++;
    }
    const diff = q - v[k]!;
    d[q] = diff * diff + f[v[k]!]!;
  }
}

/**
 * Exact O(W * H) signed Euclidean distance field on the half-tile grid (`sdfSubdiv = 2`).
 *
 * Because every boundary edge of a union of integer unit squares has endpoints and midpoints
 * landing directly on `sdfSubdiv = 2` grid nodes, seeding every boundary-edge node with `d^2 = 0`
 * and running Felzenszwalb & Huttenlocher's exact 2D EDT produces the exact Euclidean distance
 * to the union of axis-aligned boundary segments in O(sdfWidth * sdfHeight) time.
 */
function computeExactSignedDistGrid(
  isInsideTile: (tx: number, ty: number) => boolean,
  edgeMinTileX: number,
  edgeMinTileY: number,
  edgeMaxTileX: number,
  edgeMaxTileY: number,
  sdfOriginTileX: number,
  sdfOriginTileY: number,
  sdfWidth: number,
  sdfHeight: number,
  sdfSubdiv: number,
): Float32Array {
  const total = sdfWidth * sdfHeight;
  const distSq = new Float64Array(total);
  distSq.fill(EDT_INF);

  const seedPoint = (gx: number, gy: number): void => {
    if (gx >= 0 && gx < sdfWidth && gy >= 0 && gy < sdfHeight) {
      distSq[gy * sdfWidth + gx] = 0;
    }
  };

  // Seed all horizontal boundary edges (y constant, tx..tx+1).
  for (let y = edgeMinTileY; y <= edgeMaxTileY + 1; y++) {
    const gy = (y - sdfOriginTileY) * sdfSubdiv;
    for (let tx = edgeMinTileX; tx <= edgeMaxTileX; tx++) {
      if (isInsideTile(tx, y - 1) !== isInsideTile(tx, y)) {
        const gx0 = (tx - sdfOriginTileX) * sdfSubdiv;
        for (let s = 0; s <= sdfSubdiv; s++) {
          seedPoint(gx0 + s, gy);
        }
      }
    }
  }

  // Seed all vertical boundary edges (x constant, ty..ty+1).
  for (let x = edgeMinTileX; x <= edgeMaxTileX + 1; x++) {
    const gx = (x - sdfOriginTileX) * sdfSubdiv;
    for (let ty = edgeMinTileY; ty <= edgeMaxTileY; ty++) {
      if (isInsideTile(x - 1, ty) !== isInsideTile(x, ty)) {
        const gy0 = (ty - sdfOriginTileY) * sdfSubdiv;
        for (let s = 0; s <= sdfSubdiv; s++) {
          seedPoint(gx, gy0 + s);
        }
      }
    }
  }

  const maxDim = Math.max(sdfWidth, sdfHeight);
  const f = new Float64Array(maxDim);
  const d = new Float64Array(maxDim);
  const v = new Int32Array(maxDim);
  const z = new Float64Array(maxDim + 1);

  // Pass 1: transform along columns.
  for (let x = 0; x < sdfWidth; x++) {
    let hasSeed = false;
    for (let y = 0; y < sdfHeight; y++) {
      const val = distSq[y * sdfWidth + x]!;
      f[y] = val;
      if (val < EDT_INF) hasSeed = true;
    }
    if (!hasSeed) continue;
    edt1d(f, sdfHeight, d, v, z);
    for (let y = 0; y < sdfHeight; y++) {
      distSq[y * sdfWidth + x] = d[y]!;
    }
  }

  // Pass 2: transform along rows.
  for (let y = 0; y < sdfHeight; y++) {
    const rowOffset = y * sdfWidth;
    let hasSeed = false;
    for (let x = 0; x < sdfWidth; x++) {
      const val = distSq[rowOffset + x]!;
      f[x] = val;
      if (val < EDT_INF) hasSeed = true;
    }
    if (!hasSeed) continue;
    edt1d(f, sdfWidth, d, v, z);
    for (let x = 0; x < sdfWidth; x++) {
      distSq[rowOffset + x] = d[x]!;
    }
  }

  const signedDistWorld = new Float32Array(total);
  const stepWorld = TILE_SIZE / sdfSubdiv;
  const invSubdiv = 1 / sdfSubdiv;

  for (let gy = 0; gy < sdfHeight; gy++) {
    const py = sdfOriginTileY + gy * invSubdiv;
    const tileY = Math.floor(py);
    const rowOffset = gy * sdfWidth;

    for (let gx = 0; gx < sdfWidth; gx++) {
      const d2 = distSq[rowOffset + gx]!;
      if (d2 === 0) {
        signedDistWorld[rowOffset + gx] = 0;
      } else {
        const px = sdfOriginTileX + gx * invSubdiv;
        const distWorld = d2 >= EDT_INF ? 9999 : Math.sqrt(d2) * stepWorld;
        const inside = isInsideTile(Math.floor(px), tileY);
        signedDistWorld[rowOffset + gx] = inside ? distWorld : -distWorld;
      }
    }
  }

  return signedDistWorld;
}

function sampleSdfBilinear(
  sdfOriginTileX: number,
  sdfOriginTileY: number,
  sdfWidth: number,
  sdfHeight: number,
  sdfSubdiv: number,
  signedDistWorld: Float32Array,
  worldX: number,
  worldY: number,
  outsideSentinel: number,
): number {
  const stepWorld = TILE_SIZE / sdfSubdiv;
  const gx = (worldX - sdfOriginTileX * TILE_SIZE) / stepWorld;
  const gy = (worldY - sdfOriginTileY * TILE_SIZE) / stepWorld;

  const maxX = sdfWidth - 1;
  const maxY = sdfHeight - 1;
  if (gx < 0 || gy < 0 || gx > maxX || gy > maxY) {
    return outsideSentinel;
  }

  const x0 = Math.max(0, Math.min(Math.floor(gx), maxX - 1));
  const y0 = Math.max(0, Math.min(Math.floor(gy), maxY - 1));
  const x1 = Math.min(x0 + 1, maxX);
  const y1 = Math.min(y0 + 1, maxY);
  const fx = gx - x0;
  const fy = gy - y0;

  const row0 = y0 * sdfWidth;
  const row1 = y1 * sdfWidth;
  const v00 = signedDistWorld[row0 + x0]!;
  const v10 = signedDistWorld[row0 + x1]!;
  const v01 = signedDistWorld[row1 + x0]!;
  const v11 = signedDistWorld[row1 + x1]!;

  const top = v00 + (v10 - v00) * fx;
  const bottom = v01 + (v11 - v01) * fx;
  return top + (bottom - top) * fy;
}

/**
 * Extracts exact mist regions, half-tile signed distance fields (in world units), and
 * protruding monuments/wall crests for every lockable Zone (`2, 3, 4, 5`) present in `map`.
 */
export function extractZoneMistRegions(
  map: GraveyardMapData,
): ReadonlyMap<LockableZoneId, ZoneMistRegion> {
  interface ZoneAccumulator {
    minTileX: number;
    minTileY: number;
    maxTileX: number;
    maxTileY: number;
    interiorCoords: Array<{ x: number; y: number }>;
    monuments: ProtrudingMonument[];
    wallCrests: ProtrudingWallCrest[];
  }

  const accByZone = new Map<LockableZoneId, ZoneAccumulator>();
  for (const zoneId of LOCKABLE_ZONE_IDS) {
    accByZone.set(zoneId, {
      minTileX: Number.POSITIVE_INFINITY,
      minTileY: Number.POSITIVE_INFINITY,
      maxTileX: Number.NEGATIVE_INFINITY,
      maxTileY: Number.NEGATIVE_INFINITY,
      interiorCoords: [],
      monuments: [],
      wallCrests: [],
    });
  }

  for (const tile of map.tiles) {
    if (!isLockableZoneId(tile.zoneId) || tile.type === 'GATE') {
      continue;
    }

    const acc = accByZone.get(tile.zoneId)!;
    if (tile.x < acc.minTileX) acc.minTileX = tile.x;
    if (tile.y < acc.minTileY) acc.minTileY = tile.y;
    if (tile.x > acc.maxTileX) acc.maxTileX = tile.x;
    if (tile.y > acc.maxTileY) acc.maxTileY = tile.y;
    acc.interiorCoords.push({ x: tile.x, y: tile.y });

    if (tile.type === 'WALL') {
      if (tile.smallStructure !== undefined) {
        acc.monuments.push({
          x: tile.x,
          y: tile.y,
          smallStructure: tile.smallStructure,
        });
      } else {
        acc.wallCrests.push({
          x: tile.x,
          y: tile.y,
          textureKey: resolveWallTextureKey(tile.wallVariant ?? 'stone_wall', tile.x, tile.y),
          frame: resolveWallFrame(map, tile.wallVariant ?? 'stone_wall', tile.x, tile.y),
        });
      }
    }
  }

  const regions = new Map<LockableZoneId, ZoneMistRegion>();
  for (const zoneId of LOCKABLE_ZONE_IDS) {
    const acc = accByZone.get(zoneId)!;
    if (acc.interiorCoords.length === 0) {
      continue;
    }

    const spanX = acc.maxTileX - acc.minTileX + 1;
    const spanY = acc.maxTileY - acc.minTileY + 1;
    const interiorMask = new Uint8Array(spanX * spanY);
    for (const coord of acc.interiorCoords) {
      interiorMask[(coord.y - acc.minTileY) * spanX + (coord.x - acc.minTileX)] = 1;
    }

    const isInsideTile = (tx: number, ty: number): boolean => {
      if (tx < acc.minTileX || tx > acc.maxTileX || ty < acc.minTileY || ty > acc.maxTileY) {
        return false;
      }
      return interiorMask[(ty - acc.minTileY) * spanX + (tx - acc.minTileX)] === 1;
    };

    const sdfOriginTileX = acc.minTileX - SDF_PADDING_TILES;
    const sdfOriginTileY = acc.minTileY - SDF_PADDING_TILES;
    const sdfWidth = (spanX + SDF_PADDING_TILES * 2) * SDF_SUBDIV + 1;
    const sdfHeight = (spanY + SDF_PADDING_TILES * 2) * SDF_SUBDIV + 1;

    const signedDistWorld = computeExactSignedDistGrid(
      isInsideTile,
      acc.minTileX,
      acc.minTileY,
      acc.maxTileX,
      acc.maxTileY,
      sdfOriginTileX,
      sdfOriginTileY,
      sdfWidth,
      sdfHeight,
      SDF_SUBDIV,
    );

    regions.set(zoneId, {
      zoneId,
      minTileX: acc.minTileX,
      minTileY: acc.minTileY,
      maxTileX: acc.maxTileX,
      maxTileY: acc.maxTileY,
      sdfOriginTileX,
      sdfOriginTileY,
      sdfWidth,
      sdfHeight,
      sdfSubdiv: SDF_SUBDIV,
      signedDistWorld,
      monuments: acc.monuments,
      wallCrests: acc.wallCrests,
    });
  }

  return regions;
}

/**
 * Extracts the permanent non-unlockable outer `VOID` mist region covering the full map
 * `[0..map.width, 0..map.height]`, plus all outer `envProps` (trees and boulders) that
 * protrude above the lower fog sea.
 *
 * Out-of-bounds coordinates outside the map grid are treated as INSIDE `VOID` so the map's
 * outer edges never create artificial boundary cliffs and mist extends seamlessly to infinity.
 */
export function extractVoidMistRegion(map: GraveyardMapData): VoidMistRegion {
  const { width, height, tiles } = map;
  const voidMask = new Uint8Array(width * height);
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i]!;
    if (tile.type === 'VOID') {
      voidMask[tile.y * width + tile.x] = 1;
    }
  }

  // Treat out-of-bounds as INSIDE VOID so outer edges extend seamlessly to infinity.
  const isInsideVoid = (tx: number, ty: number): boolean => {
    if (tx < 0 || tx >= width || ty < 0 || ty >= height) {
      return true;
    }
    return voidMask[ty * width + tx] === 1;
  };

  const sdfOriginTileX = 0;
  const sdfOriginTileY = 0;
  const sdfWidth = width * SDF_SUBDIV + 1;
  const sdfHeight = height * SDF_SUBDIV + 1;

  const signedDistWorld = computeExactSignedDistGrid(
    isInsideVoid,
    0,
    0,
    width - 1,
    height - 1,
    sdfOriginTileX,
    sdfOriginTileY,
    sdfWidth,
    sdfHeight,
    SDF_SUBDIV,
  );

  return {
    sdfOriginTileX,
    sdfOriginTileY,
    sdfWidth,
    sdfHeight,
    sdfSubdiv: SDF_SUBDIV,
    signedDistWorld,
    protrudingProps: map.envProps,
  };
}

/**
 * O(1) bilinear lookup of the signed Euclidean distance (in world units) to a Zone's interior
 * boundary. Positive inside the Zone, `0` on the perimeter seam, negative outside, and `-999`
 * outside the Zone's padded SDF bounding box.
 */
export function sampleZoneSignedDist(
  region: ZoneMistRegion,
  worldX: number,
  worldY: number,
): number {
  return sampleSdfBilinear(
    region.sdfOriginTileX,
    region.sdfOriginTileY,
    region.sdfWidth,
    region.sdfHeight,
    region.sdfSubdiv,
    region.signedDistWorld,
    worldX,
    worldY,
    SDF_OUTSIDE_SENTINEL,
  );
}

/**
 * O(1) bilinear lookup of the biased signed Euclidean distance (in world units) for the
 * permanent outer `VOID` mist region. Returns `+999` outside the map bounds (deep inside
 * permanent mist). Inside bounds, adds `VOID_MIST_EDGE_BIAS_WORLD` (`+18`).
 */
export function sampleVoidSignedDist(
  region: VoidMistRegion,
  worldX: number,
  worldY: number,
): number {
  const stepWorld = TILE_SIZE / region.sdfSubdiv;
  const gx = (worldX - region.sdfOriginTileX * TILE_SIZE) / stepWorld;
  const gy = (worldY - region.sdfOriginTileY * TILE_SIZE) / stepWorld;

  if (gx < 0 || gy < 0 || gx > region.sdfWidth - 1 || gy > region.sdfHeight - 1) {
    return VOID_SDF_OUTSIDE_MAP_SENTINEL;
  }

  return (
    sampleSdfBilinear(
      region.sdfOriginTileX,
      region.sdfOriginTileY,
      region.sdfWidth,
      region.sdfHeight,
      region.sdfSubdiv,
      region.signedDistWorld,
      worldX,
      worldY,
      VOID_SDF_OUTSIDE_MAP_SENTINEL,
    ) + VOID_MIST_EDGE_BIAS_WORLD
  );
}

export interface MistTexturePixels {
  readonly width: number;
  readonly height: number;
  /** Opaque RGBA bytes. */
  readonly pixels: Uint8ClampedArray;
}

function packOpaquePixels(
  width: number,
  height: number,
  channel: (index: 0 | 1 | 2, x: number, y: number) => number,
): MistTexturePixels {
  const pixels = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      pixels[i] = channel(0, x, y);
      pixels[i + 1] = channel(1, x, y);
      pixels[i + 2] = channel(2, x, y);
      pixels[i + 3] = 255;
    }
  }
  return { width, height, pixels };
}

/** Packs the three noise layers into one texture: `R` deep, `G` mid, `B` upper. */
export function packMistNoise(noise: MistNoiseFields): MistTexturePixels {
  const layers = [noise.deep, noise.mid, noise.upper] as const;
  return packOpaquePixels(noise.size, noise.size, (c, x, y) => layers[c][y * noise.size + x]! * 255);
}

/**
 * Packs all signed distance fields onto the map-wide half-tile grid as `distance + 128` bytes
 * (clamped to `-128..127` world units; the mist only depends on `-96..14`):
 * `zones234` holds Zones 2, 3, 4 and `voidZone5` holds the unbiased `VOID` field and Zone 5.
 */
export function packMistDistanceFields(
  voidRegion: VoidMistRegion,
  zoneRegions: ReadonlyMap<LockableZoneId, ZoneMistRegion>,
): { readonly zones234: MistTexturePixels; readonly voidZone5: MistTexturePixels } {
  const { sdfWidth, sdfHeight } = voidRegion;
  const zoneDistance = (zoneId: LockableZoneId, x: number, y: number): number => {
    const region = zoneRegions.get(zoneId);
    if (!region) {
      return SDF_OUTSIDE_SENTINEL;
    }
    const gx = x - region.sdfOriginTileX * SDF_SUBDIV;
    const gy = y - region.sdfOriginTileY * SDF_SUBDIV;
    if (gx < 0 || gy < 0 || gx >= region.sdfWidth || gy >= region.sdfHeight) {
      return SDF_OUTSIDE_SENTINEL;
    }
    return region.signedDistWorld[gy * region.sdfWidth + gx]!;
  };

  return {
    zones234: packOpaquePixels(
      sdfWidth,
      sdfHeight,
      (c, x, y) => zoneDistance(LOCKABLE_ZONE_IDS[c], x, y) + 128,
    ),
    voidZone5: packOpaquePixels(sdfWidth, sdfHeight, (c, x, y) => {
      if (c === 0) return voidRegion.signedDistWorld[y * sdfWidth + x]! + 128;
      return c === 1 ? zoneDistance(5, x, y) + 128 : 0;
    }),
  };
}

/**
 * Returns whether `zoneId` is currently unlocked. Zone 1 is always unlocked; Zones 2-5 unlock
 * progressively up to `baseUnlockedZone` or individually via `devUnlockedZones`.
 */
export function isZoneUnlocked(
  zoneId: ZoneId,
  baseUnlockedZone: ZoneId,
  devUnlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  if (zoneId === 1) {
    return true;
  }
  return zoneId <= baseUnlockedZone || devUnlockedZones?.has(zoneId) === true;
}

/**
 * Initializes per-Zone mist opacity levels (`0` if unlocked, `1` if locked).
 */
export function createZoneMistLevels(unlockedZones: ReadonlySet<ZoneId>): ZoneMistLevels {
  return {
    2: unlockedZones.has(2) ? 0 : 1,
    3: unlockedZones.has(3) ? 0 : 1,
    4: unlockedZones.has(4) ? 0 : 1,
    5: unlockedZones.has(5) ? 0 : 1,
  };
}

/**
 * Advances each Zone's mist dissolve/relock level smoothly toward `0` (unlocked) or `1` (locked)
 * at `ZONE_MIST_CONFIG.dissolveRate`, clamped to `[0, 1]`.
 */
export function stepZoneMistLevels(
  levels: ZoneMistLevels,
  unlockedZones: ReadonlySet<ZoneId>,
  dtSec: number,
): { readonly levels: ZoneMistLevels; readonly anyVisible: boolean } {
  const step = Math.max(0, dtSec) * ZONE_MIST_CONFIG.dissolveRate;
  const nextLevels: Record<LockableZoneId, number> = {
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };
  let anyVisible = false;

  for (const zoneId of LOCKABLE_ZONE_IDS) {
    const current = levels[zoneId];
    const target = unlockedZones.has(zoneId) ? 0 : 1;
    let next: number;
    if (target < current) {
      next = Math.max(target, current - step);
    } else if (target > current) {
      next = Math.min(target, current + step);
    } else {
      next = current;
    }
    next = next < 0 ? 0 : next > 1 ? 1 : next;
    nextLevels[zoneId] = next;
    if (next > MIST_VISIBLE_EPSILON) {
      anyVisible = true;
    }
  }

  return {
    levels: nextLevels,
    anyVisible,
  };
}

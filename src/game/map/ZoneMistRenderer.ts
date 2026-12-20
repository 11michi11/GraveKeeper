import Phaser from 'phaser';
import {
  HI_RES_TILE_PX,
  TILE_SIZE,
  type EnvPropKind,
  type GraveyardMapData,
  type SmallStructureKind,
  type ZoneId,
} from '../../data';
import {
  BAYER_4X4,
  buildMistNoiseFields,
  createZoneMistLevels,
  extractVoidMistRegion,
  extractZoneMistRegions,
  LOCKABLE_ZONE_IDS,
  sampleVoidSignedDist,
  sampleZoneSignedDist,
  stepZoneMistLevels,
  ZONE_MIST_CONFIG,
  type LockableZoneId,
  type MistNoiseFields,
  type ProtrudingMonument,
  type ProtrudingWallCrest,
  type VoidMistRegion,
  type ZoneMistLevels,
  type ZoneMistRegion,
} from '../core/zoneMist';

const LOWER_TEX_KEY = 'mist_lower_view';
const UPPER_TEX_KEY = 'mist_upper_view';
const PROTRUDE_STRUCT_PREFIX = 'mist_protrude_struct_';
const PROTRUDE_PROP_PREFIX = 'mist_protrude_prop_';
const PROTRUDE_CHUNK_PREFIX = 'mist_protrude_zone_';

const DEPTH_LOWER_MIST = 20000;
const DEPTH_PROTRUDING_TOPS = 20010;
const DEPTH_UPPER_VEIL = 20020;
const DEPTH_SPECTRAL_MOTES = 20025;

const TILE_TEX_SCALE = TILE_SIZE / HI_RES_TILE_PX; // 0.5
const PROTRUDE_CHUNK_TILES = 16; // 16 * 128 = 2048px max WebGL-safe canvas chunk
const COARSE_BLOCK_CELLS = 8;
const ZONE_BOUNDS_PAD_WORLD = 84;
const MIST_VISIBLE_EPSILON = 0.004;
// 24 Hz mist refresh + small world-locked overscan margin eliminates 60 Hz CPU redraw spikes during smooth panning.
const TARGET_STEP_SEC = 1 / 24;
const BUFFER_PAN_MARGIN_CELLS = 12;
const DISSOLVE_SOFTNESS = 0.35;
const UPPER_VEIL_MAX_ALPHA = 0.66;
const VOID_MOTE_COUNT = 48;

const PROP_TEXTURE_BY_KIND: Readonly<Record<EnvPropKind, string>> = {
  oak_tree: 'prop_oak_tree',
  cypress_tree: 'prop_cypress_tree',
  boulder: 'prop_boulder',
};

// Opposing domain-warped drift velocities (noise units/sec before driftSpeed multiplier)
const DEEP_SCALE = 0.2;
const DEEP_VX = 5.5; // NE (+X, -Y)
const DEEP_VY = -2.2;

const MID_SCALE = 0.28;
const MID_VX = -9.0; // SW (-X, +Y)
const MID_VY = 3.4;

const UPPER_SCALE = 0.24;
const UPPER_VX = -6.0; // NW (-X, -Y)
const UPPER_VY = -7.5;

const IS_LITTLE_ENDIAN =
  new Uint8Array(new Uint32Array([0x01020304]).buffer)[0] === 0x04;

function packRgba(r: number, g: number, b: number, a: number): number {
  if (IS_LITTLE_ENDIAN) {
    return ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
}

function lerpRgb(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): readonly [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function buildLowerLut(): Uint32Array {
  const { deep, mid, bright } = ZONE_MIST_CONFIG.palette;
  const bands: ReadonlyArray<readonly [number, number, number]> = [
    deep,
    lerpRgb(deep, mid, 0.65),
    lerpRgb(mid, bright, 0.35),
    bright,
  ];
  const lut = new Uint32Array(4 * 8);
  for (let band = 0; band < 4; band++) {
    const rgb = bands[band]!;
    for (let step = 1; step <= 6; step++) {
      const alpha = step === 6 ? 255 : Math.round((step / 6) * 255);
      lut[(band << 3) | step] = packRgba(rgb[0], rgb[1], rgb[2], alpha);
    }
  }
  return lut;
}

function buildUpperLut(): Uint32Array {
  const { bright, crest } = ZONE_MIST_CONFIG.palette;
  const bands: ReadonlyArray<readonly [number, number, number]> = [
    bright,
    lerpRgb(bright, crest, 0.5),
    crest,
  ];
  const lut = new Uint32Array(3 * 8);
  for (let band = 0; band < 3; band++) {
    const rgb = bands[band]!;
    for (let step = 1; step <= 5; step++) {
      const alpha = Math.round((step / 5) * UPPER_VEIL_MAX_ALPHA * 255);
      lut[(band << 3) | step] = packRgba(rgb[0], rgb[1], rgb[2], alpha);
    }
  }
  return lut;
}

const LOWER_LUT = buildLowerLut();
const UPPER_LUT = buildUpperLut();
const MOTE_COLOR_HEX =
  (ZONE_MIST_CONFIG.palette.mote[0] << 16) |
  (ZONE_MIST_CONFIG.palette.mote[1] << 8) |
  ZONE_MIST_CONFIG.palette.mote[2];

function sampleNoiseBilinear(field: Float32Array, u: number, v: number): number {
  const x0 = Math.floor(u);
  const y0 = Math.floor(v);
  const fx = u - x0;
  const fy = v - y0;
  const ix0 = x0 & 127;
  const iy0 = y0 & 127;
  const ix1 = (ix0 + 1) & 127;
  const iy1 = (iy0 + 1) & 127;
  const r0 = iy0 << 7;
  const r1 = iy1 << 7;
  const v00 = field[r0 | ix0]!;
  const v10 = field[r0 | ix1]!;
  const v01 = field[r1 | ix0]!;
  const v11 = field[r1 | ix1]!;
  const top = v00 + (v10 - v00) * fx;
  const bot = v01 + (v11 - v01) * fx;
  return top + (bot - top) * fy;
}

function deterministicFloat(seed: number): number {
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967295;
}

function positiveModulo(value: number, span: number): number {
  const r = value % span;
  return r < 0 ? r + span : r;
}

function evaluateShoreAlpha(sd: number, waveShift: number): number {
  if (sd >= 14) {
    return 1;
  }
  const waveEdge = (sd + waveShift + 54) * (1 / 40);
  const clampedWave = waveEdge <= 0 ? 0 : waveEdge >= 1 ? 1 : waveEdge;
  if (sd <= 4) {
    return clampedWave;
  }
  const coreFloor = (sd - 4) * 0.1;
  return clampedWave > coreFloor ? clampedWave : coreFloor;
}

interface SpectralMote {
  readonly baseX: number;
  readonly baseY: number;
  readonly vx: number;
  readonly vy: number;
  readonly phase: number;
  readonly twinkleSpeed: number;
  readonly isCross: boolean;
}

interface VoidViewportMote {
  readonly fracX: number;
  readonly fracY: number;
  readonly vx: number;
  readonly vy: number;
  readonly phase: number;
  readonly twinkleSpeed: number;
  readonly isCross: boolean;
}

interface ZoneRuntime {
  readonly zoneId: LockableZoneId;
  readonly region: ZoneMistRegion;
  readonly minWorldX: number;
  readonly minWorldY: number;
  readonly maxWorldX: number;
  readonly maxWorldY: number;
  readonly padMinWorldX: number;
  readonly padMinWorldY: number;
  readonly padMaxWorldX: number;
  readonly padMaxWorldY: number;
  readonly protrudingImages: readonly Phaser.GameObjects.Image[];
  readonly motes: readonly SpectralMote[];
}

interface ActiveZoneSlice {
  readonly runtime: ZoneRuntime;
  readonly mistLevel: number;
}

interface ProtrudingBucket {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  readonly wallCrests: ProtrudingWallCrest[];
  readonly monuments: ProtrudingMonument[];
}

/**
 * Renders the approved Cold Slate animated graveyard mist (2px Bayer 4x4 dithered,
 * 1.5x opposing domain-warped decks, upper vapor veil, twinkling motes) across both:
 * - Locked Zones 2–5 (dissolving organically in ~1.6s upon unlock)
 * - Permanent outer `VOID` perimeter (never dissolves, merges seamlessly with locked Zones,
 *   and displays soft base-faded protruding outer tree crowns and boulders above the fog sea).
 *
 * Updates at 24 Hz with world-locked overscan margins so camera panning stays silky and
 * zero-jitter without triggering synchronous 60 Hz full-frame CPU redraw spikes.
 */
export class ZoneMistRenderer {
  private readonly scene: Phaser.Scene;
  private readonly noise: MistNoiseFields;
  private readonly voidRegion: VoidMistRegion;
  private readonly zones: readonly ZoneRuntime[];
  private readonly voidProtrudingImages: readonly Phaser.GameObjects.Image[];
  private readonly voidMotes: readonly VoidViewportMote[];
  private readonly ownedTextureKeys: string[] = [];

  private readonly lowerImage: Phaser.GameObjects.Image;
  private readonly upperImage: Phaser.GameObjects.Image;
  private readonly moteGraphics: Phaser.GameObjects.Graphics;

  private lowerTex: Phaser.Textures.CanvasTexture | null = null;
  private upperTex: Phaser.Textures.CanvasTexture | null = null;
  private lowerCtx: CanvasRenderingContext2D | null = null;
  private upperCtx: CanvasRenderingContext2D | null = null;
  private lowerImgData: ImageData | null = null;
  private upperImgData: ImageData | null = null;
  private lowerU32: Uint32Array | null = null;
  private upperU32: Uint32Array | null = null;

  private bufW = 0;
  private bufH = 0;
  private lastOriginX = Number.NaN;
  private lastOriginY = Number.NaN;
  private lastPixelWorldSize = 0;

  private mistLevels: ZoneMistLevels;
  private elapsedSec = 0;
  private renderAccumSec = 0;
  private needsRedraw = true;
  private destroyed = false;

  private readonly activeViewSlices: ActiveZoneSlice[] = [];
  private readonly activeBlockSlices: ActiveZoneSlice[] = [];

  constructor(
    scene: Phaser.Scene,
    map: GraveyardMapData,
    unlockedZones: ReadonlySet<ZoneId>,
  ) {
    this.scene = scene;
    this.noise = buildMistNoiseFields();
    this.mistLevels = createZoneMistLevels(unlockedZones);

    this.voidRegion = extractVoidMistRegion(map);
    const regions = extractZoneMistRegions(map);

    const structTextures = this.buildProtrudingStructureTextures(regions);
    this.zones = this.buildZoneRuntimes(regions, structTextures);

    const propTexKeys = this.buildProtrudingPropTextures(this.voidRegion);
    this.voidProtrudingImages = this.createVoidProtrudingPropImages(this.voidRegion, propTexKeys);
    this.voidMotes = this.createVoidMotes();

    this.ensureViewBuffers(4, 4);

    this.lowerImage = scene.add.image(0, 0, LOWER_TEX_KEY);
    this.lowerImage.setOrigin(0, 0);
    this.lowerImage.setDepth(DEPTH_LOWER_MIST);
    this.lowerImage.setVisible(false);

    this.upperImage = scene.add.image(0, 0, UPPER_TEX_KEY);
    this.upperImage.setOrigin(0, 0);
    this.upperImage.setDepth(DEPTH_UPPER_VEIL);
    this.upperImage.setVisible(false);

    this.moteGraphics = scene.add.graphics();
    this.moteGraphics.setDepth(DEPTH_SPECTRAL_MOTES);

    this.syncProtrudingVisibility();
  }

  reset(unlockedZones: ReadonlySet<ZoneId>): void {
    if (this.destroyed) {
      return;
    }
    this.mistLevels = createZoneMistLevels(unlockedZones);
    this.elapsedSec = 0;
    this.renderAccumSec = 0;
    this.lastOriginX = Number.NaN;
    this.lastOriginY = Number.NaN;
    this.needsRedraw = true;
    this.syncProtrudingVisibility();
  }

  update(
    dtSec: number,
    camera: Phaser.Cameras.Scene2D.Camera,
    unlockedZones: ReadonlySet<ZoneId>,
  ): void {
    if (this.destroyed) {
      return;
    }

    const safeDt = dtSec > 0 ? dtSec : 0;
    this.elapsedSec += safeDt;

    const prevLevels = this.mistLevels;
    const stepped = stepZoneMistLevels(prevLevels, unlockedZones, safeDt);
    this.mistLevels = stepped.levels;

    let isTransitioning = false;
    for (const zoneId of LOCKABLE_ZONE_IDS) {
      if (Math.abs(this.mistLevels[zoneId] - prevLevels[zoneId]) > 1e-6) {
        isTransitioning = true;
        break;
      }
    }

    this.syncProtrudingVisibility();

    const view = camera.worldView;
    const zoom = camera.zoom > 0 ? camera.zoom : 1;
    const viewW = view.width > 0 ? view.width : camera.width / zoom;
    const viewH = view.height > 0 ? view.height : camera.height / zoom;
    const viewX = view.width > 0 ? view.x : camera.scrollX;
    const viewY = view.width > 0 ? view.y : camera.scrollY;

    if (viewW <= 0 || viewH <= 0) {
      return;
    }

    // Never hide mist solely because Zones 2-5 are unlocked: permanent VOID mist may still be visible.
    const voidVisibleInView = this.isVoidMistInViewport(viewX, viewY, viewW, viewH);
    if (!stepped.anyVisible && !voidVisibleInView) {
      this.lowerImage.setVisible(false);
      this.upperImage.setVisible(false);
      this.moteGraphics.clear();
      this.renderAccumSec = 0;
      this.needsRedraw = true;
      return;
    }

    const ps = Math.max(
      ZONE_MIST_CONFIG.pixelSize,
      Math.ceil(Math.max(viewW / 900, viewH / 520)),
    );
    const padWorld = BUFFER_PAN_MARGIN_CELLS * ps;
    const desiredOriginX = Math.floor((viewX - padWorld) / ps) * ps;
    const desiredOriginY = Math.floor((viewY - padWorld) / ps) * ps;
    const desiredBufW = Math.ceil((viewW + padWorld * 2) / ps) + 2;
    const desiredBufH = Math.ceil((viewH + padWorld * 2) / ps) + 2;

    const viewOutsideBuffer =
      !Number.isFinite(this.lastOriginX) ||
      !Number.isFinite(this.lastOriginY) ||
      ps !== this.lastPixelWorldSize ||
      viewX < this.lastOriginX ||
      viewY < this.lastOriginY ||
      viewX + viewW > this.lastOriginX + this.bufW * ps ||
      viewY + viewH > this.lastOriginY + this.bufH * ps;

    const sizeMismatch =
      Math.abs(desiredBufW - this.bufW) > 16 || Math.abs(desiredBufH - this.bufH) > 16;

    this.drawSpectralMotes(viewX, viewY, viewW, viewH, ps, voidVisibleInView);

    this.renderAccumSec += safeDt;
    const shouldRedraw =
      this.needsRedraw ||
      viewOutsideBuffer ||
      sizeMismatch ||
      isTransitioning ||
      this.renderAccumSec >= TARGET_STEP_SEC;

    if (!shouldRedraw) {
      // Keep the baked world-aligned mist sheet locked to its original world origin between ticks.
      this.lowerImage.setPosition(this.lastOriginX, this.lastOriginY);
      this.lowerImage.setScale(this.lastPixelWorldSize);
      this.upperImage.setPosition(this.lastOriginX, this.lastOriginY);
      this.upperImage.setScale(this.lastPixelWorldSize);
      return;
    }

    if (desiredBufW !== this.bufW || desiredBufH !== this.bufH) {
      this.ensureViewBuffers(desiredBufW, desiredBufH);
    }

    this.needsRedraw = false;
    this.lastOriginX = desiredOriginX;
    this.lastOriginY = desiredOriginY;
    this.lastPixelWorldSize = ps;
    this.renderAccumSec =
      this.renderAccumSec >= TARGET_STEP_SEC
        ? this.renderAccumSec % TARGET_STEP_SEC
        : 0;

    this.lowerImage.setPosition(desiredOriginX, desiredOriginY);
    this.lowerImage.setScale(ps);
    this.upperImage.setPosition(desiredOriginX, desiredOriginY);
    this.upperImage.setScale(ps);

    this.renderViewMistBuffers(
      desiredOriginX,
      desiredOriginY,
      this.bufW,
      this.bufH,
      ps,
      voidVisibleInView,
    );
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    this.lowerImage.destroy();
    this.upperImage.destroy();
    this.moteGraphics.destroy();

    for (const zone of this.zones) {
      for (const img of zone.protrudingImages) {
        img.destroy();
      }
    }
    for (const img of this.voidProtrudingImages) {
      img.destroy();
    }

    for (const key of this.ownedTextureKeys) {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
    }
    this.ownedTextureKeys.length = 0;

    if (this.scene.textures.exists(LOWER_TEX_KEY)) {
      this.scene.textures.remove(LOWER_TEX_KEY);
    }
    if (this.scene.textures.exists(UPPER_TEX_KEY)) {
      this.scene.textures.remove(UPPER_TEX_KEY);
    }

    this.lowerTex = null;
    this.upperTex = null;
    this.lowerCtx = null;
    this.upperCtx = null;
    this.lowerImgData = null;
    this.upperImgData = null;
    this.lowerU32 = null;
    this.upperU32 = null;
  }

  private isVoidMistInViewport(
    viewX: number,
    viewY: number,
    viewW: number,
    viewH: number,
  ): boolean {
    const pad = 96;
    const minX = viewX - pad;
    const minY = viewY - pad;
    const spanX = viewW + pad * 2;
    const spanY = viewH + pad * 2;
    const steps = 4; // 5x5 coarse sample grid

    for (let gy = 0; gy <= steps; gy++) {
      const sy = minY + (spanY * gy) / steps;
      for (let gx = 0; gx <= steps; gx++) {
        const sx = minX + (spanX * gx) / steps;
        if (sampleVoidSignedDist(this.voidRegion, sx, sy) > -96) {
          return true;
        }
      }
    }
    return false;
  }

  private ensureViewBuffers(width: number, height: number): void {
    if (
      this.bufW === width &&
      this.bufH === height &&
      this.lowerTex !== null &&
      this.upperTex !== null
    ) {
      return;
    }

    this.bufW = width;
    this.bufH = height;

    if (this.scene.textures.exists(LOWER_TEX_KEY)) {
      this.scene.textures.remove(LOWER_TEX_KEY);
    }
    if (this.scene.textures.exists(UPPER_TEX_KEY)) {
      this.scene.textures.remove(UPPER_TEX_KEY);
    }

    const lowerTex = this.scene.textures.createCanvas(LOWER_TEX_KEY, width, height);
    const upperTex = this.scene.textures.createCanvas(UPPER_TEX_KEY, width, height);
    if (!lowerTex || !upperTex) {
      return;
    }

    lowerTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    upperTex.setFilter(Phaser.Textures.FilterMode.NEAREST);

    this.lowerTex = lowerTex;
    this.upperTex = upperTex;
    this.lowerCtx = lowerTex.getContext();
    this.upperCtx = upperTex.getContext();
    this.lowerImgData = this.lowerCtx.createImageData(width, height);
    this.upperImgData = this.upperCtx.createImageData(width, height);
    this.lowerU32 = new Uint32Array(this.lowerImgData.data.buffer);
    this.upperU32 = new Uint32Array(this.upperImgData.data.buffer);

    if (this.lowerImage) {
      this.lowerImage.setTexture(LOWER_TEX_KEY);
    }
    if (this.upperImage) {
      this.upperImage.setTexture(UPPER_TEX_KEY);
    }
  }

  private syncProtrudingVisibility(): void {
    for (const zone of this.zones) {
      const level = this.mistLevels[zone.zoneId];
      const visible = level > MIST_VISIBLE_EPSILON;
      const alpha = Math.min(1, level * 1.1) * 0.88;
      for (const img of zone.protrudingImages) {
        img.setVisible(visible);
        if (visible) {
          img.setAlpha(alpha);
        }
      }
    }

    // Permanent VOID protruding trees & boulders stay visible at full alpha.
    for (let i = 0; i < this.voidProtrudingImages.length; i++) {
      const img = this.voidProtrudingImages[i]!;
      if (!img.visible) {
        img.setVisible(true);
      }
    }
  }

  private renderViewMistBuffers(
    originX: number,
    originY: number,
    bufW: number,
    bufH: number,
    ps: number,
    voidVisibleInView: boolean,
  ): void {
    if (
      !this.lowerTex ||
      !this.upperTex ||
      !this.lowerCtx ||
      !this.upperCtx ||
      !this.lowerImgData ||
      !this.upperImgData ||
      !this.lowerU32 ||
      !this.upperU32
    ) {
      return;
    }

    const viewMaxX = originX + bufW * ps;
    const viewMaxY = originY + bufH * ps;

    this.activeViewSlices.length = 0;
    for (let i = 0; i < this.zones.length; i++) {
      const runtime = this.zones[i]!;
      const mistLevel = this.mistLevels[runtime.zoneId];
      if (mistLevel <= MIST_VISIBLE_EPSILON) {
        continue;
      }
      if (
        runtime.padMaxWorldX < originX ||
        runtime.padMinWorldX > viewMaxX ||
        runtime.padMaxWorldY < originY ||
        runtime.padMinWorldY > viewMaxY
      ) {
        continue;
      }
      this.activeViewSlices.push({ runtime, mistLevel });
    }

    if (this.activeViewSlices.length === 0 && !voidVisibleInView) {
      this.lowerImage.setVisible(false);
      this.upperImage.setVisible(false);
      return;
    }

    this.lowerImage.setVisible(true);
    this.upperImage.setVisible(true);

    const lowerU32 = this.lowerU32;
    const upperU32 = this.upperU32;
    lowerU32.fill(0);
    upperU32.fill(0);

    const driftTime = this.elapsedSec * ZONE_MIST_CONFIG.driftSpeed;
    const ditherStrength = ZONE_MIST_CONFIG.ditherStrength;
    const deepField = this.noise.deep;
    const midField = this.noise.mid;
    const upperField = this.noise.upper;

    const deepOffX = driftTime * DEEP_VX;
    const deepOffY = driftTime * DEEP_VY;
    const midOffX = driftTime * MID_VX;
    const midOffY = driftTime * MID_VY;
    const upperOffX = driftTime * UPPER_VX;
    const upperOffY = driftTime * UPPER_VY;

    const gridOriginX = Math.round(originX / ps);
    const gridOriginY = Math.round(originY / ps);
    const blockSlices = this.activeBlockSlices;
    const voidRegion = this.voidRegion;
    const blockHalfDiagWorld = COARSE_BLOCK_CELLS * ps * 0.72;
    const voidRejectThreshold = -96 - blockHalfDiagWorld;

    for (let by = 0; by < bufH; by += COARSE_BLOCK_CELLS) {
      const byEnd = by + COARSE_BLOCK_CELLS < bufH ? by + COARSE_BLOCK_CELLS : bufH;
      const blockMinY = originY + by * ps;
      const blockMaxY = originY + byEnd * ps;
      const blockCenterY = (blockMinY + blockMaxY) * 0.5;

      for (let bx = 0; bx < bufW; bx += COARSE_BLOCK_CELLS) {
        const bxEnd = bx + COARSE_BLOCK_CELLS < bufW ? bx + COARSE_BLOCK_CELLS : bufW;
        const blockMinX = originX + bx * ps;
        const blockMaxX = originX + bxEnd * ps;
        const blockCenterX = (blockMinX + blockMaxX) * 0.5;

        blockSlices.length = 0;
        for (let i = 0; i < this.activeViewSlices.length; i++) {
          const slice = this.activeViewSlices[i]!;
          const rt = slice.runtime;
          if (
            rt.padMaxWorldX >= blockMinX &&
            rt.padMinWorldX <= blockMaxX &&
            rt.padMaxWorldY >= blockMinY &&
            rt.padMinWorldY <= blockMaxY
          ) {
            blockSlices.push(slice);
          }
        }

        const blockMayHaveVoid =
          voidVisibleInView &&
          sampleVoidSignedDist(voidRegion, blockCenterX, blockCenterY) > voidRejectThreshold;

        if (blockSlices.length === 0 && !blockMayHaveVoid) {
          continue;
        }

        const sliceCount = blockSlices.length;

        for (let cy = by; cy < byEnd; cy++) {
          const wy = originY + (cy + 0.5) * ps;
          const gyRow = ((gridOriginY + cy) & 3) << 2;
          const rowIdx = cy * bufW;

          const deepV = wy * DEEP_SCALE - deepOffY;
          const midV = wy * MID_SCALE - midOffY;
          const upperV = wy * UPPER_SCALE - upperOffY;

          for (let cx = bx; cx < bxEnd; cx++) {
            const wx = originX + (cx + 0.5) * ps;

            const voidSd = blockMayHaveVoid ? sampleVoidSignedDist(voidRegion, wx, wy) : -999;
            let maxSd = voidSd;
            for (let s = 0; s < sliceCount; s++) {
              const sd = sampleZoneSignedDist(blockSlices[s]!.runtime.region, wx, wy);
              if (sd > maxSd) {
                maxSd = sd;
              }
            }
            if (maxSd <= -96) {
              continue;
            }

            const n1 = sampleNoiseBilinear(deepField, wx * DEEP_SCALE - deepOffX, deepV);
            const n2 = sampleNoiseBilinear(midField, wx * MID_SCALE - midOffX, midV);
            const waveShift = (n2 - 0.5) * 52 + (n1 - 0.5) * 28;
            const wisp = n1 * 0.45 + n2 * 0.55;

            // Combine permanent VOID mist (level 1.0) and all active locked Zones seamlessly.
            let combinedAlpha = 0;
            if (voidSd > -96) {
              combinedAlpha = evaluateShoreAlpha(voidSd, waveShift);
            }

            if (combinedAlpha < 0.999) {
              for (let s = 0; s < sliceCount; s++) {
                const slice = blockSlices[s]!;
                const sd = sampleZoneSignedDist(slice.runtime.region, wx, wy);
                if (sd <= -96) {
                  continue;
                }

                const shoreAlpha = evaluateShoreAlpha(sd, waveShift);
                if (shoreAlpha <= 0) {
                  continue;
                }

                let zoneAlpha: number;
                const level = slice.mistLevel;
                if (level >= 0.999) {
                  zoneAlpha = shoreAlpha;
                } else {
                  const threshold = 1 - level * (1 + DISSOLVE_SOFTNESS);
                  const rawDissolve = (wisp - threshold) * (1 / DISSOLVE_SOFTNESS);
                  const dissolveMask =
                    rawDissolve <= 0 ? 0 : rawDissolve >= 1 ? 1 : rawDissolve;
                  zoneAlpha = shoreAlpha * dissolveMask;
                }

                combinedAlpha = 1 - (1 - combinedAlpha) * (1 - zoneAlpha);
                if (combinedAlpha >= 0.999) {
                  combinedAlpha = 1;
                  break;
                }
              }
            }

            if (combinedAlpha <= 0.01) {
              continue;
            }

            const gx = (gridOriginX + cx) & 3;
            const bayer = (BAYER_4X4[gyRow | gx]! * (1 / 16) - 0.5) * ditherStrength;

            // Pass 1: Lower Cold-Slate fog sea (4 cloud bands, 6 feathered boundary alpha steps)
            let aStep: number;
            if (combinedAlpha >= 0.999) {
              aStep = 6;
            } else {
              aStep = Math.round(combinedAlpha * 6 + bayer);
              if (aStep < 0) aStep = 0;
              else if (aStep > 6) aStep = 6;
            }

            const pixelIdx = rowIdx + cx;
            if (aStep > 0) {
              let cloud = (n1 * 0.48 + n2 * 0.52 - 0.22) * (1 / 0.56);
              if (cloud < 0) cloud = 0;
              else if (cloud > 1) cloud = 1;
              let band = Math.round(cloud * 3 + bayer);
              if (band < 0) band = 0;
              else if (band > 3) band = 3;
              lowerU32[pixelIdx] = LOWER_LUT[(band << 3) | aStep]!;
            }

            // Pass 3: Upper translucent opposing vapor veil (NW + SW, bright -> crest, max alpha 0.66)
            if (combinedAlpha > 0.08) {
              const n3 = sampleNoiseBilinear(
                upperField,
                wx * UPPER_SCALE - upperOffX,
                upperV,
              );
              let veilDensity = (n3 * 0.62 + n2 * 0.38 - 0.36) * (1 / 0.42);
              if (veilDensity > 0) {
                if (veilDensity > 1) veilDensity = 1;
                const veilLevel = veilDensity * combinedAlpha;
                let vStep = Math.round(veilLevel * 5 + bayer);
                if (vStep > 0) {
                  if (vStep > 5) vStep = 5;
                  let vBand = Math.round(veilDensity * 2 + bayer);
                  if (vBand < 0) vBand = 0;
                  else if (vBand > 2) vBand = 2;
                  upperU32[pixelIdx] = UPPER_LUT[(vBand << 3) | vStep]!;
                }
              }
            }
          }
        }
      }
    }

    this.lowerCtx.putImageData(this.lowerImgData, 0, 0);
    this.lowerTex.refresh();
    this.upperCtx.putImageData(this.upperImgData, 0, 0);
    this.upperTex.refresh();
  }

  private drawSpectralMotes(
    viewX: number,
    viewY: number,
    viewW: number,
    viewH: number,
    ps: number,
    voidVisibleInView: boolean,
  ): void {
    const g = this.moteGraphics;
    g.clear();

    const margin = 32;
    const minVX = viewX - margin;
    const maxVX = viewX + viewW + margin;
    const minVY = viewY - margin;
    const maxVY = viewY + viewH + margin;
    const t = this.elapsedSec;

    // Locked Zone motes (fade smoothly with zone mistLevel).
    for (let i = 0; i < this.zones.length; i++) {
      const zone = this.zones[i]!;
      const level = this.mistLevels[zone.zoneId];
      if (level <= MIST_VISIBLE_EPSILON) {
        continue;
      }
      if (
        zone.maxWorldX < minVX ||
        zone.minWorldX > maxVX ||
        zone.maxWorldY < minVY ||
        zone.minWorldY > maxVY
      ) {
        continue;
      }

      const spanW = zone.maxWorldX - zone.minWorldX;
      const spanH = zone.maxWorldY - zone.minWorldY;
      if (spanW <= 0 || spanH <= 0) {
        continue;
      }

      const motes = zone.motes;
      for (let m = 0; m < motes.length; m++) {
        const mote = motes[m]!;
        const x =
          zone.minWorldX + positiveModulo(mote.baseX - zone.minWorldX + mote.vx * t, spanW);
        const y =
          zone.minWorldY + positiveModulo(mote.baseY - zone.minWorldY + mote.vy * t, spanH);

        if (x < minVX || x > maxVX || y < minVY || y > maxVY) {
          continue;
        }
        if (sampleZoneSignedDist(zone.region, x, y) < -16) {
          continue;
        }

        const twinkle =
          0.24 + 0.76 * (0.5 + 0.5 * Math.sin(t * mote.twinkleSpeed + mote.phase));
        const alpha = twinkle * level * 0.72;
        if (alpha <= 0.05) {
          continue;
        }

        this.fillMotePixel(g, x, y, ps, mote.isCross, alpha);
      }
    }

    // Permanent camera-wrapped VOID motes.
    if (voidVisibleInView) {
      const wrapW = Math.max(1, viewW + margin * 2);
      const wrapH = Math.max(1, viewH + margin * 2);
      const voidRegion = this.voidRegion;

      for (let i = 0; i < this.voidMotes.length; i++) {
        const mote = this.voidMotes[i]!;
        const x =
          minVX + positiveModulo(mote.fracX * wrapW - minVX + mote.vx * t, wrapW);
        const y =
          minVY + positiveModulo(mote.fracY * wrapH - minVY + mote.vy * t, wrapH);

        if (sampleVoidSignedDist(voidRegion, x, y) < -16) {
          continue;
        }

        const twinkle =
          0.24 + 0.76 * (0.5 + 0.5 * Math.sin(t * mote.twinkleSpeed + mote.phase));
        const alpha = twinkle * 0.68;
        if (alpha <= 0.05) {
          continue;
        }

        this.fillMotePixel(g, x, y, ps, mote.isCross, alpha);
      }
    }
  }

  private fillMotePixel(
    g: Phaser.GameObjects.Graphics,
    worldX: number,
    worldY: number,
    ps: number,
    isCross: boolean,
    alpha: number,
  ): void {
    const sx = Math.floor(worldX / ps) * ps;
    const sy = Math.floor(worldY / ps) * ps;
    g.fillStyle(MOTE_COLOR_HEX, alpha);
    if (isCross) {
      g.fillRect(sx - ps, sy, ps * 3, ps);
      g.fillRect(sx, sy - ps, ps, ps * 3);
    } else {
      g.fillRect(sx, sy, ps, ps);
    }
  }

  private buildProtrudingPropTextures(
    voidRegion: VoidMistRegion,
  ): ReadonlyMap<EnvPropKind, string> {
    const usedKinds = new Set<EnvPropKind>();
    for (let i = 0; i < voidRegion.protrudingProps.length; i++) {
      usedKinds.add(voidRegion.protrudingProps[i]!.kind);
    }

    const keys = new Map<EnvPropKind, string>();
    for (const kind of usedKinds) {
      const srcKey = PROP_TEXTURE_BY_KIND[kind];
      if (!this.scene.textures.exists(srcKey)) {
        continue;
      }
      const srcImg = this.scene.textures.get(srcKey).getSourceImage() as
        | HTMLImageElement
        | HTMLCanvasElement
        | null;
      if (!srcImg || srcImg.width <= 0 || srcImg.height <= 0) {
        continue;
      }

      const w = srcImg.width;
      const h = srcImg.height;
      const targetKey = `${PROTRUDE_PROP_PREFIX}${kind}`;
      if (this.scene.textures.exists(targetKey)) {
        this.scene.textures.remove(targetKey);
      }

      const canvasTex = this.scene.textures.createCanvas(targetKey, w, h);
      if (!canvasTex) {
        continue;
      }

      const ctx = canvasTex.getContext();
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(srcImg, 0, 0, w, h);

      // Subtle cold-slate tint wash so outer crowns sit naturally inside the mist.
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(62, 76, 96, 0.24)';
      ctx.fillRect(0, 0, w, h);

      // Single destination-in vertical fade: keep upper ~58% crisp, melt bottom ~42% into fog sea.
      ctx.globalCompositeOperation = 'destination-in';
      const fadeGrad = ctx.createLinearGradient(0, 0, 0, h);
      fadeGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      fadeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
      fadeGrad.addColorStop(0.76, 'rgba(255, 255, 255, 0)');
      fadeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';

      canvasTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
      canvasTex.refresh();
      this.ownedTextureKeys.push(targetKey);
      keys.set(kind, targetKey);
    }

    return keys;
  }

  private createVoidProtrudingPropImages(
    voidRegion: VoidMistRegion,
    propTexKeys: ReadonlyMap<EnvPropKind, string>,
  ): readonly Phaser.GameObjects.Image[] {
    const images: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < voidRegion.protrudingProps.length; i++) {
      const prop = voidRegion.protrudingProps[i]!;
      const texKey = propTexKeys.get(prop.kind);
      if (!texKey) {
        continue;
      }

      // Exact placement parity with GraveyardRenderer.buildEnvironmentalProps()
      const px = prop.x * TILE_SIZE + TILE_SIZE / 2;
      const bottomY = (prop.y + 1) * TILE_SIZE - 2;
      const img = this.scene.add.image(px, bottomY, texKey);
      img.setOrigin(0.5, 1);
      img.setScale(prop.scale);
      img.setDepth(DEPTH_PROTRUDING_TOPS);
      img.setAlpha(1);
      images.push(img);
    }
    return images;
  }

  private createVoidMotes(): readonly VoidViewportMote[] {
    const motes: VoidViewportMote[] = [];
    for (let i = 0; i < VOID_MOTE_COUNT; i++) {
      const seed = 900001 + i * 7919;
      motes.push({
        fracX: deterministicFloat(seed + 1),
        fracY: deterministicFloat(seed + 2),
        vx: (deterministicFloat(seed + 3) - 0.5) * 16,
        vy: -(4 + deterministicFloat(seed + 4) * 10),
        phase: deterministicFloat(seed + 5) * Math.PI * 2,
        twinkleSpeed: 1.2 + deterministicFloat(seed + 6) * 1.6,
        isCross: deterministicFloat(seed + 7) > 0.78,
      });
    }
    return motes;
  }

  private buildProtrudingStructureTextures(
    regions: ReadonlyMap<LockableZoneId, ZoneMistRegion>,
  ): ReadonlyMap<SmallStructureKind, HTMLCanvasElement> {
    const usedKinds = new Set<SmallStructureKind>();
    for (const region of regions.values()) {
      for (const monument of region.monuments) {
        usedKinds.add(monument.smallStructure);
      }
    }

    const result = new Map<SmallStructureKind, HTMLCanvasElement>();
    for (const kind of usedKinds) {
      const srcKey = `struct_${kind}`;
      if (!this.scene.textures.exists(srcKey)) {
        continue;
      }
      const srcImg = this.scene.textures.get(srcKey).getSourceImage() as
        | HTMLImageElement
        | HTMLCanvasElement
        | null;
      if (!srcImg) {
        continue;
      }

      const targetKey = `${PROTRUDE_STRUCT_PREFIX}${kind}`;
      if (this.scene.textures.exists(targetKey)) {
        this.scene.textures.remove(targetKey);
      }

      const canvasTex = this.scene.textures.createCanvas(
        targetKey,
        HI_RES_TILE_PX,
        HI_RES_TILE_PX,
      );
      if (!canvasTex) {
        continue;
      }

      const ctx = canvasTex.getContext();
      ctx.clearRect(0, 0, HI_RES_TILE_PX, HI_RES_TILE_PX);
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(srcImg, 0, 0, HI_RES_TILE_PX, HI_RES_TILE_PX);

      // Single destination-in vertical fade: y = 0..52 opaque (1.0), y = 52..92 fade 1.0 -> 0.0, y = 92..128 clear
      ctx.globalCompositeOperation = 'destination-in';
      const fadeGrad = ctx.createLinearGradient(0, 0, 0, HI_RES_TILE_PX);
      fadeGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      fadeGrad.addColorStop(52 / HI_RES_TILE_PX, 'rgba(255, 255, 255, 1)');
      fadeGrad.addColorStop(92 / HI_RES_TILE_PX, 'rgba(255, 255, 255, 0)');
      fadeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(0, 0, HI_RES_TILE_PX, HI_RES_TILE_PX);
      ctx.globalCompositeOperation = 'source-over';

      canvasTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
      canvasTex.refresh();
      this.ownedTextureKeys.push(targetKey);
      result.set(kind, canvasTex.getCanvas());
    }

    return result;
  }

  private drawWallCrestFrame(
    scratchCtx: CanvasRenderingContext2D,
    textureKey: string,
    frameIndex: number,
  ): boolean {
    if (!this.scene.textures.exists(textureKey)) {
      return false;
    }
    const tex = this.scene.textures.get(textureKey);
    const frame = tex.get(frameIndex);
    const srcImg = tex.getSourceImage() as HTMLImageElement | HTMLCanvasElement | null;
    if (!frame || !srcImg) {
      return false;
    }

    scratchCtx.globalCompositeOperation = 'source-over';
    scratchCtx.clearRect(0, 0, HI_RES_TILE_PX, HI_RES_TILE_PX);
    scratchCtx.drawImage(
      srcImg,
      frame.cutX,
      frame.cutY,
      frame.cutWidth,
      frame.cutHeight,
      0,
      0,
      HI_RES_TILE_PX,
      HI_RES_TILE_PX,
    );

    // Single destination-in coping crest fade: y = 0..34 opacity 0.82, y = 34..54 fade 0.82 -> 0.0
    scratchCtx.globalCompositeOperation = 'destination-in';
    const fadeGrad = scratchCtx.createLinearGradient(0, 0, 0, HI_RES_TILE_PX);
    fadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    fadeGrad.addColorStop(34 / HI_RES_TILE_PX, 'rgba(255, 255, 255, 0.82)');
    fadeGrad.addColorStop(54 / HI_RES_TILE_PX, 'rgba(255, 255, 255, 0)');
    fadeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    scratchCtx.fillStyle = fadeGrad;
    scratchCtx.fillRect(0, 0, HI_RES_TILE_PX, HI_RES_TILE_PX);
    scratchCtx.globalCompositeOperation = 'source-over';
    return true;
  }

  private buildZoneRuntimes(
    regions: ReadonlyMap<LockableZoneId, ZoneMistRegion>,
    structTextures: ReadonlyMap<SmallStructureKind, HTMLCanvasElement>,
  ): readonly ZoneRuntime[] {
    const scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = HI_RES_TILE_PX;
    scratchCanvas.height = HI_RES_TILE_PX;
    const scratchCtx = scratchCanvas.getContext('2d');

    const runtimes: ZoneRuntime[] = [];

    for (const zoneId of LOCKABLE_ZONE_IDS) {
      const region = regions.get(zoneId);
      if (!region) {
        continue;
      }

      const protrudingImages = this.bakeZoneProtrudingChunks(
        region,
        structTextures,
        scratchCanvas,
        scratchCtx,
      );

      const minWorldX = region.minTileX * TILE_SIZE;
      const minWorldY = region.minTileY * TILE_SIZE;
      const maxWorldX = (region.maxTileX + 1) * TILE_SIZE;
      const maxWorldY = (region.maxTileY + 1) * TILE_SIZE;
      const motes = this.createZoneMotes(region, minWorldX, minWorldY, maxWorldX, maxWorldY);

      runtimes.push({
        zoneId,
        region,
        minWorldX,
        minWorldY,
        maxWorldX,
        maxWorldY,
        padMinWorldX: minWorldX - ZONE_BOUNDS_PAD_WORLD,
        padMinWorldY: minWorldY - ZONE_BOUNDS_PAD_WORLD,
        padMaxWorldX: maxWorldX + ZONE_BOUNDS_PAD_WORLD,
        padMaxWorldY: maxWorldY + ZONE_BOUNDS_PAD_WORLD,
        protrudingImages,
        motes,
      });
    }

    return runtimes;
  }

  private bakeZoneProtrudingChunks(
    region: ZoneMistRegion,
    structTextures: ReadonlyMap<SmallStructureKind, HTMLCanvasElement>,
    scratchCanvas: HTMLCanvasElement,
    scratchCtx: CanvasRenderingContext2D | null,
  ): readonly Phaser.GameObjects.Image[] {
    const buckets = new Map<string, ProtrudingBucket>();

    const getBucket = (tileX: number, tileY: number): ProtrudingBucket => {
      const bx = Math.floor((tileX - region.minTileX) / PROTRUDE_CHUNK_TILES);
      const by = Math.floor((tileY - region.minTileY) / PROTRUDE_CHUNK_TILES);
      const key = `${bx}_${by}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        bucket = {
          minX: tileX,
          minY: tileY,
          maxX: tileX,
          maxY: tileY,
          wallCrests: [],
          monuments: [],
        };
        buckets.set(key, bucket);
      } else {
        if (tileX < bucket.minX) bucket.minX = tileX;
        if (tileY < bucket.minY) bucket.minY = tileY;
        if (tileX > bucket.maxX) bucket.maxX = tileX;
        if (tileY > bucket.maxY) bucket.maxY = tileY;
      }
      return bucket;
    };

    for (const crest of region.wallCrests) {
      getBucket(crest.x, crest.y).wallCrests.push(crest);
    }
    for (const monument of region.monuments) {
      getBucket(monument.x, monument.y).monuments.push(monument);
    }

    const images: Phaser.GameObjects.Image[] = [];
    let chunkIndex = 0;

    for (const bucket of buckets.values()) {
      const tilesW = bucket.maxX - bucket.minX + 1;
      const tilesH = bucket.maxY - bucket.minY + 1;
      const canvasW = tilesW * HI_RES_TILE_PX;
      const canvasH = tilesH * HI_RES_TILE_PX;
      const texKey = `${PROTRUDE_CHUNK_PREFIX}${region.zoneId}_${chunkIndex++}`;

      if (this.scene.textures.exists(texKey)) {
        this.scene.textures.remove(texKey);
      }
      const chunkTex = this.scene.textures.createCanvas(texKey, canvasW, canvasH);
      if (!chunkTex) {
        continue;
      }

      const ctx = chunkTex.getContext();
      ctx.clearRect(0, 0, canvasW, canvasH);

      if (scratchCtx) {
        for (const crest of bucket.wallCrests) {
          if (this.drawWallCrestFrame(scratchCtx, crest.textureKey, crest.frame)) {
            ctx.drawImage(
              scratchCanvas,
              (crest.x - bucket.minX) * HI_RES_TILE_PX,
              (crest.y - bucket.minY) * HI_RES_TILE_PX,
            );
          }
        }
      }

      for (const monument of bucket.monuments) {
        const structCanvas = structTextures.get(monument.smallStructure);
        if (!structCanvas) {
          continue;
        }
        ctx.drawImage(
          structCanvas,
          (monument.x - bucket.minX) * HI_RES_TILE_PX,
          (monument.y - bucket.minY) * HI_RES_TILE_PX,
        );
      }

      chunkTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
      chunkTex.refresh();
      this.ownedTextureKeys.push(texKey);

      const img = this.scene.add.image(
        bucket.minX * TILE_SIZE,
        bucket.minY * TILE_SIZE,
        texKey,
      );
      img.setOrigin(0, 0);
      img.setScale(TILE_TEX_SCALE);
      img.setDepth(DEPTH_PROTRUDING_TOPS);
      images.push(img);
    }

    return images;
  }

  private createZoneMotes(
    region: ZoneMistRegion,
    minWorldX: number,
    minWorldY: number,
    maxWorldX: number,
    maxWorldY: number,
  ): readonly SpectralMote[] {
    const tilesArea =
      (region.maxTileX - region.minTileX + 1) * (region.maxTileY - region.minTileY + 1);
    const moteCount = Math.max(28, Math.min(64, Math.round(tilesArea / 14)));
    const spanW = maxWorldX - minWorldX;
    const spanH = maxWorldY - minWorldY;
    const motes: SpectralMote[] = [];

    for (let i = 0; i < moteCount; i++) {
      const baseSeed = region.zoneId * 10007 + i * 7919;
      const rx = deterministicFloat(baseSeed + 1);
      const ry = deterministicFloat(baseSeed + 2);
      const rvx = deterministicFloat(baseSeed + 3);
      const rvy = deterministicFloat(baseSeed + 4);
      const rPhase = deterministicFloat(baseSeed + 5);
      const rSpeed = deterministicFloat(baseSeed + 6);
      const rShape = deterministicFloat(baseSeed + 7);

      motes.push({
        baseX: minWorldX + rx * spanW,
        baseY: minWorldY + ry * spanH,
        vx: (rvx - 0.5) * 18,
        vy: -(5 + rvy * 11),
        phase: rPhase * Math.PI * 2,
        twinkleSpeed: 1.3 + rSpeed * 1.7,
        isCross: rShape > 0.78,
      });
    }

    return motes;
  }
}

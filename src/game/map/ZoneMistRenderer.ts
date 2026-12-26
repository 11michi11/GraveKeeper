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
  buildMistNoiseFields,
  createZoneMistLevels,
  extractVoidMistRegion,
  extractZoneMistRegions,
  LOCKABLE_ZONE_IDS,
  packMistDistanceFields,
  packMistNoise,
  sampleVoidSignedDist,
  sampleZoneSignedDist,
  stepZoneMistLevels,
  ZONE_MIST_CONFIG,
  type LockableZoneId,
  type MistTexturePixels,
  type ProtrudingMonument,
  type ProtrudingWallCrest,
  type VoidMistRegion,
  type ZoneMistLevels,
  type ZoneMistRegion,
} from '../core/zoneMist';
import { createMistFragmentShader, MIST_VERTEX_SHADER, type MistPass } from './mistShader';

const NOISE_TEX_KEY = 'mist_noise';
const ZONES_234_TEX_KEY = 'mist_zones_234';
const VOID_ZONE_5_TEX_KEY = 'mist_void_zone_5';
const PROTRUDE_STRUCT_PREFIX = 'mist_protrude_struct_';
const PROTRUDE_PROP_PREFIX = 'mist_protrude_prop_';
const PROTRUDE_CHUNK_PREFIX = 'mist_protrude_zone_';

const DEPTH_LOWER_MIST = 20000;
const DEPTH_PROTRUDING_TOPS = 20010;
const DEPTH_UPPER_VEIL = 20020;
const DEPTH_SPECTRAL_MOTES = 20025;

const TILE_TEX_SCALE = TILE_SIZE / HI_RES_TILE_PX; // 0.5
/** Frames of 160 px rise this far above their square; every chunk keeps that much free at the top. */
const CREST_OVERHANG_PX = 32;
const CREST_FRAME_HEIGHT_PX = HI_RES_TILE_PX + CREST_OVERHANG_PX;
const PROTRUDE_CHUNK_TILES = 15; // 15 * 128 + 32 px stays under the 2048px WebGL-safe canvas chunk
const ZONE_BOUNDS_PAD_WORLD = 84;
const MIST_VISIBLE_EPSILON = 0.004;
// The mist is redrawn at 24 Hz, independent of the frame rate.
const ANIMATION_STEPS_PER_SEC = 24;
// Extra cells around the view, so the camera can move between two redraws.
const VIEW_MARGIN_CELLS = 12;
// The cell size grows with the view, so one mist texture never needs more cells than this.
const MAX_VIEW_CELLS_X = 900;
const MAX_VIEW_CELLS_Y = 520;
const MIST_TEXTURE_WIDTH = MAX_VIEW_CELLS_X + VIEW_MARGIN_CELLS * 2 + 2;
const MIST_TEXTURE_HEIGHT = MAX_VIEW_CELLS_Y + VIEW_MARGIN_CELLS * 2 + 2;
const VOID_MOTE_COUNT = 48;

const PROP_TEXTURE_BY_KIND: Readonly<Record<EnvPropKind, string>> = {
  oak_tree: 'prop_oak_tree',
  cypress_tree: 'prop_cypress_tree',
  boulder: 'prop_boulder',
};

// Opposing domain-warped drift velocities (noise units/sec before driftSpeed multiplier)
const DEEP_VX = 5.5; // NE (+X, -Y)
const DEEP_VY = -2.2;

const MID_VX = -9.0; // SW (-X, +Y)
const MID_VY = 3.4;

const UPPER_VX = -6.0; // NW (-X, -Y)
const UPPER_VY = -7.5;

const MOTE_COLOR_HEX =
  (ZONE_MIST_CONFIG.palette.mote[0] << 16) |
  (ZONE_MIST_CONFIG.palette.mote[1] << 8) |
  ZONE_MIST_CONFIG.palette.mote[2];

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

interface MistLayer {
  /** Draws one pixel per mist cell into its own small texture. */
  readonly shader: Phaser.GameObjects.Shader;
  /** Shows that texture, smoothly enlarged to world size. */
  readonly image: Phaser.GameObjects.Image;
}

/** What the mist textures currently hold, in mist cells. */
interface DrawnMist {
  readonly step: number;
  readonly cellSize: number;
  readonly originX: number;
  readonly originY: number;
  readonly width: number;
  readonly height: number;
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
 * The mist is computed on the GPU (see `mistShader.ts`): zone shapes and noise are uploaded once, and
 * 24 times a second two small textures are redrawn from the view position, time, and Zone mist
 * levels, then smoothly enlarged. Without WebGL a plain, still mist covers the same area instead.
 */
export class ZoneMistRenderer {
  private readonly scene: Phaser.Scene;
  private readonly voidRegion: VoidMistRegion;
  private readonly zones: readonly ZoneRuntime[];
  private readonly voidProtrudingImages: readonly Phaser.GameObjects.Image[];
  private readonly voidMotes: readonly VoidViewportMote[];
  private readonly ownedTextureKeys: string[] = [];

  private readonly mistLayers: readonly MistLayer[];
  private readonly stillMist: ReadonlyMap<LockableZoneId | 'void', Phaser.GameObjects.Graphics>;
  private readonly moteGraphics: Phaser.GameObjects.Graphics;

  private mistLevels: ZoneMistLevels;
  private elapsedSec = 0;
  private drawnMist: DrawnMist | null = null;
  private destroyed = false;

  constructor(
    scene: Phaser.Scene,
    map: GraveyardMapData,
    unlockedZones: ReadonlySet<ZoneId>,
  ) {
    this.scene = scene;
    this.mistLevels = createZoneMistLevels(unlockedZones);

    this.voidRegion = extractVoidMistRegion(map);
    const regions = extractZoneMistRegions(map);

    const structTextures = this.buildProtrudingStructureTextures(regions);
    this.zones = this.buildZoneRuntimes(regions, structTextures);

    const propTexKeys = this.buildProtrudingPropTextures(this.voidRegion);
    this.voidProtrudingImages = this.createVoidProtrudingPropImages(this.voidRegion, propTexKeys);
    this.voidMotes = this.createVoidMotes();

    const hasWebGl = scene.renderer.type === Phaser.WEBGL;
    this.mistLayers = hasWebGl ? this.createMistLayers(regions) : [];
    this.stillMist = hasWebGl ? new Map() : this.createStillMist(map);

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
    this.drawnMist = null;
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

    const stepped = stepZoneMistLevels(this.mistLevels, unlockedZones, safeDt);
    this.mistLevels = stepped.levels;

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
      for (const { image } of this.mistLayers) {
        image.setVisible(false);
      }
      this.moteGraphics.clear();
      return;
    }

    const ps = Math.max(
      ZONE_MIST_CONFIG.pixelSize,
      Math.ceil(Math.max(viewW / MAX_VIEW_CELLS_X, viewH / MAX_VIEW_CELLS_Y)),
    );
    this.updateMistLayers(viewX, viewY, viewW, viewH, ps);
    this.drawSpectralMotes(viewX, viewY, viewW, viewH, ps, voidVisibleInView);
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    for (const { shader, image } of this.mistLayers) {
      image.destroy();
      shader.destroy();
    }
    for (const layer of this.stillMist.values()) {
      layer.destroy();
    }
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

  private createMistLayers(
    regions: ReadonlyMap<LockableZoneId, ZoneMistRegion>,
  ): readonly MistLayer[] {
    const { zones234, voidZone5 } = packMistDistanceFields(this.voidRegion, regions);
    this.addDataTexture(NOISE_TEX_KEY, packMistNoise(buildMistNoiseFields()));
    this.addDataTexture(ZONES_234_TEX_KEY, zones234);
    this.addDataTexture(VOID_ZONE_5_TEX_KEY, voidZone5);

    const passes: ReadonlyArray<readonly [MistPass, number]> = [
      ['lower', DEPTH_LOWER_MIST],
      ['upper', DEPTH_UPPER_VEIL],
    ];
    return passes.map(([pass, depth]) => {
      const source = new Phaser.Display.BaseShader(
        `mist_${pass}`,
        createMistFragmentShader(pass),
        MIST_VERTEX_SHADER,
        {
          uOriginCell: { type: '2f', value: { x: 0, y: 0 } },
          uCellSize: { type: '1f', value: ZONE_MIST_CONFIG.pixelSize },
          uGridSize: { type: '2f', value: { x: zones234.width, y: zones234.height } },
          uZoneLevels: { type: '4f', value: { x: 0, y: 0, z: 0, w: 0 } },
          uDeepOffset: { type: '2f', value: { x: 0, y: 0 } },
          uMidOffset: { type: '2f', value: { x: 0, y: 0 } },
          uUpperOffset: { type: '2f', value: { x: 0, y: 0 } },
        },
      );
      // Kept off the display list: `drawMist` runs it only when the mist actually changes.
      const shader = new Phaser.GameObjects.Shader(
        this.scene,
        source,
        0,
        0,
        MIST_TEXTURE_WIDTH,
        MIST_TEXTURE_HEIGHT,
      );
      const clamped = { wrapS: 'clamp_to_edge', wrapT: 'clamp_to_edge' };
      shader.setSampler2D('iChannel0', NOISE_TEX_KEY, 0, { repeat: true });
      shader.setSampler2D('iChannel1', ZONES_234_TEX_KEY, 1, { ...clamped });
      shader.setSampler2D('iChannel2', VOID_ZONE_5_TEX_KEY, 2, { ...clamped });
      const textureKey = `mist_view_${pass}`;
      shader.setRenderToTexture(textureKey);
      // Images read textures from the top row down, so the first mist row goes to the first texture row.
      shader.projOrtho(0, MIST_TEXTURE_WIDTH, 0, MIST_TEXTURE_HEIGHT);

      const image = this.scene.add.image(0, 0, textureKey);
      image.setOrigin(0, 0);
      image.setDepth(depth);
      image.setVisible(false);
      return { shader, image };
    });
  }

  private addDataTexture(key: string, data: MistTexturePixels): void {
    if (this.scene.textures.exists(key)) {
      this.scene.textures.remove(key);
    }
    const texture = this.scene.textures.createCanvas(key, data.width, data.height)!;
    const context = texture.getContext();
    const image = context.createImageData(data.width, data.height);
    image.data.set(data.pixels);
    context.putImageData(image, 0, 0);
    texture.refresh();
    this.ownedTextureKeys.push(key);
  }

  private updateMistLayers(
    viewX: number,
    viewY: number,
    viewW: number,
    viewH: number,
    cellSize: number,
  ): void {
    const step = Math.floor(this.elapsedSec * ANIMATION_STEPS_PER_SEC);
    const drawn = this.drawnMist;
    const isCurrent =
      drawn !== null &&
      drawn.step === step &&
      drawn.cellSize === cellSize &&
      viewX >= drawn.originX * cellSize &&
      viewY >= drawn.originY * cellSize &&
      viewX + viewW <= (drawn.originX + drawn.width) * cellSize &&
      viewY + viewH <= (drawn.originY + drawn.height) * cellSize;

    if (!isCurrent) {
      this.drawMist({
        step,
        cellSize,
        originX: Math.floor(viewX / cellSize) - VIEW_MARGIN_CELLS,
        originY: Math.floor(viewY / cellSize) - VIEW_MARGIN_CELLS,
        width: Math.ceil(viewW / cellSize) + VIEW_MARGIN_CELLS * 2 + 2,
        height: Math.ceil(viewH / cellSize) + VIEW_MARGIN_CELLS * 2 + 2,
      });
    }
    for (const { image } of this.mistLayers) {
      image.setVisible(true);
    }
  }

  private drawMist(mist: DrawnMist): void {
    const renderer = this.scene.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
    if (this.mistLayers.length === 0 || renderer.contextLost) {
      return;
    }
    this.drawnMist = mist;

    const drift = (mist.step / ANIMATION_STEPS_PER_SEC) * ZONE_MIST_CONFIG.driftSpeed;
    // Noise repeats every `noiseSize` units: wrapping keeps offsets small, so long runs stay precise.
    const offset = (vx: number, vy: number) => ({
      x: positiveModulo(drift * vx, ZONE_MIST_CONFIG.noiseSize),
      y: positiveModulo(drift * vy, ZONE_MIST_CONFIG.noiseSize),
    });
    const { 2: x, 3: y, 4: z, 5: w } = this.mistLevels;
    const { gl } = renderer;

    renderer.pipelines.clear();
    renderer.setBlendMode(Phaser.BlendModes.NORMAL);
    // The scissor still covers the screen, which can be smaller than the mist texture.
    gl.disable(gl.SCISSOR_TEST);
    for (const { shader, image } of this.mistLayers) {
      shader.setSize(mist.width, mist.height);
      shader.setUniform('uOriginCell.value', { x: mist.originX, y: mist.originY });
      shader.setUniform('uCellSize.value', mist.cellSize);
      shader.setUniform('uZoneLevels.value', { x, y, z, w });
      shader.setUniform('uDeepOffset.value', offset(DEEP_VX, DEEP_VY));
      shader.setUniform('uMidOffset.value', offset(MID_VX, MID_VY));
      shader.setUniform('uUpperOffset.value', offset(UPPER_VX, UPPER_VY));
      shader.load();
      shader.flush();
      image.setPosition(mist.originX * mist.cellSize, mist.originY * mist.cellSize);
      image.setScale(mist.cellSize);
    }
    gl.enable(gl.SCISSOR_TEST);
    renderer.pipelines.rebind();
  }

  /** Plain, still mist for browsers without WebGL: one flat layer per locked Zone and for `VOID`. */
  private createStillMist(
    map: GraveyardMapData,
  ): ReadonlyMap<LockableZoneId | 'void', Phaser.GameObjects.Graphics> {
    const [r, g, b] = ZONE_MIST_CONFIG.palette.mid;
    const layers = new Map<LockableZoneId | 'void', Phaser.GameObjects.Graphics>();
    for (const tile of map.tiles) {
      const key = tile.type === 'VOID' ? 'void' : tile.type === 'GATE' ? undefined : tile.zoneId;
      if (key === undefined || key === 1) {
        continue;
      }
      let layer = layers.get(key);
      if (!layer) {
        layer = this.scene.add.graphics();
        layer.setDepth(DEPTH_LOWER_MIST);
        layer.fillStyle((r << 16) | (g << 8) | b, 1);
        layers.set(key, layer);
      }
      layer.fillRect(tile.x * TILE_SIZE, tile.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    return layers;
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

    for (const [key, layer] of this.stillMist) {
      layer.setAlpha(key === 'void' ? 1 : this.mistLevels[key]);
    }

    // Permanent VOID protruding trees & boulders stay visible at full alpha.
    for (let i = 0; i < this.voidProtrudingImages.length; i++) {
      const img = this.voidProtrudingImages[i]!;
      if (!img.visible) {
        img.setVisible(true);
      }
    }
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
    scratchCtx.clearRect(0, 0, HI_RES_TILE_PX, CREST_FRAME_HEIGHT_PX);
    // Both frame heights stand on the lower edge of their square.
    const top = CREST_FRAME_HEIGHT_PX - frame.cutHeight;
    scratchCtx.drawImage(
      srcImg,
      frame.cutX,
      frame.cutY,
      frame.cutWidth,
      frame.cutHeight,
      0,
      top,
      frame.cutWidth,
      frame.cutHeight,
    );

    // Single destination-in coping crest fade, from the top of the frame: y = 0..34 opacity 0.82, y = 34..54 fade 0.82 -> 0.0
    scratchCtx.globalCompositeOperation = 'destination-in';
    const fadeGrad = scratchCtx.createLinearGradient(0, top, 0, top + HI_RES_TILE_PX);
    fadeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
    fadeGrad.addColorStop(34 / HI_RES_TILE_PX, 'rgba(255, 255, 255, 0.82)');
    fadeGrad.addColorStop(54 / HI_RES_TILE_PX, 'rgba(255, 255, 255, 0)');
    fadeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    scratchCtx.fillStyle = fadeGrad;
    scratchCtx.fillRect(0, 0, HI_RES_TILE_PX, CREST_FRAME_HEIGHT_PX);
    scratchCtx.globalCompositeOperation = 'source-over';
    return true;
  }

  private buildZoneRuntimes(
    regions: ReadonlyMap<LockableZoneId, ZoneMistRegion>,
    structTextures: ReadonlyMap<SmallStructureKind, HTMLCanvasElement>,
  ): readonly ZoneRuntime[] {
    const scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = HI_RES_TILE_PX;
    scratchCanvas.height = CREST_FRAME_HEIGHT_PX;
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
      const canvasH = tilesH * HI_RES_TILE_PX + CREST_OVERHANG_PX;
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
          (monument.y - bucket.minY) * HI_RES_TILE_PX + CREST_OVERHANG_PX,
        );
      }

      chunkTex.setFilter(Phaser.Textures.FilterMode.NEAREST);
      chunkTex.refresh();
      this.ownedTextureKeys.push(texKey);

      const img = this.scene.add.image(
        bucket.minX * TILE_SIZE,
        bucket.minY * TILE_SIZE - CREST_OVERHANG_PX * TILE_TEX_SCALE,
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

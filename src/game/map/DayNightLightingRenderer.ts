import Phaser from 'phaser';
import {
  evaluateLightFlicker,
  type LightingState,
  type WorldLightSource,
} from '../core/lighting';

const DARK_TEX_KEY = 'day_night_darkness_view';
const GLOW_TEX_KEY = 'day_night_glow_view';

const DEPTH_DARKNESS = 25000;
const DEPTH_WARM_GLOW = 25001;

// Quarter-resolution soft-gradient buffers capped at 960x540 cut GPU texture upload bandwidth
// by 4x on 1440p ultrawide & mobile with visually identical linear-filtered radial gradients.
const BUFFER_SCALE = 0.25;
const MAX_BUFFER_W = 960;
const MAX_BUFFER_H = 540;
const MIN_BUFFER_PX = 2;

const IDLE_REDRAW_INTERVAL_SEC = 1 / 30;
const DARKNESS_HIDE_EPSILON = 0.002;
const WARM_GLOW_HIDE_EPSILON = 0.04;
const CANDLE_CORE_THRESHOLD = 0.25;

/**
 * Camera-scoped Day -> Dusk -> Night lighting renderer using two camera-pinned CanvasTextures:
 * 1. Darkness & radial cutout layer (depth 25000, normal blend)
 * 2. Warm golden bloom & flickering flame-core layer (depth 25001, ADD blend)
 */
export class DayNightLightingRenderer {
  private readonly scene: Phaser.Scene;
  private readonly darkImage: Phaser.GameObjects.Image;
  private readonly glowImage: Phaser.GameObjects.Image;

  private darkTex: Phaser.Textures.CanvasTexture | null = null;
  private glowTex: Phaser.Textures.CanvasTexture | null = null;
  private darkCtx: CanvasRenderingContext2D | null = null;
  private glowCtx: CanvasRenderingContext2D | null = null;

  private bufW = 0;
  private bufH = 0;
  private destroyed = false;

  private staticSources: readonly WorldLightSource[] = [];
  private dynamicSources: readonly WorldLightSource[] = [];
  private effectSources: readonly WorldLightSource[] = [];
  private effectCount = 0;
  private sourcesDirty = true;

  private lastViewOriginX = Number.NaN;
  private lastViewOriginY = Number.NaN;
  private lastViewW = 0;
  private lastViewH = 0;
  private lastKeeperX = Number.NaN;
  private lastKeeperY = Number.NaN;
  private lastOverlayAlpha = -1;
  private lastWarmIntensity = -1;
  private lastLightRadiusScale = -1;
  private lastRedrawTimeSec = -1;

  private readonly visibleBuffer: Array<{
    source: WorldLightSource;
    bx: number;
    by: number;
    flicker: number;
    radiusWorld: number;
  }> = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.ensureBuffers(MIN_BUFFER_PX, MIN_BUFFER_PX);

    this.darkImage = scene.add.image(0, 0, DARK_TEX_KEY);
    this.darkImage.setScrollFactor(0);
    this.darkImage.setOrigin(0, 0);
    this.darkImage.setDepth(DEPTH_DARKNESS);
    this.darkImage.setVisible(false);

    this.glowImage = scene.add.image(0, 0, GLOW_TEX_KEY);
    this.glowImage.setScrollFactor(0);
    this.glowImage.setOrigin(0, 0);
    this.glowImage.setDepth(DEPTH_WARM_GLOW);
    this.glowImage.setBlendMode(Phaser.BlendModes.ADD);
    this.glowImage.setVisible(false);
  }

  setStaticLightSources(sources: readonly WorldLightSource[]): void {
    this.staticSources = sources;
    this.sourcesDirty = true;
  }

  setDynamicLightSources(sources: readonly WorldLightSource[]): void {
    this.dynamicSources = sources;
    this.sourcesDirty = true;
  }

  /**
   * Short-lived lights of running skills, passed every frame. The array and its lights may change in
   * place; the normal 30 Hz redraw picks that up, only their number forces a redraw.
   */
  setEffectSources(sources: readonly WorldLightSource[]): void {
    this.sourcesDirty ||= sources.length !== this.effectCount;
    this.effectSources = sources;
    this.effectCount = sources.length;
  }

  update(
    camera: Phaser.Cameras.Scene2D.Camera,
    state: LightingState,
    keeperLight: WorldLightSource,
  ): void {
    if (this.destroyed) {
      return;
    }

    const camW = camera.width;
    const camH = camera.height;
    const zoom = camera.zoom > 0 ? camera.zoom : 1;
    if (camW <= 0 || camH <= 0) {
      this.darkImage.setVisible(false);
      this.glowImage.setVisible(false);
      this.lastRedrawTimeSec = -1;
      return;
    }

    const showDark = state.overlayAlpha > DARKNESS_HIDE_EPSILON;
    const showGlow = state.warmLightIntensity > WARM_GLOW_HIDE_EPSILON;

    if (!showDark && !showGlow) {
      if (this.darkImage.visible) {
        this.darkImage.setVisible(false);
      }
      if (this.glowImage.visible) {
        this.glowImage.setVisible(false);
      }
      this.lastRedrawTimeSec = -1;
      return;
    }

    const scale = Math.min(BUFFER_SCALE, MAX_BUFFER_W / camW, MAX_BUFFER_H / camH);
    const bufW = Math.max(MIN_BUFFER_PX, Math.ceil(camW * scale));
    const bufH = Math.max(MIN_BUFFER_PX, Math.ceil(camH * scale));
    const resized = bufW !== this.bufW || bufH !== this.bufH;
    this.ensureBuffers(bufW, bufH);

    if (!this.darkTex || !this.glowTex || !this.darkCtx || !this.glowCtx) {
      return;
    }

    // Compensate for Phaser applying camera zoom around viewport center to scrollFactor(0) objects.
    const viewW = camW / zoom;
    const viewH = camH / zoom;
    const overlayX = (camW - viewW) * 0.5;
    const overlayY = (camH - viewH) * 0.5;

    const worldView = camera.worldView;
    const viewOriginX = worldView.width > 0 ? worldView.x : camera.scrollX;
    const viewOriginY = worldView.width > 0 ? worldView.y : camera.scrollY;
    const timeSec = state.flickerPhaseSec;

    // Throttle stationary flicker redraws to 30 Hz; redraw immediately on camera/mood/source changes.
    const cameraChanged =
      resized ||
      viewOriginX !== this.lastViewOriginX ||
      viewOriginY !== this.lastViewOriginY ||
      viewW !== this.lastViewW ||
      viewH !== this.lastViewH;
    const moodChanged =
      Math.abs(state.overlayAlpha - this.lastOverlayAlpha) > 0.002 ||
      Math.abs(state.warmLightIntensity - this.lastWarmIntensity) > 0.002 ||
      Math.abs(state.lightRadiusScale - this.lastLightRadiusScale) > 0.002;
    const keeperMoved =
      Math.abs(keeperLight.worldX - this.lastKeeperX) > 0.5 ||
      Math.abs(keeperLight.worldY - this.lastKeeperY) > 0.5;
    const flickerElapsed =
      this.lastRedrawTimeSec < 0 ? Number.POSITIVE_INFINITY : Math.abs(timeSec - this.lastRedrawTimeSec);

    if (
      !this.sourcesDirty &&
      !cameraChanged &&
      !moodChanged &&
      !keeperMoved &&
      flickerElapsed < IDLE_REDRAW_INTERVAL_SEC
    ) {
      return;
    }

    this.sourcesDirty = false;
    this.lastViewOriginX = viewOriginX;
    this.lastViewOriginY = viewOriginY;
    this.lastViewW = viewW;
    this.lastViewH = viewH;
    this.lastKeeperX = keeperLight.worldX;
    this.lastKeeperY = keeperLight.worldY;
    this.lastOverlayAlpha = state.overlayAlpha;
    this.lastWarmIntensity = state.warmLightIntensity;
    this.lastLightRadiusScale = state.lightRadiusScale;
    this.lastRedrawTimeSec = timeSec;

    const worldToBufX = bufW / viewW;
    const worldToBufY = bufH / viewH;
    const worldToBufRadius = (worldToBufX + worldToBufY) * 0.5;

    // Gather & cull all visible light sources once per redraw.
    const visible = this.visibleBuffer;
    visible.length = 0;

    const pushIfVisible = (source: WorldLightSource): void => {
      const margin = source.radiusWorld * 1.5;
      if (
        source.worldX + margin < viewOriginX ||
        source.worldX - margin > viewOriginX + viewW ||
        source.worldY + margin < viewOriginY ||
        source.worldY - margin > viewOriginY + viewH
      ) {
        return;
      }
      const flicker = evaluateLightFlicker(source, timeSec);
      visible.push({
        source,
        bx: (source.worldX - viewOriginX) * worldToBufX,
        by: (source.worldY - viewOriginY) * worldToBufY,
        flicker,
        radiusWorld: source.radiusWorld,
      });
    };

    for (let i = 0; i < this.staticSources.length; i++) {
      pushIfVisible(this.staticSources[i]!);
    }
    for (let i = 0; i < this.dynamicSources.length; i++) {
      pushIfVisible(this.dynamicSources[i]!);
    }
    for (let i = 0; i < this.effectSources.length; i++) {
      pushIfVisible(this.effectSources[i]!);
    }
    pushIfVisible(keeperLight);

    // Layer 1: Darkness & radial cutout mask (depth 25000, normal blend).
    if (!showDark) {
      this.darkImage.setVisible(false);
    } else {
      this.darkImage.setPosition(overlayX, overlayY);
      this.darkImage.setDisplaySize(viewW, viewH);
      this.darkImage.setVisible(true);

      const dCtx = this.darkCtx;
      dCtx.globalCompositeOperation = 'source-over';
      dCtx.clearRect(0, 0, bufW, bufH);
      dCtx.fillStyle = `rgba(${Math.round(state.overlayR)}, ${Math.round(state.overlayG)}, ${Math.round(state.overlayB)}, ${state.overlayAlpha.toFixed(4)})`;
      dCtx.fillRect(0, 0, bufW, bufH);

      if (state.warmLightIntensity > 0.005) {
        dCtx.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < visible.length; i++) {
          const entry = visible[i]!;
          const { source, bx, by, flicker } = entry;
          const rBuf = entry.radiusWorld * state.lightRadiusScale * flicker * worldToBufRadius;
          if (rBuf <= 0.5) {
            continue;
          }

          // A skill light fades out as a whole; the others stay open at any intensity.
          const cutStrength =
            Math.min(
              0.95,
              Math.max(0, state.warmLightIntensity * (0.78 + 0.17 * source.intensity)),
            ) * (source.kind === 'skill' ? Math.min(1, source.intensity) : 1);
          if (cutStrength <= 0.01) {
            continue;
          }

          const grad = dCtx.createRadialGradient(bx, by, 0, bx, by, rBuf);
          grad.addColorStop(0, `rgba(0, 0, 0, ${cutStrength.toFixed(4)})`);
          grad.addColorStop(0.38, `rgba(0, 0, 0, ${(cutStrength * 0.76).toFixed(4)})`);
          grad.addColorStop(0.7, `rgba(0, 0, 0, ${(cutStrength * 0.3).toFixed(4)})`);
          grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          dCtx.fillStyle = grad;
          dCtx.beginPath();
          dCtx.arc(bx, by, rBuf, 0, Math.PI * 2);
          dCtx.fill();
        }
        dCtx.globalCompositeOperation = 'source-over';
      }

      this.darkTex.refresh();
    }

    // Layer 2: Warm golden glow bloom & flickering flame cores (depth 25001, ADD blend).
    if (!showGlow) {
      this.glowImage.setVisible(false);
    } else {
      this.glowImage.setPosition(overlayX, overlayY);
      this.glowImage.setDisplaySize(viewW, viewH);
      this.glowImage.setVisible(true);

      const gCtx = this.glowCtx;
      gCtx.globalCompositeOperation = 'source-over';
      gCtx.clearRect(0, 0, bufW, bufH);

      const drawFlameCores = state.warmLightIntensity > CANDLE_CORE_THRESHOLD;

      for (let i = 0; i < visible.length; i++) {
        const entry = visible[i]!;
        const { source, bx, by, flicker } = entry;
        const rBuf =
          entry.radiusWorld *
          (0.85 + 0.22 * state.lightRadiusScale) *
          flicker *
          worldToBufRadius;
        if (rBuf <= 0.5) {
          continue;
        }

        const glowAlpha = Math.min(
          0.48,
          Math.max(0, 0.44 * source.intensity * state.warmLightIntensity * flicker),
        );
        if (glowAlpha <= 0.004) {
          continue;
        }

        const [cr, cg, cb] = source.warmColor;
        const grad = gCtx.createRadialGradient(bx, by, 0, bx, by, rBuf);
        grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${glowAlpha.toFixed(4)})`);
        grad.addColorStop(0.28, `rgba(${cr}, ${cg}, ${cb}, ${(glowAlpha * 0.6).toFixed(4)})`);
        grad.addColorStop(0.62, `rgba(${cr}, ${cg}, ${cb}, ${(glowAlpha * 0.2).toFixed(4)})`);
        grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        gCtx.fillStyle = grad;
        gCtx.beginPath();
        gCtx.arc(bx, by, rBuf, 0, Math.PI * 2);
        gCtx.fill();

        // Crisp flickering flame/candle tip dot on static & placed lights once dusk settles in.
        if (drawFlameCores) {
          const corePos = this.resolveFlameCoreOffsetWorld(source);
          if (corePos !== null) {
            const cx = (source.worldX + corePos.ox - viewOriginX) * worldToBufX;
            const cy = (source.worldY + corePos.oy - viewOriginY) * worldToBufY;
            const coreRadius = Math.max(1.2, Math.min(2.8, corePos.radiusPx * zoom * scale * flicker));
            const coreAlpha =
              Math.min(0.95, 0.55 + 0.4 * state.warmLightIntensity) * Math.min(1.08, flicker);

            const coreGrad = gCtx.createRadialGradient(cx, cy, 0, cx, cy, coreRadius * 2.1);
            coreGrad.addColorStop(0, `rgba(255, 246, 212, ${Math.min(1, coreAlpha).toFixed(4)})`);
            coreGrad.addColorStop(0.45, `rgba(${cr}, ${cg}, ${cb}, ${(coreAlpha * 0.72).toFixed(4)})`);
            coreGrad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
            gCtx.fillStyle = coreGrad;
            gCtx.beginPath();
            gCtx.arc(cx, cy, coreRadius * 2.1, 0, Math.PI * 2);
            gCtx.fill();
          }
        }
      }

      this.glowTex.refresh();
    }
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.destroyed = true;

    this.darkImage.destroy();
    this.glowImage.destroy();

    if (this.scene.textures.exists(DARK_TEX_KEY)) {
      this.scene.textures.remove(DARK_TEX_KEY);
    }
    if (this.scene.textures.exists(GLOW_TEX_KEY)) {
      this.scene.textures.remove(GLOW_TEX_KEY);
    }

    this.darkTex = null;
    this.glowTex = null;
    this.darkCtx = null;
    this.glowCtx = null;
  }

  private resolveFlameCoreOffsetWorld(
    source: WorldLightSource,
  ): { ox: number; oy: number; radiusPx: number } | null {
    switch (source.kind) {
      case 'consecrated_grave':
        return { ox: 0, oy: -4, radiusPx: 2.2 };
      case 'courtyard_lantern':
      case 'lantern_post':
        return { ox: -4, oy: -34, radiusPx: 2.8 };
      case 'brazier':
        return { ox: 0, oy: -12, radiusPx: 3.0 };
      default:
        return null;
    }
  }

  private ensureBuffers(width: number, height: number): void {
    if (
      this.bufW === width &&
      this.bufH === height &&
      this.darkTex !== null &&
      this.glowTex !== null
    ) {
      return;
    }

    this.bufW = width;
    this.bufH = height;

    if (this.scene.textures.exists(DARK_TEX_KEY)) {
      this.scene.textures.remove(DARK_TEX_KEY);
    }
    if (this.scene.textures.exists(GLOW_TEX_KEY)) {
      this.scene.textures.remove(GLOW_TEX_KEY);
    }

    const darkTex = this.scene.textures.createCanvas(DARK_TEX_KEY, width, height);
    const glowTex = this.scene.textures.createCanvas(GLOW_TEX_KEY, width, height);
    if (!darkTex || !glowTex) {
      this.darkTex = null;
      this.glowTex = null;
      this.darkCtx = null;
      this.glowCtx = null;
      return;
    }

    darkTex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    glowTex.setFilter(Phaser.Textures.FilterMode.LINEAR);

    this.darkTex = darkTex;
    this.glowTex = glowTex;
    this.darkCtx = darkTex.getContext();
    this.glowCtx = glowTex.getContext();

    if (this.darkImage) {
      this.darkImage.setTexture(DARK_TEX_KEY);
    }
    if (this.glowImage) {
      this.glowImage.setTexture(GLOW_TEX_KEY);
    }
  }
}

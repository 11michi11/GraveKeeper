import Phaser from 'phaser';
import {
  HI_RES_TILE_PX,
  STATION_BASE_ROWS,
  TILE_SIZE,
  type DefenseType,
  type GraveyardMapData,
  type PlotTier,
  type StationPlacement,
  type ZoneId,
} from '../../data';
import {
  extractGateSpans,
  GATE_PILLAR_TEXTURE_KEY,
  getArchwayPillars,
  getGatePillars,
  GATE_DOOR_INSET_PX,
  type GateSpan,
  type GateTextureKey,
  type GatewayPillar,
} from '../core/gateLayout';
import type { PlacedDefenseState } from '../core/graves';
import {
  COURTYARD_MEDALLION,
  computePathBlobIndex,
  getCourtyardCosmetic,
  getCourtyardEdgeDirections,
  getCourtyardThresholdDirection,
  getCourtyardWalkwayMask,
  resolveWallSplitUnderlay,
  type WallUnderlayKind,
} from '../core/groundTransitions';
import {
  hash2D,
  isTallWallVariant,
  resolveWallFrame,
  resolveWallTextureKey,
} from '../core/wallAutoTile';

const CHUNK_TILES = 32; // 32 * 64 = 2048px per chunk (WebGL-safe on all mobile GPUs)
const TILE_TEX_SCALE = TILE_SIZE / HI_RES_TILE_PX; // 0.5 (2x hi-res texel density)
/** Walls and pillars drawn as 128x160 frames rise this far above their square. */
const TALL_FRAME_OVERHANG_PX = 16;
const HALF_TILE_SIZE = TILE_SIZE / 2; // 32 world units per sub-quadrant
const ALL_ZONE_IDS: readonly ZoneId[] = [1, 2, 3, 4, 5];

const LANTERN_SCALE = 0.46;
const SPIKES_DEPTH = 8;
const BUILD_PREVIEW_VALID_COLOR = 0x7ce692;
const BUILD_PREVIEW_INVALID_COLOR = 0xe05862;
const BUILD_PREVIEW_ALPHA = 0.65;

const OCCLUDED_ALPHA = 0.46;
const OCCLUSION_LERP_SPEED = 10;
/** Half of the Keeper's body width: how far beside a structure the Keeper still overlaps it. */
const KEEPER_BODY_MARGIN_PX = 14;

/** One pre-painted square of static ground, covering tiles `start` (inclusive) to `end`. */
interface TerrainChunk {
  readonly rt: Phaser.GameObjects.RenderTexture;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
}

/** A structure that turns translucent while the Keeper's feet are inside the given area. */
interface Occluder {
  readonly sprite: Phaser.GameObjects.Image;
  readonly leftX: number;
  readonly rightX: number;
  readonly topY: number;
  readonly bottomY: number;
}

const UNDERLAY_BASE_TEXTURE_KEYS: readonly string[] = [
  'tile_chapel_floor',
  'tile_path_0',
  'tile_path_1',
  'tile_dirt_0',
  'tile_dirt_1',
  'tile_turf_0',
  'tile_turf_1',
];

const DEFENSE_TEXTURE_BY_TYPE: Readonly<Record<DefenseType, string>> = {
  iron_spikes: 'defense_spikes',
  lantern_post: 'defense_lantern',
};

function resolveUnderlayTextureKey(kind: WallUnderlayKind, variant: number): string {
  switch (kind) {
    case 'chapel':
      return 'tile_chapel_floor';
    case 'path':
      return `tile_path_${variant}`;
    case 'dirt':
      return `tile_dirt_${variant}`;
    case 'turf':
      return `tile_turf_${variant}`;
  }
}

/** `null` is an empty plot. */
type GraveLook = PlotTier | 'consecrated' | null;

function resolveGraveTextureKey(widthTiles: number, look: GraveLook): string {
  const name = typeof look === 'number' ? `t${look}` : (look ?? 'empty');
  return `tile_grave_${widthTiles}x2_${name}`;
}

interface GateDoorPlacement {
  readonly srcX: number;
  readonly srcY: number;
  readonly srcW: number;
  readonly srcH: number;
  readonly destX: number;
  readonly destY: number;
  readonly destW: number;
  readonly destH: number;
}

/**
 * Iron-door sub-regions inside the approved locked-gate PNGs (excluding the generic pillars
 * painted into them; permanent wall-matched pillars come from `gate_pillars.png`).
 */
const GATE_DOOR_REGIONS: Readonly<Record<GateTextureKey, readonly GateDoorPlacement[]>> = {
  gate_locked_h2: [
    {
      srcX: 45,
      srcY: 0,
      srcW: 165,
      srcH: 128,
      destX: 40,
      destY: 0,
      destW: 176,
      destH: 128,
    },
  ],
  gate_locked_h3: [
    {
      srcX: 55,
      srcY: 0,
      srcW: 274,
      srcH: 128,
      destX: 40,
      destY: 0,
      destW: 304,
      destH: 128,
    },
  ],
  gate_locked_v3: [
    {
      srcX: 58,
      srcY: 64,
      srcW: 13,
      srcH: 65,
      destX: 58,
      destY: 64,
      destW: 13,
      destH: 65,
    },
    {
      srcX: 0,
      srcY: 129,
      srcW: 128,
      srcH: 140,
      destX: 0,
      destY: 129,
      destW: 128,
      destH: 140,
    },
  ],
};

interface GateEntry {
  readonly span: GateSpan;
  readonly doorSprites: readonly Phaser.GameObjects.Image[];
}

export class GraveyardRenderer {
  private readonly scene: Phaser.Scene;
  private readonly map: GraveyardMapData;
  private readonly gates: readonly GateEntry[];
  private readonly plotSprites = new Map<
    string,
    { readonly sprite: Phaser.GameObjects.Image; readonly widthTiles: number }
  >();
  private readonly defenseSprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly lanternGlows: Phaser.GameObjects.Arc[] = [];
  private readonly highlightGraphics: Phaser.GameObjects.Graphics;
  private readonly buildPreviewOutline: Phaser.GameObjects.Graphics;
  private readonly buildPreviewSprite: Phaser.GameObjects.Image;

  private readonly occluders: Occluder[] = [];
  private readonly terrainChunks: readonly TerrainChunk[];

  constructor(scene: Phaser.Scene, map: GraveyardMapData, unlockedZone: ZoneId) {
    this.scene = scene;
    this.map = map;

    this.registerFloorQuadrantFrames();
    this.terrainChunks = this.createTerrainChunks();
    this.paintTerrainChunks();
    this.repaintTerrainWhenGraphicsReturn();
    this.buildTallWalls();
    this.buildCourtyardMedallion();
    this.buildLandmarksAndStations();
    this.gates = this.buildGates();
    this.updateUnlockedZone(unlockedZone);
    this.buildArchwayPillars();
    this.buildPlots();
    this.buildCourtyardLanterns();
    this.buildEnvironmentalProps();

    this.highlightGraphics = scene.add.graphics();
    this.highlightGraphics.setDepth(50000);

    this.buildPreviewOutline = scene.add.graphics();
    this.buildPreviewOutline.setDepth(50000);

    this.buildPreviewSprite = scene.add.image(0, 0, 'defense_spikes');
    this.buildPreviewSprite.setAlpha(BUILD_PREVIEW_ALPHA);
    this.buildPreviewSprite.setDepth(50001);
    this.buildPreviewSprite.setVisible(false);
  }

  updateLanternPulse(time: number): void {
    // Subtle local halo complementing DayNightLightingRenderer's warm radial pools.
    const alpha = 0.06 + Math.sin(time * 0.004) * 0.02;
    for (const glow of this.lanternGlows) {
      glow.setAlpha(alpha);
    }
  }

  /**
   * Smoothly fades the Chapel or a station translucent while the Keeper walks behind it, so the
   * player never disappears behind a roof, spire or arch.
   */
  updateStructureOcclusion(playerX: number, playerY: number, dtSec: number): void {
    const blend = Math.min(1, Math.max(0, dtSec) * OCCLUSION_LERP_SPEED);
    for (const { sprite, leftX, rightX, topY, bottomY } of this.occluders) {
      const isBehind =
        playerX >= leftX && playerX <= rightX && playerY >= topY && playerY <= bottomY;
      const targetAlpha = isBehind ? OCCLUDED_ALPHA : 1;
      if (sprite.alpha === targetAlpha) {
        continue;
      }
      const nextAlpha = sprite.alpha + (targetAlpha - sprite.alpha) * blend;
      sprite.setAlpha(Math.abs(targetAlpha - nextAlpha) <= 0.002 ? targetAlpha : nextAlpha);
    }
  }

  updateUnlockedZones(unlockedZones: ReadonlySet<ZoneId>): void {
    for (const { span, doorSprites } of this.gates) {
      const isLocked = !unlockedZones.has(span.zoneId);
      for (const door of doorSprites) {
        door.setVisible(isLocked);
      }
    }
  }

  updateUnlockedZone(unlockedZone: ZoneId): void {
    const unlockedZones = new Set<ZoneId>();
    for (const zoneId of ALL_ZONE_IDS) {
      if (zoneId <= unlockedZone) {
        unlockedZones.add(zoneId);
      }
    }
    this.updateUnlockedZones(unlockedZones);
  }

  updatePlotVisual(plotId: string, plotTier: PlotTier, consecrated: boolean): void {
    const plot = this.plotSprites.get(plotId);
    if (!plot) {
      return;
    }
    plot.sprite.setTexture(
      resolveGraveTextureKey(plot.widthTiles, consecrated ? 'consecrated' : plotTier),
    );
  }

  resetAllPlots(): void {
    for (const { sprite, widthTiles } of this.plotSprites.values()) {
      sprite.setTexture(resolveGraveTextureKey(widthTiles, null));
    }
  }

  setPlacedDefense(defense: PlacedDefenseState): void {
    const existing = this.defenseSprites.get(defense.key);
    if (existing) {
      existing.destroy();
      this.defenseSprites.delete(defense.key);
    }

    const textureKey = DEFENSE_TEXTURE_BY_TYPE[defense.type];
    const centerX = defense.tileX * TILE_SIZE + TILE_SIZE / 2;

    if (defense.type === 'iron_spikes') {
      const centerY = defense.tileY * TILE_SIZE + TILE_SIZE / 2;
      const sprite = this.scene.add.image(centerX, centerY, textureKey);
      sprite.setOrigin(0.5, 0.5);
      sprite.setScale(TILE_TEX_SCALE);
      sprite.setDepth(SPIKES_DEPTH);
      this.defenseSprites.set(defense.key, sprite);
    } else {
      const bottomY = (defense.tileY + 1) * TILE_SIZE - 4;
      const sprite = this.scene.add.image(centerX, bottomY, textureKey);
      sprite.setOrigin(0.5, 1);
      sprite.setScale(LANTERN_SCALE);
      sprite.setDepth(bottomY);
      this.defenseSprites.set(defense.key, sprite);
    }
  }

  removePlacedDefense(key: string): void {
    const sprite = this.defenseSprites.get(key);
    if (!sprite) {
      return;
    }
    sprite.destroy();
    this.defenseSprites.delete(key);
  }

  resetPlacedDefenses(): void {
    for (const sprite of this.defenseSprites.values()) {
      sprite.destroy();
    }
    this.defenseSprites.clear();
  }

  setBuildPreview(
    tileX: number,
    tileY: number,
    defenseType: DefenseType,
    isValid: boolean,
  ): void {
    const color = isValid ? BUILD_PREVIEW_VALID_COLOR : BUILD_PREVIEW_INVALID_COLOR;
    const px = tileX * TILE_SIZE;
    const py = tileY * TILE_SIZE;

    const g = this.buildPreviewOutline;
    g.clear();
    g.fillStyle(color, isValid ? 0.16 : 0.2);
    g.fillRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    g.lineStyle(3, color, 0.94);
    g.strokeRect(px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);

    const sprite = this.buildPreviewSprite;
    sprite.setTexture(DEFENSE_TEXTURE_BY_TYPE[defenseType]);
    sprite.setAlpha(BUILD_PREVIEW_ALPHA);
    sprite.setTint(color);

    const centerX = px + TILE_SIZE / 2;
    if (defenseType === 'iron_spikes') {
      sprite.setOrigin(0.5, 0.5);
      sprite.setPosition(centerX, py + TILE_SIZE / 2);
      sprite.setScale(TILE_TEX_SCALE);
    } else {
      sprite.setOrigin(0.5, 1);
      sprite.setPosition(centerX, py + TILE_SIZE - 4);
      sprite.setScale(LANTERN_SCALE);
    }
    sprite.setVisible(true);
  }

  clearBuildPreview(): void {
    this.buildPreviewOutline.clear();
    this.buildPreviewSprite.setVisible(false);
  }

  setHighlightRect(
    tileX: number,
    tileY: number,
    widthTiles: number,
    heightTiles: number,
    colorHex: number,
  ): void {
    const g = this.highlightGraphics;
    g.clear();
    const px = tileX * TILE_SIZE;
    const py = tileY * TILE_SIZE;
    const pw = widthTiles * TILE_SIZE;
    const ph = heightTiles * TILE_SIZE;

    g.fillStyle(colorHex, 0.14);
    g.fillRect(px + 2, py + 2, pw - 4, ph - 4);
    g.lineStyle(3, colorHex, 0.92);
    g.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
  }

  clearHighlight(): void {
    this.highlightGraphics.clear();
  }

  findStationAt(tileX: number, tileY: number): StationPlacement | null {
    for (const st of this.map.stations) {
      if (
        tileX >= st.x &&
        tileX < st.x + st.width &&
        tileY >= st.y &&
        tileY < st.y + st.height
      ) {
        return st;
      }
    }
    return null;
  }

  private registerFloorQuadrantFrames(): void {
    const half = HI_RES_TILE_PX / 2; // 64
    for (const key of UNDERLAY_BASE_TEXTURE_KEYS) {
      const tex = this.scene.textures.get(key);
      // Register full 128x128 frame FIRST so Phaser's tex.firstFrame never collapses to a 64x64 quadrant.
      if (!tex.has('full')) {
        tex.add('full', 0, 0, 0, HI_RES_TILE_PX, HI_RES_TILE_PX);
        tex.add('qTL', 0, 0, 0, half, half);
        tex.add('qTR', 0, half, 0, half, half);
        tex.add('qBL', 0, 0, half, half, half);
        tex.add('qBR', 0, half, half, half, half);
      }
    }
  }

  /**
   * Browsers (mostly on phones) may drop all graphics memory, e.g. after switching apps. Phaser
   * reloads image textures by itself, but the painted ground comes back empty (black).
   */
  private repaintTerrainWhenGraphicsReturn(): void {
    const { renderer } = this.scene.game;
    const repaint = (): void => this.paintTerrainChunks();
    renderer.on(Phaser.Renderer.Events.RESTORE_WEBGL, repaint);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      renderer.off(Phaser.Renderer.Events.RESTORE_WEBGL, repaint);
    });
  }

  private createTerrainChunks(): readonly TerrainChunk[] {
    const chunks: TerrainChunk[] = [];
    for (let cy = 0; cy < Math.ceil(this.map.height / CHUNK_TILES); cy++) {
      for (let cx = 0; cx < Math.ceil(this.map.width / CHUNK_TILES); cx++) {
        const startX = cx * CHUNK_TILES;
        const startY = cy * CHUNK_TILES;
        const endX = Math.min(this.map.width, startX + CHUNK_TILES);
        const endY = Math.min(this.map.height, startY + CHUNK_TILES);

        const chunkW = (endX - startX) * TILE_SIZE;
        const chunkH = (endY - startY) * TILE_SIZE;
        const rt = this.scene.add.renderTexture(
          startX * TILE_SIZE,
          startY * TILE_SIZE,
          chunkW,
          chunkH,
        );
        rt.setOrigin(0, 0);
        rt.setDepth(0);
        chunks.push({ rt, startX, startY, endX, endY });
      }
    }
    return chunks;
  }

  /** Paints the whole static ground; safe to call again to repaint it from scratch. */
  private paintTerrainChunks(): void {
    const stamp = this.scene.make.image({
      x: 0,
      y: 0,
      key: 'tile_turf_0',
      frame: '__BASE',
      add: false,
    });
    stamp.setOrigin(0, 0);
    stamp.setScale(TILE_TEX_SCALE);

    for (const { rt, startX, startY, endX, endY } of this.terrainChunks) {
      rt.clear();
      rt.beginDraw();
      for (let y = startY; y < endY; y++) {
        for (let x = startX; x < endX; x++) {
          const tile = this.map.tiles[y * this.map.width + x];
          if (!tile) {
            continue;
          }

          const localX = (x - startX) * TILE_SIZE;
          const localY = (y - startY) * TILE_SIZE;
          const variant = hash2D(x, y) & 1;

          if (tile.type === 'VOID') {
            stamp.setTexture(`tile_turf_${variant}`, '__BASE');
            rt.batchDraw(stamp, localX, localY);
          } else if (
            tile.type === 'CHAPEL_FLOOR' ||
            tile.type === 'CHAPEL_BUILDING' ||
            tile.type === 'STATION'
          ) {
            stamp.setTexture('tile_chapel_floor', '__BASE');
            rt.batchDraw(stamp, localX, localY);

            if (tile.type === 'CHAPEL_FLOOR') {
              const walkwayMask = getCourtyardWalkwayMask(x, y);
              if (walkwayMask !== null) {
                stamp.setTexture('tile_chapel_walkway', walkwayMask);
                rt.batchDraw(stamp, localX, localY);
              } else {
                const cosmetic = getCourtyardCosmetic(x, y);
                if (cosmetic === 'drain') {
                  stamp.setTexture('decal_courtyard_drain');
                  rt.batchDraw(stamp, localX, localY);
                } else if (cosmetic === 'leaves') {
                  stamp.setTexture('decal_courtyard_leaves');
                  rt.batchDraw(stamp, localX, localY);
                }
              }

              for (const edgeDir of getCourtyardEdgeDirections(this.map, x, y)) {
                stamp.setTexture('tile_courtyard_edge', edgeDir);
                rt.batchDraw(stamp, localX, localY);
              }
            }
          } else if (tile.type === 'WALL' && !tile.smallStructure) {
            const underlay = resolveWallSplitUnderlay(this.map, x, y);
            if (
              underlay.topLeft === underlay.topRight &&
              underlay.topLeft === underlay.bottomLeft &&
              underlay.topLeft === underlay.bottomRight
            ) {
              stamp.setTexture(resolveUnderlayTextureKey(underlay.topLeft, variant), '__BASE');
              rt.batchDraw(stamp, localX, localY);
            } else {
              stamp.setTexture(resolveUnderlayTextureKey(underlay.topLeft, variant), 'qTL');
              rt.batchDraw(stamp, localX, localY);

              stamp.setTexture(resolveUnderlayTextureKey(underlay.topRight, variant), 'qTR');
              rt.batchDraw(stamp, localX + HALF_TILE_SIZE, localY);

              stamp.setTexture(resolveUnderlayTextureKey(underlay.bottomLeft, variant), 'qBL');
              rt.batchDraw(stamp, localX, localY + HALF_TILE_SIZE);

              stamp.setTexture(resolveUnderlayTextureKey(underlay.bottomRight, variant), 'qBR');
              rt.batchDraw(stamp, localX + HALF_TILE_SIZE, localY + HALF_TILE_SIZE);
            }

            const wallVariant = tile.wallVariant ?? 'stone_wall';
            if (!isTallWallVariant(wallVariant)) {
              stamp.setTexture(
                resolveWallTextureKey(wallVariant, x, y),
                resolveWallFrame(this.map, wallVariant, x, y),
              );
              rt.batchDraw(stamp, localX, localY);
            }
          } else {
            stamp.setTexture(`tile_dirt_${variant}`, '__BASE');
            rt.batchDraw(stamp, localX, localY);

            if (tile.floorKind === 'path') {
              const pathFrame = computePathBlobIndex(this.map, x, y);
              stamp.setTexture('tile_path_blob', pathFrame);
              rt.batchDraw(stamp, localX, localY);
            }

            const threshDir = getCourtyardThresholdDirection(this.map, x, y);
            if (threshDir !== null) {
              stamp.setTexture('tile_courtyard_threshold', threshDir);
              rt.batchDraw(stamp, localX, localY);
            }

            if (tile.type === 'ALLEY' && tile.floorDecal) {
              stamp.setTexture(`decal_${tile.floorDecal}`);
              rt.batchDraw(stamp, localX, localY);
            }

            if (tile.type === 'WALL' && tile.smallStructure) {
              stamp.setTexture(`struct_${tile.smallStructure}`);
              rt.batchDraw(stamp, localX, localY);
            }
          }
        }
      }
      rt.endDraw();
    }

    stamp.destroy();
  }

  /** Walls high enough to hide the feet of someone behind them, sorted by row like characters. */
  private buildTallWalls(): void {
    for (const tile of this.map.tiles) {
      const variant = tile.wallVariant ?? 'stone_wall';
      if (tile.type !== 'WALL' || tile.smallStructure || !isTallWallVariant(variant)) {
        continue;
      }
      const wall = this.scene.add.image(
        tile.x * TILE_SIZE,
        tile.y * TILE_SIZE - TALL_FRAME_OVERHANG_PX,
        resolveWallTextureKey(variant, tile.x, tile.y),
        resolveWallFrame(this.map, variant, tile.x, tile.y),
      );
      wall.setOrigin(0, 0);
      wall.setScale(TILE_TEX_SCALE);
      wall.setDepth((tile.y + 1) * TILE_SIZE - 6);
    }
  }

  private buildCourtyardMedallion(): void {
    const medallion = this.scene.add.image(
      Math.round(COURTYARD_MEDALLION.x * TILE_SIZE),
      Math.round(COURTYARD_MEDALLION.y * TILE_SIZE),
      'chapel_medallion',
    );
    medallion.setOrigin(0, 0);
    medallion.setScale(TILE_TEX_SCALE);
    medallion.setDepth(1);
  }

  private buildLandmarksAndStations(): void {
    const ch = this.map.chapelBuilding;
    const chapelCenterX = (ch.x + ch.width / 2) * TILE_SIZE;
    const chapelBottomY = (ch.y + ch.height) * TILE_SIZE + 8;

    const chapel = this.scene.add.image(chapelCenterX, chapelBottomY, 'chapel_building');
    chapel.setOrigin(0.5, 1);
    const chapelTargetW = ch.width * TILE_SIZE + 24;
    chapel.setScale(chapelTargetW / chapel.width);
    chapel.setDepth(chapelBottomY);
    this.occluders.push({
      sprite: chapel,
      leftX: (ch.x - 0.35) * TILE_SIZE,
      rightX: (ch.x + ch.width + 0.35) * TILE_SIZE,
      topY: (ch.y - 2.65) * TILE_SIZE,
      bottomY: (ch.y + 0.35) * TILE_SIZE,
    });

    for (const st of this.map.stations) {
      const cx = (st.x + st.width / 2) * TILE_SIZE;
      const bottomY = (st.y + st.height) * TILE_SIZE + 4;
      const footprintW = st.width * TILE_SIZE;
      const footprintH = st.height * TILE_SIZE;

      const sprite = this.scene.add.image(cx, bottomY, st.textureKey);
      sprite.setOrigin(0.5, 1);
      const fitScale = Math.min(
        (footprintW * 1.06) / sprite.width,
        (footprintH * 1.32) / sprite.height,
      );
      sprite.setScale(fitScale);
      sprite.setDepth(bottomY);

      const halfW = sprite.displayWidth / 2 + KEEPER_BODY_MARGIN_PX;
      this.occluders.push({
        sprite,
        leftX: cx - halfW,
        rightX: cx + halfW,
        topY: bottomY - sprite.displayHeight,
        bottomY: (st.y + st.height - STATION_BASE_ROWS) * TILE_SIZE,
      });
    }
  }

  private buildGates(): readonly GateEntry[] {
    return extractGateSpans(this.map).map((span) => {
      const texture = this.scene.textures.get(span.textureKey);
      const doorDepth =
        (span.y + span.heightTiles) * TILE_SIZE - (span.orientation === 'horizontal' ? 6 : 4);

      const pillars = getGatePillars(this.map, span);
      pillars.forEach((pillar) => this.addPillar(pillar));

      const doorSprites = GATE_DOOR_REGIONS[span.textureKey].map((region, i) => {
        const frame = `doors_${i}`;
        if (!texture.has(frame)) {
          texture.add(frame, 0, region.srcX, region.srcY, region.srcW, region.srcH);
        }
        let { destX, destW } = region;
        if (span.orientation === 'horizontal') {
          destX = GATE_DOOR_INSET_PX;
          destW = span.widthTiles * HI_RES_TILE_PX - 2 * GATE_DOOR_INSET_PX;
        }
        const door = this.scene.add.image(
          span.x * TILE_SIZE + destX * TILE_TEX_SCALE,
          span.y * TILE_SIZE + region.destY * TILE_TEX_SCALE,
          span.textureKey,
          frame,
        );
        door.setOrigin(0, 0);
        door.setScale(
          TILE_TEX_SCALE * (destW / region.srcW),
          TILE_TEX_SCALE * (region.destH / region.srcH),
        );
        door.setDepth(doorDepth);
        return door;
      });
      return { span, doorSprites };
    });
  }

  private buildArchwayPillars(): void {
    for (const pillar of getArchwayPillars(this.map)) {
      this.addPillar(pillar);
    }
  }

  private addPillar(pillar: GatewayPillar): void {
    const sprite = this.scene.add.image(
      pillar.x * TILE_SIZE,
      pillar.y * TILE_SIZE - TALL_FRAME_OVERHANG_PX,
      GATE_PILLAR_TEXTURE_KEY,
      pillar.frame,
    );
    sprite.setOrigin(0, 0);
    sprite.setScale(TILE_TEX_SCALE);
    sprite.setDepth((pillar.y + 1) * TILE_SIZE - 5);
  }

  private buildPlots(): void {
    for (const plot of this.map.plots) {
      const px = (plot.x + plot.width / 2) * TILE_SIZE;
      const py = (plot.y + plot.height / 2) * TILE_SIZE;
      const sprite = this.scene.add.image(px, py, resolveGraveTextureKey(plot.width, null));
      sprite.setScale(TILE_TEX_SCALE);
      sprite.setDepth(10);
      this.plotSprites.set(plot.plotId, { sprite, widthTiles: plot.width });
    }
  }

  private buildCourtyardLanterns(): void {
    for (const pos of this.map.courtyardLanterns) {
      const px = pos.x * TILE_SIZE + TILE_SIZE / 2;
      const bottomY = (pos.y + 1) * TILE_SIZE - 4;

      const lantern = this.scene.add.image(px, bottomY, 'defense_lantern');
      lantern.setOrigin(0.5, 1);
      lantern.setScale(LANTERN_SCALE);
      lantern.setDepth(bottomY);

      const glow = this.scene.add.circle(px - 8, bottomY - 62, 108, 0xf7c95c, 0.06);
      glow.setBlendMode(Phaser.BlendModes.ADD);
      glow.setDepth(bottomY + 1);
      this.lanternGlows.push(glow);
    }
  }

  private buildEnvironmentalProps(): void {
    const keyByKind = {
      oak_tree: 'prop_oak_tree',
      cypress_tree: 'prop_cypress_tree',
      boulder: 'prop_boulder',
    } as const;

    for (const prop of this.map.envProps) {
      const px = prop.x * TILE_SIZE + TILE_SIZE / 2;
      const bottomY = (prop.y + 1) * TILE_SIZE - 2;
      const key = keyByKind[prop.kind];

      const sprite = this.scene.add.image(px, bottomY, key);
      sprite.setOrigin(0.5, 1);
      sprite.setScale(prop.scale);
      sprite.setDepth(bottomY);
    }
  }
}

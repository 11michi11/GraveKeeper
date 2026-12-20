import Phaser from 'phaser';
import {
  HI_RES_TILE_PX,
  TILE_SIZE,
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
  type GateSpan,
  type GateTextureKey,
  type GatewayPillar,
} from '../core/gateLayout';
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
import { computeWallBlobIndex, resolveWallTextureKey } from '../core/wallAutoTile';

const CHUNK_TILES = 32; // 32 * 64 = 2048px per chunk (WebGL-safe on all mobile GPUs)
const TILE_TEX_SCALE = TILE_SIZE / HI_RES_TILE_PX; // 0.5 (2x hi-res texel density)
const HALF_TILE_SIZE = TILE_SIZE / 2; // 32 world units per sub-quadrant

const UNDERLAY_BASE_TEXTURE_KEYS: readonly string[] = [
  'tile_chapel_floor',
  'tile_path_0',
  'tile_path_1',
  'tile_dirt_0',
  'tile_dirt_1',
  'tile_turf_0',
  'tile_turf_1',
];

function hash2D(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return (n ^ (n >> 16)) >>> 0;
}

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

function resolveGraveTextureKey(plotTier: PlotTier, consecrated: boolean): string {
  if (consecrated) {
    return 'tile_grave_consecrated';
  }
  if (plotTier === 3) {
    return 'tile_grave_t3';
  }
  if (plotTier === 2) {
    return 'tile_grave_t2';
  }
  return 'tile_grave_t1';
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
 * Horizontal doors span `destX = 40 .. spanPx - 40` behind the stone pillars (`depth = bottom - 6`)
 * so wrought-iron hinges tuck cleanly behind pillar outlines with zero gap or overlap.
 * Vertical doors render 1:1 in front of the upper pillar (`depth = bottom - 4`) so bar tips stay
 * visible over the upper pillar face and tuck cleanly onto the lower cap.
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
  /** Iron doors, chain and padlock: shown only while locked. Pillars are permanent. */
  readonly doorSprites: readonly Phaser.GameObjects.Image[];
}

export class GraveyardRenderer {
  private readonly scene: Phaser.Scene;
  private readonly map: GraveyardMapData;
  private readonly gates: readonly GateEntry[];
  private readonly plotSprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly lanternGlows: Phaser.GameObjects.Arc[] = [];
  private readonly highlightGraphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, map: GraveyardMapData, unlockedZone: ZoneId) {
    this.scene = scene;
    this.map = map;

    this.registerFloorQuadrantFrames();
    this.buildStaticTerrainChunks();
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
  }

  updateLanternPulse(time: number): void {
    const alpha = 0.16 + Math.sin(time * 0.004) * 0.04;
    for (const glow of this.lanternGlows) {
      glow.setAlpha(alpha);
    }
  }

  updateUnlockedZone(unlockedZone: ZoneId): void {
    for (const { span, doorSprites } of this.gates) {
      for (const door of doorSprites) {
        door.setVisible(span.zoneId > unlockedZone);
      }
    }
  }

  updatePlotVisual(plotId: string, plotTier: PlotTier, consecrated: boolean): void {
    const sprite = this.plotSprites.get(plotId);
    if (!sprite) {
      return;
    }
    sprite.setTexture(resolveGraveTextureKey(plotTier, consecrated));
  }

  resetAllPlots(): void {
    for (const sprite of this.plotSprites.values()) {
      sprite.setTexture('tile_plot_empty');
    }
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

  private buildStaticTerrainChunks(): void {
    const chunksX = Math.ceil(this.map.width / CHUNK_TILES);
    const chunksY = Math.ceil(this.map.height / CHUNK_TILES);

    const stamp = this.scene.make.image({
      x: 0,
      y: 0,
      key: 'tile_turf_0',
      frame: '__BASE',
      add: false,
    });
    stamp.setOrigin(0, 0);
    stamp.setScale(TILE_TEX_SCALE);

    for (let cy = 0; cy < chunksY; cy++) {
      for (let cx = 0; cx < chunksX; cx++) {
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
              // Structural walls only: split neighbor-floor underlay beneath the transparent wall tile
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

              const wallKey = resolveWallTextureKey(tile.wallVariant ?? 'stone_wall', x, y);
              const wallFrame = computeWallBlobIndex(this.map, x, y);
              stamp.setTexture(wallKey, wallFrame);
              rt.batchDraw(stamp, localX, localY);
            } else {
              // ALLEY, GATE, PLOT and 1x1 monuments (WALL + smallStructure) are ordinary ground:
              // continuous mossy dirt base with organic 47-tile cobblestone path overlay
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
    }

    stamp.destroy();
  }

  private buildCourtyardMedallion(): void {
    // Flush 3x3 carved gothic cross/sunburst plaza medallion (384x384 px at 0.5 scale = 192x192 world units)
    // Top-left (46.5 * 64 = 2976, 50 * 64 = 3200) — exact integer pixels, centered on (48.0, 51.5)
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
    // Central Gothic Chapel Building (8x6 footprint; bottom-anchored, Y-depth sorted, zero synthetic ground shadow)
    const ch = this.map.chapelBuilding;
    const chapelCenterX = (ch.x + ch.width / 2) * TILE_SIZE;
    const chapelBottomY = (ch.y + ch.height) * TILE_SIZE + 8;

    const chapel = this.scene.add.image(chapelCenterX, chapelBottomY, 'chapel_building');
    chapel.setOrigin(0.5, 1);
    const chapelTargetW = ch.width * TILE_SIZE + 24;
    chapel.setScale(chapelTargetW / chapel.width);
    chapel.setDepth(chapelBottomY);

    // Multi-Square Daytime Stations (3x2 and 2x2; bottom-anchored, Y-depth sorted, zero synthetic ground shadow)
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
    }
  }

  private buildGates(): readonly GateEntry[] {
    return extractGateSpans(this.map).map((span) => {
      const texture = this.scene.textures.get(span.textureKey);
      // Horizontal doors tuck behind horizontal pillars (bottom - 5); vertical doors render in front of upper pillar.
      const doorDepth =
        (span.y + span.heightTiles) * TILE_SIZE - (span.orientation === 'horizontal' ? 6 : 4);

      for (const pillar of getGatePillars(this.map, span)) {
        this.addPillar(pillar);
      }

      const doorSprites = GATE_DOOR_REGIONS[span.textureKey].map((region, i) => {
        const frame = `doors_${i}`;
        if (!texture.has(frame)) {
          texture.add(frame, 0, region.srcX, region.srcY, region.srcW, region.srcH);
        }
        const door = this.scene.add.image(
          span.x * TILE_SIZE + region.destX * TILE_TEX_SCALE,
          span.y * TILE_SIZE + region.destY * TILE_TEX_SCALE,
          span.textureKey,
          frame,
        );
        door.setOrigin(0, 0);
        door.setScale(
          TILE_TEX_SCALE * (region.destW / region.srcW),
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
      pillar.y * TILE_SIZE,
      GATE_PILLAR_TEXTURE_KEY,
      pillar.frame,
    );
    sprite.setOrigin(0, 0);
    sprite.setScale(TILE_TEX_SCALE);
    sprite.setDepth((pillar.y + 1) * TILE_SIZE - 5);
  }

  private buildPlots(): void {
    for (const tile of this.map.tiles) {
      if (tile.type === 'PLOT' && tile.plotId) {
        const px = tile.x * TILE_SIZE + TILE_SIZE / 2;
        const py = tile.y * TILE_SIZE + TILE_SIZE / 2;
        const sprite = this.scene.add.image(px, py, 'tile_plot_empty');
        sprite.setScale(TILE_TEX_SCALE);
        sprite.setDepth(10);
        this.plotSprites.set(tile.plotId, sprite);
      }
    }
  }

  private buildCourtyardLanterns(): void {
    for (const pos of this.map.courtyardLanterns) {
      const px = pos.x * TILE_SIZE + TILE_SIZE / 2;
      const bottomY = (pos.y + 1) * TILE_SIZE - 4;

      const lantern = this.scene.add.image(px, bottomY, 'defense_lantern');
      lantern.setOrigin(0.5, 1);
      lantern.setScale(0.46);
      lantern.setDepth(bottomY);

      // Additive warm light bloom (pulsed in updateLanternPulse)
      const glow = this.scene.add.circle(px - 8, bottomY - 62, 132, 0xf7c95c, 0.16);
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

import Phaser from 'phaser';
import {
  HI_RES_TILE_PX,
  TILE_SIZE,
  type GraveyardMapData,
  type MapTile,
  type StationPlacement,
  type ZoneId,
} from '../../data';
import { computeWallBlobIndex, resolveWallTextureKey } from '../core/wallAutoTile';

const CHUNK_TILES = 32; // 32 * 64 = 2048px per chunk (WebGL-safe on all mobile GPUs)
const TILE_TEX_SCALE = TILE_SIZE / HI_RES_TILE_PX; // 0.5 (2x hi-res texel density)

function hash2D(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  n = (n ^ (n >> 13)) * 1274126177;
  return (n ^ (n >> 16)) >>> 0;
}

export class GraveyardRenderer {
  private readonly scene: Phaser.Scene;
  private readonly map: GraveyardMapData;
  private readonly gateSprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly plotSprites = new Map<string, Phaser.GameObjects.Image>();
  private readonly lanternGlows: Phaser.GameObjects.Arc[] = [];
  private readonly highlightGraphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, map: GraveyardMapData, unlockedZone: ZoneId) {
    this.scene = scene;
    this.map = map;

    this.buildStaticTerrainChunks();
    this.buildLandmarksAndStations();
    this.buildDynamicGatesAndPlots(unlockedZone);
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
    for (const tile of this.map.tiles) {
      if (tile.type !== 'GATE' || tile.zoneId === undefined) {
        continue;
      }
      const sprite = this.gateSprites.get(`${tile.x},${tile.y}`);
      if (sprite) {
        sprite.setVisible(tile.zoneId > unlockedZone);
      }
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

  private resolveWallUndergroundKey(tile: MapTile, variant: number): string {
    if (tile.floorKind === 'path') {
      return `tile_path_${variant}`;
    }
    if (tile.floorKind === 'dirt' || tile.zoneId !== undefined) {
      return `tile_dirt_${variant}`;
    }
    return `tile_turf_${variant}`;
  }

  private buildStaticTerrainChunks(): void {
    const chunksX = Math.ceil(this.map.width / CHUNK_TILES);
    const chunksY = Math.ceil(this.map.height / CHUNK_TILES);

    const stamp = this.scene.make.image({ x: 0, y: 0, key: 'tile_turf_0', add: false });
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
              stamp.setTexture(`tile_turf_${variant}`);
              rt.batchDraw(stamp, localX, localY);
            } else if (
              tile.type === 'CHAPEL_FLOOR' ||
              tile.type === 'CHAPEL_BUILDING' ||
              tile.type === 'STATION'
            ) {
              stamp.setTexture('tile_chapel_floor');
              rt.batchDraw(stamp, localX, localY);
            } else if (tile.type === 'WALL') {
              // Always stamp grounded terrain underneath walls & 1x1 monuments (no frame arg resets to __BASE)
              const groundKey = this.resolveWallUndergroundKey(tile, variant);
              stamp.setTexture(groundKey);
              rt.batchDraw(stamp, localX, localY);

              if (tile.smallStructure) {
                stamp.setTexture(`struct_${tile.smallStructure}`);
                rt.batchDraw(stamp, localX, localY);
              } else {
                const frameIndex = computeWallBlobIndex(this.map, x, y);
                const wallKey = resolveWallTextureKey(tile.wallVariant ?? 'stone_wall', x, y);
                stamp.setTexture(wallKey, frameIndex);
                rt.batchDraw(stamp, localX, localY);
              }
            } else {
              // ALLEY, GATE, PLOT: mossy dirt vs worn cobblestone path
              const floorKey =
                tile.floorKind === 'dirt' ? `tile_dirt_${variant}` : `tile_path_${variant}`;
              stamp.setTexture(floorKey);
              rt.batchDraw(stamp, localX, localY);

              if (tile.type === 'ALLEY' && tile.floorDecal) {
                stamp.setTexture(`decal_${tile.floorDecal}`);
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

  private buildDynamicGatesAndPlots(unlockedZone: ZoneId): void {
    for (const tile of this.map.tiles) {
      if (tile.type === 'GATE' && tile.zoneId !== undefined) {
        const px = tile.x * TILE_SIZE + TILE_SIZE / 2;
        const py = tile.y * TILE_SIZE + TILE_SIZE / 2;
        const sprite = this.scene.add.image(px, py, 'tile_gate_locked');
        sprite.setScale(TILE_TEX_SCALE);
        sprite.setDepth(py);
        sprite.setVisible(tile.zoneId > unlockedZone);
        this.gateSprites.set(`${tile.x},${tile.y}`, sprite);
      } else if (tile.type === 'PLOT' && tile.plotId) {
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

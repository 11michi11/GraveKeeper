import type Phaser from 'phaser';
import { TILE_SIZE, type GraveyardMapData } from '../../../data';
import { getScreenPin } from '../../core/cameraZoom';
import { computeScreenEdgeIndicator } from '../../core/combat';
import type { NightSpawnerState } from '../../core/spawner';
import type { ActiveZombie } from './types';

const DEPTH_TELEGRAPH = 18;
const DEPTH_INDICATOR = 26000;

/** Night warnings: glowing graves before a rise, and the chevron to the last zombie. */
export class Overlays {
  private readonly map: GraveyardMapData;
  private readonly telegraphGraphics: Phaser.GameObjects.Graphics;
  private readonly indicatorGraphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, map: GraveyardMapData) {
    this.map = map;

    this.telegraphGraphics = scene.add.graphics();
    this.telegraphGraphics.setDepth(DEPTH_TELEGRAPH);

    this.indicatorGraphics = scene.add.graphics();
    this.indicatorGraphics.setScrollFactor(0);
    this.indicatorGraphics.setDepth(DEPTH_INDICATOR);
  }

  renderTelegraphs(spawnerState: NightSpawnerState, animTimeSec: number): void {
    const g = this.telegraphGraphics;
    g.clear();

    for (const entry of spawnerState.activeTelegraphs) {
      const plot = this.map.plots.find((p) => p.plotId === entry.grave.plotId);
      const cx = (entry.grave.tileX + (plot?.width ?? 1) / 2) * TILE_SIZE;
      const cy = (entry.grave.tileY + (plot?.height ?? 1) / 2) * TILE_SIZE;
      const progress = Math.max(0, Math.min(1, 1 - entry.remainingSec / entry.durationSec));
      const pulse = 0.5 + 0.5 * Math.sin(animTimeSec * (10 + progress * 14));
      const jitterX = Math.sin(animTimeSec * 42 + entry.grave.tileX) * 2.2 * progress;

      // Soft eerie green-crimson rising ground glow.
      const glowRadius = 18 + progress * 16 + pulse * 4;
      g.fillStyle(progress > 0.65 ? 0xd94848 : 0x4fd978, 0.14 + progress * 0.2);
      g.fillCircle(cx + jitterX, cy, glowRadius);

      // Outer pulsing ring.
      g.lineStyle(2.5, progress > 0.65 ? 0xff6258 : 0x79f298, 0.45 + pulse * 0.5);
      g.strokeCircle(cx + jitterX, cy, 14 + progress * 14);

      // Inner radiating crack spokes.
      g.lineStyle(1.5, 0xc8ffcf, 0.35 + progress * 0.45);
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3 + entry.grave.tileX * 0.7;
        const innerR = 5;
        const outerR = 10 + progress * 18;
        g.beginPath();
        g.moveTo(cx + jitterX + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
        g.lineTo(cx + jitterX + Math.cos(angle) * outerR, cy + Math.sin(angle) * outerR);
        g.strokePath();
      }
    }
  }

  renderLastZombie(
    spawnerState: NightSpawnerState,
    zombies: readonly ActiveZombie[],
    camera: Phaser.Cameras.Scene2D.Camera,
    animTimeSec: number,
  ): void {
    const g = this.indicatorGraphics;
    g.clear();

    if (!spawnerState.isComplete || zombies.length !== 1) {
      return;
    }

    const camW = camera.width;
    const camH = camera.height;
    const zoom = camera.zoom > 0 ? camera.zoom : 1;
    if (camW <= 0 || camH <= 0) {
      return;
    }

    // Drawn in screen pixels: the same size and distance to the edge at every zoom.
    const pin = getScreenPin(camW, camH, zoom);
    g.setPosition(pin.x, pin.y).setScale(pin.scale);
    const worldView = camera.worldView;
    const viewLeft = worldView.width > 0 ? worldView.x : camera.scrollX;
    const viewTop = worldView.width > 0 ? worldView.y : camera.scrollY;

    const lastZombie = zombies[0]!;
    const indicator = computeScreenEdgeIndicator(
      lastZombie.x,
      lastZombie.y,
      viewLeft,
      viewTop,
      camW / zoom,
      camH / zoom,
      44 / zoom,
    );
    if (!indicator.visible) {
      return;
    }

    const px = indicator.screenX * zoom;
    const py = indicator.screenY * zoom;
    const pulse = 1 + Math.sin(animTimeSec * 8) * 0.14;
    const cos = Math.cos(indicator.angleRad);
    const sin = Math.sin(indicator.angleRad);

    const rotX = (lx: number, ly: number): number => px + (lx * cos - ly * sin) * pulse;
    const rotY = (lx: number, ly: number): number => py + (lx * sin + ly * cos) * pulse;

    // Outer backing circle glow.
    g.fillStyle(0x1a0b0e, 0.72);
    g.fillCircle(px, py, 20 * pulse);
    g.lineStyle(2, 0xd9ae54, 0.9);
    g.strokeCircle(px, py, 20 * pulse);

    // Crisp crimson-gold directional chevron.
    g.fillStyle(0xff4f59, 1);
    g.lineStyle(2, 0xffe49c, 1);
    g.beginPath();
    g.moveTo(rotX(13, 0), rotY(13, 0));
    g.lineTo(rotX(-8, -9), rotY(-8, -9));
    g.lineTo(rotX(-3, 0), rotY(-3, 0));
    g.lineTo(rotX(-8, 9), rotY(-8, 9));
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  clear(): void {
    this.telegraphGraphics.clear();
    this.indicatorGraphics.clear();
  }

  destroy(): void {
    this.telegraphGraphics.destroy();
    this.indicatorGraphics.destroy();
  }
}

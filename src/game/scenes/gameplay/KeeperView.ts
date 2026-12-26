import Phaser from 'phaser';
import type { GameBridge } from '../../../bridge';
import {
  getTileAt,
  getZoneById,
  type FacingDirection,
  type GraveyardMapData,
  type Vec2,
} from '../../../data';
import { STICK_MAX_RADIUS, type InputManager } from '../../../input';
import { getScreenPin } from '../../core/cameraZoom';
import { resolveStandTile } from '../../core/collision';
import { KEEPER_MUZZLE_HEIGHT_PX } from '../../core/combat';

// Keeper 128x160 hi-bit spritesheet registration:
// 134px tall Keeper stands with boots anchored at y = 152 inside the 160px cell.
// Scaling the 160px cell to 100px yields ~84px visible character height, matching landmark scale.
const KEEPER_ORIGIN_Y = 152 / 160;
const KEEPER_TARGET_HEIGHT = 100;
const KEEPER_FOOT_OFFSET_Y = 6;

/** The Keeper on screen: sprite, shadow, aim line, stick overlay and the name of the area. */
export class KeeperView {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly shadow: Phaser.GameObjects.Ellipse;
  private readonly aimIndicator: Phaser.GameObjects.Graphics;
  private readonly stickOverlay: Phaser.GameObjects.Graphics;
  private lastAreaName = 'Chapel Courtyard';

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GraveyardMapData,
    private readonly bridge: GameBridge,
    x: number,
    y: number,
  ) {
    // Subtle ground shadow only under moving characters (ART_DIRECTION_SPEC.md Section 3.1)
    this.shadow = scene.add.ellipse(x, y + KEEPER_FOOT_OFFSET_Y, 36, 13, 0x000000, 0.42);
    this.shadow.setDepth(y - 1);

    this.sprite = scene.add.sprite(x, y + KEEPER_FOOT_OFFSET_Y, 'keeper_sheet', 0);
    this.sprite.setOrigin(0.5, KEEPER_ORIGIN_Y);
    this.sprite.setScale(KEEPER_TARGET_HEIGHT / this.sprite.height);
    this.sprite.setDepth(y + 8);
    this.sprite.play('keeper_idle_down');

    this.aimIndicator = scene.add.graphics();
    this.aimIndicator.setDepth(50001);

    this.stickOverlay = scene.add.graphics();
    this.stickOverlay.setScrollFactor(0);
    this.stickOverlay.setDepth(60000);
  }

  sync(x: number, y: number): void {
    this.shadow.setPosition(x, y + KEEPER_FOOT_OFFSET_Y);
    this.shadow.setDepth(y - 1);
    this.sprite.setPosition(x, y + KEEPER_FOOT_OFFSET_Y);
    this.sprite.setDepth(y + 8);
  }

  playAnim(facing: FacingDirection, isMoving: boolean): void {
    const key = isMoving ? `keeper_walk_${facing}` : `keeper_idle_${facing}`;
    if (this.sprite.anims.currentAnim?.key !== key) {
      this.sprite.play(key, true);
    }
  }

  /** Blinks while the Keeper is invulnerable after a hit. */
  setHurt(iframeSec: number, time: number): void {
    if (iframeSec > 0) {
      this.sprite.setAlpha(Math.sin(time * 0.045) >= 0 ? 1.0 : 0.45);
    } else {
      this.sprite.setAlpha(1.0);
    }
  }

  /** Fading copy of the Keeper left behind during an Evade Roll. */
  spawnRollGhost(): void {
    const { x, y, texture, frame, scaleX, scaleY, depth } = this.sprite;
    const ghost = this.scene.add.sprite(x, y, texture.key, frame.name);
    ghost.setOrigin(0.5, KEEPER_ORIGIN_Y);
    ghost.setScale(scaleX, scaleY);
    ghost.setDepth(depth - 1);
    ghost.setTint(0x9fc4e8);
    ghost.setAlpha(0.5);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 260,
      onComplete: () => ghost.destroy(),
    });
  }

  updateAreaName(x: number, y: number): void {
    const stand = resolveStandTile(this.map, x, y);
    const tile = getTileAt(this.map, stand.x, stand.y);
    let areaName = 'Chapel Courtyard';
    if (tile?.zoneId) {
      areaName = `Zone ${tile.zoneId}: ${getZoneById(tile.zoneId).name}`;
    }
    if (areaName !== this.lastAreaName) {
      this.lastAreaName = areaName;
      this.bridge.updateHud({ currentAreaName: areaName });
    }
  }

  resetAreaName(): void {
    this.lastAreaName = 'Chapel Courtyard';
  }

  drawAim(x: number, y: number, aim: Vec2 | null, isCombat: boolean): void {
    this.aimIndicator.clear();
    const aimX = aim?.x ?? 0;
    const aimY = aim?.y ?? 0;
    if (aimX === 0 && aimY === 0) {
      return;
    }
    const startX = x + aimX * 28;
    const originY = y - KEEPER_MUZZLE_HEIGHT_PX;
    const startY = originY + aimY * 28;
    const endX = x + aimX * (isCombat ? 54 : 46);
    const endY = originY + aimY * (isCombat ? 54 : 46);

    this.aimIndicator.lineStyle(isCombat ? 2.5 : 2, isCombat ? 0xf7dc92 : 0xd9ae54, 0.85);
    this.aimIndicator.beginPath();
    this.aimIndicator.moveTo(startX, startY);
    this.aimIndicator.lineTo(endX, endY);
    this.aimIndicator.strokePath();
    this.aimIndicator.fillStyle(isCombat ? 0xfff2bd : 0xf7dc92, 0.95);
    this.aimIndicator.fillCircle(endX, endY, isCombat ? 3.5 : 3);
  }

  drawSticks({ left, right }: ReturnType<InputManager['getStickVisuals']>): void {
    this.stickOverlay.clear();
    const { width, height, zoom } = this.scene.cameras.main;
    const pin = getScreenPin(width, height, zoom);
    this.stickOverlay.setPosition(pin.x, pin.y).setScale(pin.scale);

    for (const [stick, color] of [
      [left, 0xd9ae54],
      [right, 0x85c7eb],
    ] as const) {
      if (!stick.active) {
        continue;
      }
      this.stickOverlay.lineStyle(2, color, 0.52);
      this.stickOverlay.fillStyle(0x0e0f14, 0.35);
      this.stickOverlay.fillCircle(stick.originX, stick.originY, STICK_MAX_RADIUS);
      this.stickOverlay.strokeCircle(stick.originX, stick.originY, STICK_MAX_RADIUS);
      this.stickOverlay.fillStyle(color, 0.72);
      this.stickOverlay.fillCircle(stick.knobX, stick.knobY, 22);
    }
  }

  /** Removes the aim line and the sticks. */
  clearOverlays(): void {
    this.aimIndicator.clear();
    this.stickOverlay.clear();
  }
}

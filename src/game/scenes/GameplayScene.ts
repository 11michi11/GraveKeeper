import Phaser from 'phaser';
import type { GameBridge, GameIntent } from '../../bridge';
import { createInitialHudSnapshot } from '../../bridge';
import {
  createGraveyardMap,
  getTileAt,
  getZoneById,
  KEEPER_BASE_STATS,
  TILE_SIZE,
  type FacingDirection,
  type GraveyardMapData,
  type ZoneId,
} from '../../data';
import { InputManager, STICK_MAX_RADIUS } from '../../input';
import { moveWithTileCollision } from '../core/collision';
import { GraveyardRenderer } from '../map/GraveyardRenderer';

const KEEPER_HALF_W = 18;
const KEEPER_HALF_H = 16;

// Keeper 128x160 hi-bit spritesheet registration:
// 134px tall Keeper stands with boots anchored at y = 152 inside the 160px cell.
// Scaling the 160px cell to 100px yields ~84px visible character height, matching landmark scale.
const KEEPER_ORIGIN_Y = 152 / 160;
const KEEPER_TARGET_HEIGHT = 100;
const KEEPER_FOOT_OFFSET_Y = 6;

function resolveFacingDirection(
  x: number,
  y: number,
  fallback: FacingDirection,
): FacingDirection {
  if (Math.abs(x) < 0.1 && Math.abs(y) < 0.1) {
    return fallback;
  }
  if (Math.abs(x) >= Math.abs(y)) {
    return x < 0 ? 'left' : 'right';
  }
  return y < 0 ? 'up' : 'down';
}

export class GameplayScene extends Phaser.Scene {
  private bridge!: GameBridge;
  private map!: GraveyardMapData;
  private mapRenderer!: GraveyardRenderer;
  private inputManager!: InputManager;

  private keeperSprite!: Phaser.GameObjects.Sprite;
  private keeperShadow!: Phaser.GameObjects.Ellipse;
  private aimIndicator!: Phaser.GameObjects.Graphics;
  private stickOverlay!: Phaser.GameObjects.Graphics;

  private playerX = 0;
  private playerY = 0;
  private facing: FacingDirection = 'down';
  private unlockedZone: ZoneId = 1;
  private lastAreaName = 'Chapel Courtyard';
  private simPaused = false;
  private unsubscribeIntent: (() => void) | null = null;

  constructor() {
    super('GameplayScene');
  }

  create(): void {
    this.bridge = this.registry.get('bridge') as GameBridge;
    this.cameras.main.setBackgroundColor('#161e19');

    this.map = createGraveyardMap();
    this.mapRenderer = new GraveyardRenderer(this, this.map, this.unlockedZone);

    this.playerX = this.map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
    this.playerY = this.map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;

    // Subtle ground shadow only under moving characters (ART_DIRECTION_SPEC.md Section 3.1)
    this.keeperShadow = this.add.ellipse(
      this.playerX,
      this.playerY + KEEPER_FOOT_OFFSET_Y,
      36,
      13,
      0x000000,
      0.42,
    );
    this.keeperShadow.setDepth(this.playerY - 1);

    this.keeperSprite = this.add.sprite(
      this.playerX,
      this.playerY + KEEPER_FOOT_OFFSET_Y,
      'keeper_sheet',
      0,
    );
    this.keeperSprite.setOrigin(0.5, KEEPER_ORIGIN_Y);
    this.keeperSprite.setScale(KEEPER_TARGET_HEIGHT / this.keeperSprite.height);
    this.keeperSprite.setDepth(this.playerY + 8);
    this.keeperSprite.play('keeper_idle_down');

    this.aimIndicator = this.add.graphics();
    this.aimIndicator.setDepth(50001);

    this.stickOverlay = this.add.graphics();
    this.stickOverlay.setScrollFactor(0);
    this.stickOverlay.setDepth(60000);

    const worldW = this.map.width * TILE_SIZE;
    const worldH = this.map.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.keeperSprite, true, 0.14, 0.14, 0, 28);
    this.updateCameraZoom();

    this.inputManager = new InputManager(this, {
      onSquareClickOrTap: (wx, wy) => this.handleSquareInteract(wx, wy),
      onInputModeChange: (mode) => this.bridge.updateHud({ inputMode: mode }),
    });

    this.scale.on('resize', this.handleResize, this);
    this.unsubscribeIntent = this.bridge.onIntent((intent) => this.handleIntent(intent));

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.unsubscribeIntent?.();
      this.unsubscribeIntent = null;
      this.inputManager.destroy();
    });
  }

  update(time: number, delta: number): void {
    this.mapRenderer.updateLanternPulse(time);
    this.syncInputEnablement();

    const state = this.bridge.getState();
    if (this.simPaused || state.screen !== 'playing' || state.activeDialog !== null) {
      this.aimIndicator.clear();
      this.stickOverlay.clear();
      this.playKeeperAnim(false);
      return;
    }

    const dt = Math.min(delta / 1000, 0.05);
    const input = this.inputManager.sample(this.playerX, this.playerY);

    const dx = input.move.x * KEEPER_BASE_STATS.moveSpeedPx * dt;
    const dy = input.move.y * KEEPER_BASE_STATS.moveSpeedPx * dt;
    const isMoving = dx !== 0 || dy !== 0;

    if (isMoving) {
      const next = moveWithTileCollision(
        this.map,
        this.playerX,
        this.playerY,
        dx,
        dy,
        KEEPER_HALF_W,
        KEEPER_HALF_H,
        this.unlockedZone,
      );
      this.playerX = next.x;
      this.playerY = next.y;
      this.updateCurrentAreaHud();
    }

    if (isMoving) {
      this.facing = resolveFacingDirection(input.move.x, input.move.y, this.facing);
    } else if (input.hasAimInput) {
      this.facing = resolveFacingDirection(input.aim.x, input.aim.y, this.facing);
    }

    this.syncKeeperTransform();
    this.playKeeperAnim(isMoving);

    this.drawAimDirection(
      input.hasAimInput ? input.aim.x : 0,
      input.hasAimInput ? input.aim.y : 0,
    );
    this.updateDaytimeHoverHighlight(state.hud.phase === 'day' && input.inputMode === 'desktop');
    this.drawVirtualSticks();
  }

  private syncKeeperTransform(): void {
    this.keeperShadow.setPosition(this.playerX, this.playerY + KEEPER_FOOT_OFFSET_Y);
    this.keeperShadow.setDepth(this.playerY - 1);
    this.keeperSprite.setPosition(this.playerX, this.playerY + KEEPER_FOOT_OFFSET_Y);
    this.keeperSprite.setDepth(this.playerY + 8);
  }

  private playKeeperAnim(isMoving: boolean): void {
    const key = isMoving ? `keeper_walk_${this.facing}` : `keeper_idle_${this.facing}`;
    if (this.keeperSprite.anims.currentAnim?.key !== key) {
      this.keeperSprite.play(key, true);
    }
  }

  private updateCurrentAreaHud(): void {
    const tx = Math.floor(this.playerX / TILE_SIZE);
    const ty = Math.floor(this.playerY / TILE_SIZE);
    const tile = getTileAt(this.map, tx, ty);
    let areaName = 'Chapel Courtyard';
    if (tile?.zoneId) {
      areaName = `Zone ${tile.zoneId}: ${getZoneById(tile.zoneId).name}`;
    }
    if (areaName !== this.lastAreaName) {
      this.lastAreaName = areaName;
      this.bridge.updateHud({ currentAreaName: areaName });
    }
  }

  private drawAimDirection(aimX: number, aimY: number): void {
    this.aimIndicator.clear();
    if (aimX === 0 && aimY === 0) {
      return;
    }
    const startX = this.playerX + aimX * 28;
    const startY = this.playerY - 14 + aimY * 28;
    const endX = this.playerX + aimX * 46;
    const endY = this.playerY - 14 + aimY * 46;

    this.aimIndicator.lineStyle(2, 0xd9ae54, 0.78);
    this.aimIndicator.beginPath();
    this.aimIndicator.moveTo(startX, startY);
    this.aimIndicator.lineTo(endX, endY);
    this.aimIndicator.strokePath();
    this.aimIndicator.fillStyle(0xf7dc92, 0.92);
    this.aimIndicator.fillCircle(endX, endY, 3);
  }

  private updateDaytimeHoverHighlight(shouldHighlight: boolean): void {
    if (!shouldHighlight) {
      this.mapRenderer.clearHighlight();
      return;
    }
    const ptr = this.inputManager.getPointerWorldPosition();
    if (!ptr) {
      this.mapRenderer.clearHighlight();
      return;
    }
    const tx = Math.floor(ptr.x / TILE_SIZE);
    const ty = Math.floor(ptr.y / TILE_SIZE);
    const tile = getTileAt(this.map, tx, ty);
    if (!tile) {
      this.mapRenderer.clearHighlight();
      return;
    }

    if (tile.type === 'STATION') {
      const station = this.mapRenderer.findStationAt(tx, ty);
      if (station) {
        this.mapRenderer.setHighlightRect(
          station.x,
          station.y,
          station.width,
          station.height,
          0xd9ae54,
        );
        return;
      }
    }

    if (tile.type === 'PLOT') {
      const locked = tile.zoneId !== undefined && tile.zoneId > this.unlockedZone;
      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, locked ? 0x8a4242 : 0xd9ae54);
      return;
    }

    if (tile.type === 'ALLEY' && (!tile.zoneId || tile.zoneId <= this.unlockedZone)) {
      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, 0x85c7eb);
      return;
    }

    if (tile.type === 'GATE' && tile.zoneId && tile.zoneId > this.unlockedZone) {
      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, 0x9e4b4b);
      return;
    }

    this.mapRenderer.clearHighlight();
  }

  private handleSquareInteract(worldX: number, worldY: number): void {
    const state = this.bridge.getState();
    if (state.screen !== 'playing' || state.hud.phase !== 'day' || state.activeDialog !== null) {
      return;
    }
    const tx = Math.floor(worldX / TILE_SIZE);
    const ty = Math.floor(worldY / TILE_SIZE);
    const tile = getTileAt(this.map, tx, ty);
    if (!tile || tile.type === 'VOID' || tile.type === 'WALL' || tile.type === 'CHAPEL_BUILDING') {
      return;
    }

    if (tile.type === 'STATION') {
      const station = this.mapRenderer.findStationAt(tx, ty);
      if (!station) {
        return;
      }
      this.mapRenderer.setHighlightRect(
        station.x,
        station.y,
        station.width,
        station.height,
        0xd9ae54,
      );
      this.bridge.setDialog({
        kind: 'tilePicker',
        tileX: station.x,
        tileY: station.y,
        tileType: 'STATION',
        stationId: station.id,
        title: station.name,
        subtitle: `Chapel Courtyard Station (${station.width}×${station.height} squares)`,
      });
      return;
    }

    if (tile.type === 'PLOT' && tile.zoneId) {
      const locked = tile.zoneId > this.unlockedZone;
      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, locked ? 0x8a4242 : 0xd9ae54);
      this.bridge.setDialog({
        kind: 'tilePicker',
        tileX: tx,
        tileY: ty,
        tileType: 'PLOT',
        zoneId: tile.zoneId,
        plotId: tile.plotId,
        title: locked
          ? `Locked Grave Plot (Zone ${tile.zoneId})`
          : `Empty Grave Plot (${tile.plotId ?? ''})`,
        subtitle: locked
          ? `Fill all plots in Zone ${tile.zoneId - 1} to unlock this zone.`
          : `Zone ${tile.zoneId}: ${getZoneById(tile.zoneId).name}`,
      });
      return;
    }

    if (tile.type === 'GATE' && tile.zoneId && tile.zoneId > this.unlockedZone) {
      this.bridge.setDialog({
        kind: 'tilePicker',
        tileX: tx,
        tileY: ty,
        tileType: 'GATE',
        zoneId: tile.zoneId,
        title: `Locked Gate — Zone ${tile.zoneId}`,
        subtitle: `Fill all plots in Zone ${tile.zoneId - 1} to open ${getZoneById(tile.zoneId).name}.`,
      });
      return;
    }

    if (tile.type === 'ALLEY' && (!tile.zoneId || tile.zoneId <= this.unlockedZone)) {
      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, 0x85c7eb);
      this.bridge.setDialog({
        kind: 'tilePicker',
        tileX: tx,
        tileY: ty,
        tileType: 'ALLEY',
        zoneId: tile.zoneId,
        title: tile.floorKind === 'dirt' ? 'Graveyard Earth Square' : 'Graveyard Path Square',
        subtitle: `Square (${tx}, ${ty}) — Valid for Iron Spikes or Lantern Post placement.`,
      });
    }
  }

  private drawVirtualSticks(): void {
    this.stickOverlay.clear();
    const { left, right } = this.inputManager.getStickVisuals();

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

  private handleResize(): void {
    this.updateCameraZoom();
  }

  private updateCameraZoom(): void {
    const cam = this.cameras.main;
    const minDim = Math.min(this.scale.width, this.scale.height);
    const zoom = minDim >= 640 ? 1.0 : minDim >= 420 ? 0.85 : 0.72;
    cam.setZoom(zoom);
  }

  private syncInputEnablement(): void {
    const state = this.bridge.getState();
    const active =
      state.screen === 'playing' && !this.simPaused && state.activeDialog === null;
    this.inputManager.setEnabled(active);
    this.inputManager.setPhase(state.hud.phase);
  }

  private handleIntent(intent: GameIntent): void {
    switch (intent.type) {
      case 'START_NEW_RUN':
        this.unlockedZone = 1;
        this.facing = 'down';
        this.mapRenderer.updateUnlockedZone(1);
        this.playerX = this.map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
        this.playerY = this.map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
        this.syncKeeperTransform();
        this.playKeeperAnim(false);
        this.lastAreaName = 'Chapel Courtyard';
        this.bridge.updateHud(createInitialHudSnapshot());
        this.bridge.setDialog(null);
        this.bridge.setPaused(false);
        this.bridge.setScreen('playing');
        this.syncPauseState();
        this.bridge.pushToast(
          'Explore the Courtyard & Zone 1: Old Parish Yard (WASD / Left Stick). Click squares to inspect.',
          'gold',
        );
        break;
      case 'RETURN_TO_TITLE':
        this.bridge.setDialog(null);
        this.bridge.setPaused(false);
        this.bridge.setScreen('title');
        this.syncPauseState();
        break;
      case 'SET_PAUSED':
        this.bridge.setPaused(intent.paused);
        this.bridge.setDialog(intent.paused ? { kind: 'pause' } : null);
        this.syncPauseState();
        break;
      case 'SET_ORIENTATION_PAUSED':
        this.bridge.setOrientationPaused(intent.paused);
        this.syncPauseState();
        break;
      case 'SAVE_RUN_NOW':
        this.bridge.pushToast('Save system will be wired in Milestone 7.', 'info');
        break;
      default:
        break;
    }
  }

  private syncPauseState(): void {
    const state = this.bridge.getState();
    this.simPaused = state.paused || state.orientationPaused;
  }
}

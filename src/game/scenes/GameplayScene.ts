import Phaser from 'phaser';
import type { FuneralTierOption, GameBridge, GameIntent } from '../../bridge';
import { createInitialHudSnapshot } from '../../bridge';
import {
  createGraveyardMap,
  getTileAt,
  getZoneById,
  KEEPER_BASE_STATS,
  PLOT_TIERS,
  TILE_SIZE,
  ZOMBIE_ARCHETYPES,
  type FacingDirection,
  type GraveyardMapData,
  type PlotPlacement,
  type PlotTier,
  type StationId,
  type StationPlacement,
} from '../../data';
import { InputManager, STICK_MAX_RADIUS } from '../../input';
import { moveWithTileCollision } from '../core/collision';
import {
  canFitFuneralInDaylight,
  canStartNight,
  getFuneralDurationHours,
  isDuskReached,
  isWithinInteractionRange,
} from '../core/dayLoop';
import { calculateFuneralPayout, canAffordPlotTier } from '../core/economy';
import {
  consecrateGrave,
  countActiveUnconsecratedGraves,
  countRemainingPlotsInZone,
  createInitialDayState,
  performFuneral,
  type DaySimulationState,
} from '../core/graves';
import { GraveyardRenderer } from '../map/GraveyardRenderer';

const KEEPER_HALF_W = 18;
const KEEPER_HALF_H = 16;

// Keeper 128x160 hi-bit spritesheet registration:
// 134px tall Keeper stands with boots anchored at y = 152 inside the 160px cell.
// Scaling the 160px cell to 100px yields ~84px visible character height, matching landmark scale.
const KEEPER_ORIGIN_Y = 152 / 160;
const KEEPER_TARGET_HEIGHT = 100;
const KEEPER_FOOT_OFFSET_Y = 6;

const HIGHLIGHT_GOLD = 0xd9ae54;
const HIGHLIGHT_CONSECRATED = 0x85c7eb;
const HIGHLIGHT_OCCUPIED = 0xe08a4a;
const HIGHLIGHT_LOCKED_GATE = 0x9e2f38;
const HIGHLIGHT_ALLEY = 0x85c7eb;
const HIGHLIGHT_OUT_OF_RANGE = 0x6b7382;

const PLOT_TIER_ORDER: readonly PlotTier[] = [1, 2, 3];

const STATION_PREVIEW_COPY: Record<
  Exclude<StationId, 'chapel_bell'>,
  { subtitle: string; detailLines: readonly string[] }
> = {
  blacksmith: {
    subtitle: 'Forge & Graveyard Supplies',
    detailLines: [
      'Upgrade Funeral Tools to shorten burial hours.',
      'Purchase Iron Spikes, Lantern Posts, and HP/Mana Potions.',
      'Full station shop unlocks in Milestone 5.',
    ],
  },
  weapons_master: {
    subtitle: 'Armory & Firearms Bench',
    detailLines: [
      'Buy and upgrade Revolver, Blunderbuss, and Crossbow firearms.',
      'Equip rare weapons dropped by slain undead.',
      'Full armory shop unlocks in Milestone 5.',
    ],
  },
  chapel_altar: {
    subtitle: 'Sanctum of Faith & Active Skills',
    detailLines: [
      'Spend Faith to learn active combat skills and expand Max Mana.',
      'Equip up to 4 skills into your hotbar.',
      'Full altar menu unlocks in Milestone 5.',
    ],
  },
  sacrificial_altar: {
    subtitle: 'Relic Consecration Brazier',
    detailLines: [
      'Unlock with Faith to convert spare Relics into Faith.',
      'Provides steady Faith income during late-game nights.',
      'Full sacrificial rites unlock in Milestone 5.',
    ],
  },
};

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

  private dayState: DaySimulationState = createInitialDayState();
  private readonly plotsById = new Map<string, PlotPlacement>();

  private playerX = 0;
  private playerY = 0;
  private facing: FacingDirection = 'down';
  private lastAreaName = 'Chapel Courtyard';
  private simPaused = false;
  private unsubscribeIntent: (() => void) | null = null;

  constructor() {
    super('GameplayScene');
  }

  create(): void {
    this.bridge = this.registry.get('bridge') as GameBridge;
    this.cameras.main.setBackgroundColor('#161e19');

    this.dayState = createInitialDayState();
    this.map = createGraveyardMap();
    this.plotsById.clear();
    for (const plot of this.map.plots) {
      this.plotsById.set(plot.plotId, plot);
    }

    this.mapRenderer = new GraveyardRenderer(this, this.map, this.dayState.unlockedZone);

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

    this.syncHudFromDayState();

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
        this.dayState.unlockedZone,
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
    this.updateHoverHighlight(state.hud.phase === 'day' && input.inputMode === 'desktop');
    this.drawVirtualSticks();
  }

  private syncHudFromDayState(): void {
    const durationHours = getFuneralDurationHours(
      this.dayState.funeralToolLevel,
      this.dayState.equippedRareTool,
    );

    this.bridge.updateHud({
      dayNumber: this.dayState.dayNumber,
      nightsSurvived: this.dayState.nightsSurvived,
      clockHours: this.dayState.clockHours,
      funeralsDoneToday: this.dayState.funeralsDoneToday,
      unlockedZone: this.dayState.unlockedZone,
      gold: this.dayState.wallet.gold,
      faith: this.dayState.wallet.faith,
      relics: this.dayState.wallet.relics,
      canStartNight: canStartNight(this.dayState.funeralsDoneToday, this.dayState.graves.size),
      isDusk: isDuskReached(this.dayState.clockHours, durationHours),
    });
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

  private updateHoverHighlight(shouldHighlight: boolean): void {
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

    const unlockedZone = this.dayState.unlockedZone;

    if (tile.type === 'STATION') {
      const station = this.mapRenderer.findStationAt(tx, ty);
      if (station) {
        const inRange = isWithinInteractionRange(
          this.playerX,
          this.playerY,
          station.x,
          station.y,
          station.width,
          station.height,
        );
        this.mapRenderer.setHighlightRect(
          station.x,
          station.y,
          station.width,
          station.height,
          inRange ? HIGHLIGHT_GOLD : HIGHLIGHT_OUT_OF_RANGE,
        );
        return;
      }
    }

    if (tile.type === 'PLOT' && tile.zoneId !== undefined) {
      const inRange = isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1);
      if (!inRange) {
        this.mapRenderer.setHighlightRect(tx, ty, 1, 1, HIGHLIGHT_OUT_OF_RANGE);
        return;
      }

      if (tile.zoneId > unlockedZone) {
        this.mapRenderer.setHighlightRect(tx, ty, 1, 1, HIGHLIGHT_LOCKED_GATE);
        return;
      }

      const grave = tile.plotId ? this.dayState.graves.get(tile.plotId) : undefined;
      if (grave) {
        this.mapRenderer.setHighlightRect(
          tx,
          ty,
          1,
          1,
          grave.consecrated ? HIGHLIGHT_CONSECRATED : HIGHLIGHT_OCCUPIED,
        );
        return;
      }

      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, HIGHLIGHT_GOLD);
      return;
    }

    if (tile.type === 'GATE' && tile.zoneId !== undefined && tile.zoneId > unlockedZone) {
      const inRange = isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1);
      this.mapRenderer.setHighlightRect(
        tx,
        ty,
        1,
        1,
        inRange ? HIGHLIGHT_LOCKED_GATE : HIGHLIGHT_OUT_OF_RANGE,
      );
      return;
    }

    if (tile.type === 'ALLEY' && (!tile.zoneId || tile.zoneId <= unlockedZone)) {
      const inRange = isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1);
      this.mapRenderer.setHighlightRect(
        tx,
        ty,
        1,
        1,
        inRange ? HIGHLIGHT_ALLEY : HIGHLIGHT_OUT_OF_RANGE,
      );
      return;
    }

    this.mapRenderer.clearHighlight();
  }

  private handleSquareInteract(worldX: number, worldY: number): void {
    const state = this.bridge.getState();
    if (
      this.simPaused ||
      state.screen !== 'playing' ||
      state.hud.phase !== 'day' ||
      state.activeDialog !== null
    ) {
      return;
    }

    const tx = Math.floor(worldX / TILE_SIZE);
    const ty = Math.floor(worldY / TILE_SIZE);
    const tile = getTileAt(this.map, tx, ty);
    if (
      !tile ||
      tile.type === 'VOID' ||
      tile.type === 'WALL' ||
      tile.type === 'CHAPEL_BUILDING' ||
      tile.type === 'CHAPEL_FLOOR'
    ) {
      return;
    }

    const unlockedZone = this.dayState.unlockedZone;

    if (tile.type === 'STATION') {
      const station = this.mapRenderer.findStationAt(tx, ty);
      if (!station) {
        return;
      }
      if (
        !isWithinInteractionRange(
          this.playerX,
          this.playerY,
          station.x,
          station.y,
          station.width,
          station.height,
        )
      ) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }
      this.openStationDialog(station);
      return;
    }

    if (tile.type === 'PLOT' && tile.zoneId !== undefined && tile.plotId !== undefined) {
      if (!isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1)) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }

      if (tile.zoneId > unlockedZone) {
        const remaining = countRemainingPlotsInZone(this.dayState.graves, unlockedZone);
        const currentZone = getZoneById(unlockedZone);
        const targetZone = getZoneById(tile.zoneId);
        this.mapRenderer.setHighlightRect(tx, ty, 1, 1, HIGHLIGHT_LOCKED_GATE);
        this.bridge.setDialog({
          kind: 'tilePicker',
          tileX: tx,
          tileY: ty,
          tileType: 'PLOT',
          zoneId: tile.zoneId,
          plotId: tile.plotId,
          title: `Locked Grave Plot — Zone ${tile.zoneId}`,
          subtitle: targetZone.name,
          actionMode: 'locked_gate',
          detailLines: [
            `Fill ${remaining} more plot${remaining === 1 ? '' : 's'} in Zone ${unlockedZone} (${currentZone.name}) to unlock ${targetZone.name}.`,
          ],
        });
        return;
      }

      const existingGrave = this.dayState.graves.get(tile.plotId);
      if (existingGrave) {
        const zone = getZoneById(existingGrave.zoneId);
        const tierConfig = PLOT_TIERS[existingGrave.plotTier];
        const zombieDef = ZOMBIE_ARCHETYPES[existingGrave.zombieArchetype];

        this.mapRenderer.setHighlightRect(
          tx,
          ty,
          1,
          1,
          existingGrave.consecrated ? HIGHLIGHT_CONSECRATED : HIGHLIGHT_OCCUPIED,
        );
        this.bridge.setDialog({
          kind: 'occupiedGrave',
          plotId: existingGrave.plotId,
          tileX: existingGrave.tileX,
          tileY: existingGrave.tileY,
          zoneId: existingGrave.zoneId,
          zoneName: `Zone ${zone.id}: ${zone.name}`,
          plotTier: existingGrave.plotTier,
          plotTierName: tierConfig.name,
          zombieArchetype: existingGrave.zombieArchetype,
          zombieName: zombieDef.name,
          consecrated: existingGrave.consecrated,
          faithCost: zone.consecrateFaithCost,
          faith: this.dayState.wallet.faith,
          relics: this.dayState.wallet.relics,
        });
        return;
      }

      // Empty unlocked plot -> 1-step direct Funeral Dialog
      const zone = getZoneById(tile.zoneId);
      const durationHours = getFuneralDurationHours(
        this.dayState.funeralToolLevel,
        this.dayState.equippedRareTool,
      );
      const canFitDaylight = canFitFuneralInDaylight(this.dayState.clockHours, durationHours);
      const nextClockHours = this.dayState.clockHours + durationHours;
      const { goldReward, faithReward } = calculateFuneralPayout(
        tile.zoneId,
        this.dayState.equippedRareTool,
      );
      const tiers: FuneralTierOption[] = PLOT_TIER_ORDER.map((tierId) => {
        const tierDef = PLOT_TIERS[tierId];
        return {
          tier: tierDef.tier,
          name: tierDef.name,
          goldCost: tierDef.goldCost,
          unlockZone: tierDef.unlockZone,
          hpWeakeningPct: Math.round(tierDef.hpWeakeningPct * 100),
          dmgWeakeningPct: Math.round(tierDef.dmgWeakeningPct * 100),
          isUnlocked: tierDef.unlockZone <= unlockedZone,
          canAfford: canAffordPlotTier(this.dayState.wallet.gold, tierDef.tier),
        };
      });

      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, HIGHLIGHT_GOLD);
      this.bridge.setDialog({
        kind: 'funeral',
        plotId: tile.plotId,
        tileX: tx,
        tileY: ty,
        zoneId: tile.zoneId,
        zoneName: `Zone ${zone.id}: ${zone.name}`,
        clockHours: this.dayState.clockHours,
        durationHours,
        nextClockHours,
        canFitDaylight,
        gold: this.dayState.wallet.gold,
        faith: this.dayState.wallet.faith,
        relics: this.dayState.wallet.relics,
        unlockedZone,
        goldReward,
        faithReward,
        tiers,
      });
      return;
    }

    if (tile.type === 'GATE' && tile.zoneId !== undefined && tile.zoneId > unlockedZone) {
      if (!isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1)) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }

      const remaining = countRemainingPlotsInZone(this.dayState.graves, unlockedZone);
      const currentZone = getZoneById(unlockedZone);
      const gateZone = getZoneById(tile.zoneId);

      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, HIGHLIGHT_LOCKED_GATE);
      this.bridge.setDialog({
        kind: 'tilePicker',
        tileX: tx,
        tileY: ty,
        tileType: 'GATE',
        zoneId: tile.zoneId,
        title: `Locked Gate — Zone ${tile.zoneId}`,
        subtitle: gateZone.name,
        actionMode: 'locked_gate',
        detailLines: [
          `Fill ${remaining} more plot${remaining === 1 ? '' : 's'} in Zone ${unlockedZone} (${currentZone.name}) to unlock ${gateZone.name}.`,
        ],
      });
      return;
    }

    if (tile.type === 'ALLEY' && (!tile.zoneId || tile.zoneId <= unlockedZone)) {
      if (!isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1)) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }

      this.mapRenderer.setHighlightRect(tx, ty, 1, 1, HIGHLIGHT_ALLEY);
      this.bridge.setDialog({
        kind: 'tilePicker',
        tileX: tx,
        tileY: ty,
        tileType: 'ALLEY',
        zoneId: tile.zoneId,
        title: tile.floorKind === 'dirt' ? 'Graveyard Earth Square' : 'Graveyard Path Square',
        subtitle: 'Valid square for Iron Spikes or Lantern Post placement.',
        actionMode: 'alley_defenses',
        spikesOwned: 0,
        lanternsOwned: 0,
      });
    }
  }

  private openStationDialog(station: StationPlacement): void {
    this.mapRenderer.setHighlightRect(
      station.x,
      station.y,
      station.width,
      station.height,
      HIGHLIGHT_GOLD,
    );

    if (station.id === 'chapel_bell') {
      const activeUnconsecrated = countActiveUnconsecratedGraves(this.dayState.graves);
      const ready = canStartNight(this.dayState.funeralsDoneToday, this.dayState.graves.size);
      this.bridge.setDialog({
        kind: 'tilePicker',
        tileX: station.x,
        tileY: station.y,
        tileType: 'STATION',
        stationId: station.id,
        title: station.name,
        subtitle: 'Ring the Chapel Bell to summon nightfall and face the risen dead.',
        actionMode: 'chapel_bell',
        canStartNight: ready,
        detailLines: [
          activeUnconsecrated === 0
            ? '0 active unconsecrated graves.'
            : `${activeUnconsecrated} unconsecrated grave${activeUnconsecrated === 1 ? '' : 's'} will rise at night.`,
        ],
      });
      return;
    }

    const preview = STATION_PREVIEW_COPY[station.id];
    this.bridge.setDialog({
      kind: 'tilePicker',
      tileX: station.x,
      tileY: station.y,
      tileType: 'STATION',
      stationId: station.id,
      title: station.name,
      subtitle: preview.subtitle,
      actionMode: 'station_preview',
      detailLines: preview.detailLines,
    });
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
        this.dayState = createInitialDayState();
        this.facing = 'down';
        this.mapRenderer.resetAllPlots();
        this.mapRenderer.updateUnlockedZone(this.dayState.unlockedZone);
        this.mapRenderer.clearHighlight();
        this.playerX = this.map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
        this.playerY = this.map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
        this.syncKeeperTransform();
        this.playKeeperAnim(false);
        this.lastAreaName = 'Chapel Courtyard';
        this.bridge.updateHud(createInitialHudSnapshot());
        this.syncHudFromDayState();
        this.bridge.setDialog(null);
        this.bridge.setPaused(false);
        this.bridge.setScreen('playing');
        this.syncPauseState();
        this.bridge.pushToast(
          'Explore the Courtyard & Zone 1: Old Parish Yard. Approach an empty grave plot to perform a funeral.',
          'gold',
        );
        break;

      case 'PERFORM_FUNERAL': {
        const tile = getTileAt(this.map, intent.tileX, intent.tileY);
        const plot = tile?.plotId ? this.plotsById.get(tile.plotId) : undefined;
        if (!plot) {
          this.bridge.pushToast('Selected square is not a valid grave plot.', 'danger');
          break;
        }

        const res = performFuneral(this.dayState, plot, {
          plotTier: intent.plotTier,
          useRelic: intent.useRelic,
        });
        if (!res.ok) {
          this.bridge.pushToast(res.reason, 'danger');
          break;
        }

        this.dayState = res.state;
        this.mapRenderer.updatePlotVisual(
          res.grave.plotId,
          res.grave.plotTier,
          res.grave.consecrated,
        );
        this.mapRenderer.clearHighlight();
        this.bridge.closeDialog();
        this.syncHudFromDayState();

        const relicNote = res.relicsSpent > 0 ? ' · Consecrated with 1 Relic' : '';
        this.bridge.pushToast(
          `Funeral complete! +${res.goldEarned} Gold, +${res.faithEarned} Faith${relicNote}`,
          'gold',
        );

        if (res.unlockedNewZone !== null) {
          this.mapRenderer.updateUnlockedZone(res.unlockedNewZone);
          this.bridge.pushToast(
            `Zone ${res.unlockedNewZone} Unlocked: ${getZoneById(res.unlockedNewZone).name}!`,
            'gold',
          );
        }

        if (res.duskNewlyReached) {
          this.bridge.pushToast(
            'Dusk reached — ring the Chapel Bell or press Begin Night when ready.',
            'info',
          );
        }
        break;
      }

      case 'CONSECRATE_GRAVE': {
        const tile = getTileAt(this.map, intent.tileX, intent.tileY);
        const plot = tile?.plotId ? this.plotsById.get(tile.plotId) : undefined;
        if (!plot) {
          this.bridge.pushToast('Selected square is not a valid grave plot.', 'danger');
          break;
        }

        const res = consecrateGrave(this.dayState, plot.plotId, intent.method);
        if (!res.ok) {
          this.bridge.pushToast(res.reason, 'danger');
          break;
        }

        this.dayState = res.state;
        this.mapRenderer.updatePlotVisual(res.grave.plotId, res.grave.plotTier, true);
        this.mapRenderer.clearHighlight();
        this.bridge.closeDialog();
        this.syncHudFromDayState();
        this.bridge.pushToast(
          'Grave consecrated! 0 zombies will rise from this plot.',
          'faith',
        );
        break;
      }

      case 'BEGIN_NIGHT': {
        if (!canStartNight(this.dayState.funeralsDoneToday, this.dayState.graves.size)) {
          this.bridge.pushToast(
            'Complete at least 1 funeral before beginning the night.',
            'danger',
          );
          break;
        }

        this.bridge.closeDialog();
        const active = countActiveUnconsecratedGraves(this.dayState.graves);
        this.bridge.pushToast(
          `Night Combat arrives in Milestone 4 — ${active} unconsecrated grave${active === 1 ? '' : 's'} would rise tonight.`,
          'info',
        );
        break;
      }

      case 'PLACE_DEFENSE':
        this.bridge.closeDialog();
        this.bridge.pushToast('Alley defense placement unlocks in Milestone 6.', 'info');
        break;

      case 'CLOSE_DIALOG':
        this.mapRenderer.clearHighlight();
        this.bridge.closeDialog();
        break;

      case 'RETURN_TO_TITLE':
        this.mapRenderer.clearHighlight();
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

      case 'USE_POTION':
        this.bridge.pushToast('Potions unlock with Night Combat in Milestone 4.', 'info');
        break;

      case 'USE_SKILL':
        this.bridge.pushToast('Active skills unlock at the Chapel Altar in Milestone 5.', 'info');
        break;

      case 'UPDATE_SETTINGS':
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

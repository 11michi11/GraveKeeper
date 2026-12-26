import Phaser from 'phaser';
import type { FuneralTierOption, GameBridge, GameIntent } from '../../bridge';
import { createInitialHudSnapshot } from '../../bridge';
import {
  createGraveyardMap,
  DEFENSES,
  getTileAt,
  getZoneById,
  KEEPER_BASE_STATS,
  PLOT_TIERS,
  RARE_ITEMS,
  SKILLS,
  TILE_SIZE,
  ZOMBIE_ARCHETYPES,
  type DefenseType,
  type FacingDirection,
  type GraveyardMapData,
  type PlotPlacement,
  type PlotTier,
  type PotionType,
  type RareItemId,
  type SkillId,
  type SkillSlotIndex,
  type InputState,
  type ShopAction,
  type GearAction,
  type StationPlacement,
} from '../../data';
import { InputManager } from '../../input';
import { KEEPER_HALF_H, KEEPER_HALF_W, moveWithTileCollision } from '../core/collision';
import {
  canFitFuneralInDaylight,
  canStartNight,
  getFuneralDurationHours,
  isWithinInteractionRange,
} from '../core/dayLoop';
import {
  getDefenseCount,
  getDefensePower,
  type DefenseWearResult,
} from '../core/defenses';
import { calculateFuneralPayout, canAffordPlotTier } from '../core/economy';
import {
  collectRareItem,
  drinkPotion,
  getMaxMana,
  getEquippedGun,
  resolveWeapon,
} from '../core/gear';
import {
  canPlaceDefenseAt,
  consecrateGrave,
  countActiveUnconsecratedGraves,
  countRemainingPlotsInZone,
  defenseTileKey,
  performFuneral,
  placeDefense,
} from '../core/graves';
import type { SkillCast } from '../core/aimedSkills';
import { getAutoZoom, getNextZoomLevel, loadZoomLevel, saveZoomLevel } from '../core/cameraZoom';
import { KEEPER_MUZZLE_HEIGHT_PX } from '../core/combat';
import { PerfRecorder } from '../core/perfLog';
import {
  collectStaticMapLightSources,
  createConsecratedGraveLightSource,
  createKeeperLanternSource,
  createLanternPostLightSource,
  createLightingState,
  resolveTargetLightingMood,
  stepLightingState,
  type LightingState,
  type WorldLightSource,
} from '../core/lighting';
import { getRareSpadePool, loadRecords } from '../core/loot';
import { applyShopAction } from '../core/shop';
import { applyGearAction } from '../core/loadout';
import { DayNightLightingRenderer } from '../map/DayNightLightingRenderer';
import { GraveyardRenderer } from '../map/GraveyardRenderer';
import { ZoneMistRenderer } from '../map/ZoneMistRenderer';
import { NightCombatManager } from '../systems/NightCombatManager';
import { syncHud } from './gameplay/hudSync';
import { NightFlow } from './gameplay/nightFlow';
import { KeeperView } from './gameplay/KeeperView';
import {
  createRunState,
  FACING_ANGLES,
  getMaxUnlockedZone,
  refreshUnlockedZones,
  resetRun,
} from './gameplay/runState';
import { SkillController } from './gameplay/SkillController';
import { TargetingController } from './gameplay/TargetingController';

const HIGHLIGHT_GOLD = 0xd9ae54;
const HIGHLIGHT_CONSECRATED = 0x85c7eb;
const HIGHLIGHT_OCCUPIED = 0xe08a4a;
const HIGHLIGHT_LOCKED_GATE = 0x9e2f38;
const HIGHLIGHT_ALLEY = 0x85c7eb;
const HIGHLIGHT_OUT_OF_RANGE = 0x6b7382;

const FPS_SAMPLE_INTERVAL_SEC = 0.25;
const FOLLOW_LERP = 0.14;
const FOLLOW_OFFSET_Y = 28;

const PLOT_TIER_ORDER: readonly PlotTier[] = [1, 2, 3, 4, 5];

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
  private mistRenderer!: ZoneMistRenderer;
  private lightingRenderer!: DayNightLightingRenderer;
  private nightCombat!: NightCombatManager;
  private inputManager!: InputManager;

  private keeperView!: KeeperView;
  private skills!: SkillController;
  private nightFlow!: NightFlow;
  private targeting!: TargetingController;
  private zoomLevel = loadZoomLevel();

  private readonly run = createRunState();
  private lightingState: LightingState = createLightingState('day');
  private activeBuildDefense: DefenseType | null = null;
  private readonly plotsById = new Map<string, PlotPlacement>();

  private readonly perf = new PerfRecorder(); // TEMPORARY QA

  private displayedFps = 60;
  private fpsUpdateAccumSec = 0;

  private simPaused = false;
  /** The field stands still: pause, dialog or targeting. */
  private frozen = false;
  /** Clock of the field's own effects; it stops while frozen. */
  private visualTimeMs = 0;
  /** Input of the last frame, for where a touch player starts to target. */
  private lastInput: InputState | null = null;
  /** Confirmed aimed skill; the next night frame hands it to the combat. */
  private aimedCast: SkillCast | null = null;
  private unsubscribeIntent: (() => void) | null = null;

  constructor() {
    super('GameplayScene');
  }

  create(): void {
    this.bridge = this.registry.get('bridge') as GameBridge;
    this.cameras.main.setBackgroundColor('#161e19');
    this.input.mouse?.disableContextMenu();

    const records = loadRecords();
    this.bridge.setRecords(records.bestNightsSurvived, this.bridge.getState().hasSavedRun);

    resetRun(this.run);
    this.lightingState = createLightingState('day');
    this.activeBuildDefense = null;
    this.displayedFps = 60;
    this.fpsUpdateAccumSec = 0;

    this.map = createGraveyardMap();
    this.plotsById.clear();
    for (const plot of this.map.plots) {
      this.plotsById.set(plot.plotId, plot);
    }

    const initialUnlockedZones = this.run.unlockedZones;
    this.mapRenderer = new GraveyardRenderer(this, this.map, this.run.day.unlockedZone);
    this.mapRenderer.updateUnlockedZones(initialUnlockedZones);
    this.mistRenderer = new ZoneMistRenderer(this, this.map, initialUnlockedZones);
    this.lightingRenderer = new DayNightLightingRenderer(this);
    this.connectPerfRecorder();
    this.nightCombat = new NightCombatManager(this, this.map);
    this.refreshStaticLightSources();
    this.refreshDynamicLightSources();

    this.run.keeper.x = this.map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
    this.run.keeper.y = this.map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;

    const { x, y } = this.run.keeper;
    this.keeperView = new KeeperView(this, this.map, this.bridge, x, y);
    this.skills = new SkillController(
      this.run,
      this.bridge,
      this.keeperView,
      () => this.syncHudFromState(),
      (skillId, level) => this.beginTargeting(skillId, level),
    );
    this.targeting = new TargetingController(this, this.map, this.run);

    const worldW = this.map.width * TILE_SIZE;
    const worldH = this.map.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(
      this.keeperView.sprite,
      true,
      FOLLOW_LERP,
      FOLLOW_LERP,
      0,
      FOLLOW_OFFSET_Y,
    );
    this.updateCameraZoom();

    this.mistRenderer.update(0, this.cameras.main, initialUnlockedZones);
    this.lightingRenderer.update(
      this.cameras.main,
      this.lightingState,
      createKeeperLanternSource(this.run.keeper.x, this.run.keeper.y),
    );
    this.mapRenderer.updateStructureOcclusion(this.run.keeper.x, this.run.keeper.y, 1);

    this.inputManager = new InputManager(this, {
      onSquareClickOrTap: (wx, wy) => this.handleSquareInteract(wx, wy),
      onInputModeChange: (mode) => this.bridge.updateHud({ inputMode: mode }),
      isBuildMode: () => this.activeBuildDefense !== null,
      onWheel: (deltaY, deltaMode) => this.handleWheelZoom(deltaY, deltaMode),
      onTargetPointer: (stage, pointer, isTouch) => {
        const action = this.targeting.handlePointer(stage, pointer, isTouch);
        if (action === 'confirm') {
          this.confirmTargeting();
        } else if (action === 'cancel') {
          this.cancelTargeting();
        }
      },
    });
    this.nightFlow = new NightFlow(
      this.run,
      this.bridge,
      this.nightCombat,
      this.inputManager,
      this.mapRenderer,
      this.keeperView,
      this.skills,
      {
        syncHud: () => this.syncHudFromState(),
        exitBuildMode: () => this.exitBuildMode(),
        applyDefenseWear: (wear) => this.applyDefenseWear(wear),
        clearAim: () => this.clearAim(),
      },
    );

    this.syncHudFromState();

    this.scale.on('resize', this.handleResize, this);
    this.input.keyboard?.on('keydown-ESC', this.handleEscapeKey, this);
    this.input.on('pointerdown', this.handleRightClickCancel, this);
    this.unsubscribeIntent = this.bridge.onIntent((intent) => this.handleIntent(intent));

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.input.keyboard?.off('keydown-ESC', this.handleEscapeKey, this);
      this.input.off('pointerdown', this.handleRightClickCancel, this);
      this.unsubscribeIntent?.();
      this.unsubscribeIntent = null;
      this.setFrozen(false); // the animation manager is shared by all scenes
      this.nightCombat.destroy();
      this.inputManager.destroy();
      this.mistRenderer.destroy();
      this.lightingRenderer.destroy();
    });
  }

  update(_time: number, delta: number): void {
    this.perf.measure('update', () => this.stepFrame(delta));
  }

  private stepFrame(delta: number): void {
    this.syncInputEnablement();

    const state = this.bridge.getState();
    const dt = Math.min(delta / 1000, 0.05);
    const effectiveUnlockedZones = this.run.unlockedZones;

    // Sample live FPS at 4 Hz with lightweight partial HUD updates.
    this.fpsUpdateAccumSec += dt;
    if (this.fpsUpdateAccumSec >= FPS_SAMPLE_INTERVAL_SEC) {
      this.fpsUpdateAccumSec %= FPS_SAMPLE_INTERVAL_SEC;
      const rawFps = Math.round(this.game.loop.actualFps || 60);
      if (rawFps !== this.displayedFps) {
        this.displayedFps = rawFps;
        this.bridge.updateHud({ fps: this.displayedFps });
      }
    }

    if (
      this.targeting.active &&
      (state.screen !== 'playing' || state.activeDialog !== null || this.run.phase !== 'night')
    ) {
      this.cancelTargeting();
    }
    this.setFrozen(
      state.screen === 'playing' &&
        (this.simPaused || state.activeDialog !== null || this.targeting.active),
    );
    if (!this.frozen) {
      this.visualTimeMs += delta;
    }
    // Zero while frozen: the layers are still redrawn when the camera or the screen size changes.
    const fieldDt = this.frozen ? 0 : dt;
    this.mapRenderer.updateLanternPulse(this.visualTimeMs);

    if (state.screen === 'playing') {
      this.perf.measure('mist', () =>
        this.mistRenderer.update(fieldDt, this.cameras.main, effectiveUnlockedZones),
      );
    }

    if (state.screen === 'playing') {
      const targetMood = resolveTargetLightingMood(
        this.run.phase,
        this.run.day.clockHours,
        this.run.devLighting,
      );
      this.lightingState = stepLightingState(this.lightingState, targetMood, fieldDt);
      this.lightingRenderer.setEffectSources(this.nightCombat.skillLights);
      this.perf.measure('lighting', () =>
        this.lightingRenderer.update(
          this.cameras.main,
          this.lightingState,
          createKeeperLanternSource(this.run.keeper.x, this.run.keeper.y),
        ),
      );
    }

    this.mapRenderer.updateStructureOcclusion(this.run.keeper.x, this.run.keeper.y, fieldDt);

    if (this.simPaused || state.screen !== 'playing' || state.activeDialog !== null) {
      this.keeperView.clearOverlays();
      this.mapRenderer.clearBuildPreview();
      // While targeting the Keeper keeps the pose of the frozen moment.
      if (!this.targeting.active) {
        this.keeperView.playAnim(this.run.keeper.facing, false);
      }
      this.inputManager.flushKeyPresses();
      return;
    }

    if (this.targeting.active) {
      this.stepTargeting();
      return;
    }

    const input = this.inputManager.sample(
      this.run.keeper.x,
      this.run.keeper.y - KEEPER_MUZZLE_HEIGHT_PX,
    );

    // Daytime Build Mode desktop hotkeys: 1 = Iron Spikes, 2 = Lantern Post.
    if (this.run.phase === 'day') {
      if (input.skillTriggers[0]) {
        this.selectBuildDefense('iron_spikes');
      } else if (input.skillTriggers[1]) {
        this.selectBuildDefense('lantern_post');
      }
    }

    this.lastInput = input;
    const skillAttack = this.run.phase === 'night' ? this.skills.step(dt, input) : null;
    // An aimed skill was pressed: nothing else happens in this frame.
    if (this.targeting.active) {
      this.setFrozen(true);
      this.stepTargeting();
      return;
    }
    const { dash, speedMult } = this.skills.movement();
    const isRolling = dash.remainingSec > 0;
    const walkSpeedPx = KEEPER_BASE_STATS.moveSpeedPx * speedMult;
    const rollSec = Math.min(dt, dash.remainingSec);
    const dx = isRolling ? dash.vx * rollSec : input.move.x * walkSpeedPx * dt;
    const dy = isRolling ? dash.vy * rollSec : input.move.y * walkSpeedPx * dt;
    const isMoving = dx !== 0 || dy !== 0;

    if (isMoving) {
      // Zombies block the walk; Evade Roll passes through them.
      const next = isRolling
        ? moveWithTileCollision(
            this.map,
            this.run.keeper.x,
            this.run.keeper.y,
            dx,
            dy,
            KEEPER_HALF_W,
            KEEPER_HALF_H,
            this.run.day.unlockedZone,
            effectiveUnlockedZones,
          )
        : this.nightCombat.moveKeeper(
            this.run.keeper.x,
            this.run.keeper.y,
            dx,
            dy,
            this.run.day.unlockedZone,
            effectiveUnlockedZones,
          );
      this.run.keeper.x = next.x;
      this.run.keeper.y = next.y;
      this.keeperView.updateAreaName(this.run.keeper.x, this.run.keeper.y);
    }

    let aimAngleOverride: number | null = null;
    const gun = getEquippedGun(this.run.day);
    const weapon = resolveWeapon(gun.weaponId);
    const gunContext = {
      dtSec: dt,
      playerX: this.run.keeper.x,
      playerY: this.run.keeper.y,
      input,
      unlockedZone: this.run.day.unlockedZone,
      unlockedZones: effectiveUnlockedZones,
      rareSpadePool: getRareSpadePool(this.run.day, this.run.day.unlockedZone),
      equippedFirearmId: weapon.firearmId,
      equippedRareFirearm: weapon.rareId,
      firearmLevel: gun.level,
      isRolling,
    };
    if (this.run.phase === 'night') {
      if (input.potionTriggers.hp) {
        this.usePotion('hp');
      }
      if (input.potionTriggers.mana) {
        this.usePotion('mana');
      }
      const { aimedCast } = this;
      this.aimedCast = null;
      const combatResult = this.perf.measure('combat', () =>
        this.nightCombat.update({
          ...gunContext,
          placedDefenses: this.run.day.placedDefenses,
          skillAttack,
          aimedCast,
          facingAngleRad: FACING_ANGLES[this.run.keeper.facing],
          wardStrength: this.skills.wardStrength(),
          camera: this.cameras.main,
          screenShakeEnabled: state.settings.screenShakeEnabled,
        }),
      );

      if (combatResult.isFiring && combatResult.aimAngleRad !== null) {
        aimAngleOverride = combatResult.aimAngleRad;
      }

      if (this.nightFlow.applyTick(combatResult, this.visualTimeMs) !== 'alive') {
        return;
      }
    } else {
      this.keeperView.setHurt(0, 0);
      const shot = this.perf.measure('combat', () => this.nightCombat.updateDay(gunContext));
      if (shot.isFiring) {
        aimAngleOverride = shot.aimAngleRad;
      }
    }

    if (aimAngleOverride !== null) {
      this.run.keeper.facing = resolveFacingDirection(
        Math.cos(aimAngleOverride),
        Math.sin(aimAngleOverride),
        this.run.keeper.facing,
      );
    } else if (isMoving) {
      this.run.keeper.facing = resolveFacingDirection(
        dx / dt,
        dy / dt,
        this.run.keeper.facing,
      );
    } else if (input.hasAimInput) {
      this.run.keeper.facing = resolveFacingDirection(
        input.aim.x,
        input.aim.y,
        this.run.keeper.facing,
      );
    }

    this.keeperView.sync(this.run.keeper.x, this.run.keeper.y);
    this.keeperView.playAnim(this.run.keeper.facing, isMoving);

    this.keeperView.drawAim(
      this.run.keeper.x,
      this.run.keeper.y,
      input.hasAimInput ? input.aim : null,
      this.run.phase === 'night',
    );
    this.updateHoverOrBuildPreview(this.run.phase === 'day' && input.inputMode === 'desktop');
    this.keeperView.drawSticks(this.inputManager.getStickVisuals());
  }

  private setFrozen(frozen: boolean): void {
    if (frozen === this.frozen) {
      return;
    }
    this.frozen = frozen;
    if (frozen) {
      this.anims.pauseAll();
      this.tweens.pauseAll();
      this.cameras.main.shakeEffect.reset();
    } else {
      this.anims.resumeAll();
      this.tweens.resumeAll();
    }
  }

  private beginTargeting(skillId: SkillId, level: number): void {
    this.inputManager.adoptPointerMode();
    const isTouch = this.bridge.getState().hud.inputMode === 'touch';
    const aim = this.lastInput?.hasAimInput ? this.lastInput.aim : null;
    const point =
      this.targeting.point ??
      (isTouch
        ? this.targeting.touchStartPoint(skillId, aim)
        : (this.inputManager.getPointerWorldPosition() ??
          this.targeting.touchStartPoint(skillId, aim)));
    this.targeting.begin(skillId, level, point);
    if (isTouch) {
      this.targeting.moveTo(point.x, point.y, this.cameras.main.worldView);
    }
    this.inputManager.setTargeting(true);
    // The camera holds still, so nothing drifts under the target.
    this.cameras.main.setLerp(0, 0);
    this.syncHudFromState();
  }

  /** A frame in which only the target moves. */
  private stepTargeting(): void {
    const input = this.inputManager.sample(this.run.keeper.x, this.run.keeper.y);
    const pressedByKey = input.skillTriggers.indexOf(true);
    const clicked = this.skills.takePress();
    const slot = pressedByKey >= 0 ? (pressedByKey as SkillSlotIndex) : clicked;
    if (slot !== null) {
      const skillId = this.run.day.skillLoadout[slot];
      if (skillId === this.targeting.skillId) {
        this.cancelTargeting();
        return;
      }
      // Another ready aimed skill takes over; anything else does nothing.
      if (skillId && SKILLS[skillId].targeting !== 'instant' && this.skills.isReady(skillId)) {
        this.beginTargeting(skillId, this.run.day.skillLevels[skillId] ?? 1);
      }
    }
    if (this.bridge.getState().hud.inputMode === 'desktop') {
      const pointer = this.inputManager.getPointerWorldPosition();
      if (pointer) {
        this.targeting.moveTo(pointer.x, pointer.y);
      }
    }
    this.keeperView.clearOverlays();
    this.targeting.draw();
  }

  private confirmTargeting(): void {
    const cast = this.targeting.confirm();
    if (!cast) {
      return;
    }
    this.aimedCast = cast;
    this.endTargeting();
    this.skills.pay(cast.skillId, cast.level);
    this.setFrozen(false);
  }

  private cancelTargeting(): void {
    if (!this.targeting.active) {
      return;
    }
    this.targeting.cancel();
    this.endTargeting();
    this.syncHudFromState();
  }

  private endTargeting(): void {
    this.inputManager.setTargeting(false);
    this.cameras.main.setLerp(FOLLOW_LERP, FOLLOW_LERP);
  }

  private clearAim(): void {
    this.cancelTargeting();
    this.aimedCast = null;
  }

  private refreshStaticLightSources(): void {
    const sources = collectStaticMapLightSources(this.map, this.run.unlockedZones);
    this.lightingRenderer.setStaticLightSources(sources);
  }

  private refreshDynamicLightSources(): void {
    const sources: WorldLightSource[] = [];

    for (const grave of this.run.day.graves.values()) {
      if (grave.consecrated) {
        const plot = this.plotsById.get(grave.plotId);
        sources.push(
          createConsecratedGraveLightSource(
            grave.plotId,
            grave.tileX + ((plot?.width ?? 1) - 1) / 2,
            grave.tileY + ((plot?.height ?? 1) - 1) / 2,
          ),
        );
      }
    }

    for (const defense of this.run.day.placedDefenses.values()) {
      if (defense.type === 'lantern_post') {
        sources.push(
          createLanternPostLightSource(
            defense.key,
            defense.tileX,
            defense.tileY,
            getDefensePower('lantern_post', defense.level) / TILE_SIZE,
          ),
        );
      }
    }

    this.lightingRenderer.setDynamicLightSources(sources);
  }

  private syncHudFromState(): void {
    syncHud(
      this.bridge,
      this.run,
      this.skills,
      this.activeBuildDefense,
      this.displayedFps,
      this.targeting.skillId,
    );
  }

  private usePotion(type: PotionType): void {
    if (this.run.phase !== 'night' || this.simPaused || this.targeting.active) {
      return;
    }
    const isHp = type === 'hp';
    const drunk = drinkPotion(
      this.run.day,
      type,
      isHp ? this.run.keeper.hp : this.run.keeper.mana,
      isHp ? KEEPER_BASE_STATS.baseHp : getMaxMana(this.run.day),
    );
    if (!drunk) {
      return;
    }
    this.run.day = drunk.gear;
    if (isHp) {
      this.run.keeper.hp = drunk.value;
    } else {
      this.run.keeper.mana = drunk.value;
    }
    this.syncHudFromState();
  }

  /** Stores worn defenses and removes the broken ones from the map. */
  private applyDefenseWear({ state, destroyedKeys }: DefenseWearResult): void {
    this.run.day = state;
    if (destroyedKeys.length === 0) {
      return;
    }
    for (const key of destroyedKeys) {
      this.mapRenderer.removePlacedDefense(key);
    }
    this.refreshDynamicLightSources();
  }

  private handleShopAction(action: ShopAction): void {
    const dialog = this.bridge.getState().activeDialog;
    if (this.run.phase !== 'day' || dialog?.kind !== 'station') {
      return;
    }
    const result = applyShopAction(this.run.day, action, dialog.unlockedZone);
    if (!result.ok) {
      this.bridge.pushToast(result.reason, 'danger');
      return;
    }
    this.run.day = result.state;
    this.run.keeper.mana = getMaxMana(this.run.day);
    this.refreshDynamicLightSources();
    this.syncHudFromState();
    // The open dialog shows the result, so success needs no toast.
    this.bridge.setDialog({ ...dialog, run: this.run.day });
  }

  /** Opens the Keeper Screen. At night this pauses the fight, like every dialog. */
  private openPlayerScreen(): void {
    const { screen, activeDialog } = this.bridge.getState();
    if (screen !== 'playing' || this.simPaused || activeDialog !== null) {
      return;
    }
    this.cancelTargeting();
    this.exitBuildMode();
    this.run.day = { ...this.run.day, hasUnseenGear: false };
    this.syncHudFromState();
    this.bridge.setDialog({
      kind: 'player',
      run: this.run.day,
      unlockedZone: getMaxUnlockedZone(this.run),
      canChange: this.run.phase === 'day',
    });
  }

  private handleGearAction(action: GearAction): void {
    const dialog = this.bridge.getState().activeDialog;
    if (this.run.phase !== 'day' || dialog?.kind !== 'player') {
      return;
    }
    const next = applyGearAction(this.run.day, action);
    if (next === null) {
      return;
    }
    this.run.day = next;
    this.syncHudFromState();
    this.bridge.setDialog({ ...dialog, run: this.run.day });
  }

  private exitBuildMode(): void {
    if (this.activeBuildDefense === null) {
      this.mapRenderer.clearBuildPreview();
      return;
    }
    this.activeBuildDefense = null;
    this.mapRenderer.clearBuildPreview();
    this.syncHudFromState();
  }

  private selectBuildDefense(defenseType: DefenseType | null): void {
    if (this.run.phase !== 'day') {
      return;
    }

    if (defenseType === null || defenseType === this.activeBuildDefense) {
      this.exitBuildMode();
      return;
    }

    if (getDefenseCount(this.run.day.defenseInventory, defenseType) <= 0) {
      this.bridge.pushToast(`No ${DEFENSES[defenseType].name} in inventory.`, 'info');
      return;
    }

    this.activeBuildDefense = defenseType;
    this.mapRenderer.clearHighlight();
    if (this.bridge.getState().activeDialog !== null) {
      this.bridge.setDialog(null);
    }
    this.syncHudFromState();
  }

  private handleEscapeKey(): void {
    if (this.activeBuildDefense !== null) {
      this.exitBuildMode();
    }
  }

  private handleRightClickCancel(pointer: Phaser.Input.Pointer): void {
    if (pointer.rightButtonDown() && this.activeBuildDefense !== null) {
      this.exitBuildMode();
    }
  }

  private updateHoverOrBuildPreview(shouldShowPointer: boolean): void {
    if (!shouldShowPointer) {
      this.mapRenderer.clearHighlight();
      this.mapRenderer.clearBuildPreview();
      return;
    }

    const ptr = this.inputManager.getPointerWorldPosition();
    if (!ptr) {
      this.mapRenderer.clearHighlight();
      this.mapRenderer.clearBuildPreview();
      return;
    }

    const tx = Math.floor(ptr.x / TILE_SIZE);
    const ty = Math.floor(ptr.y / TILE_SIZE);
    const tile = getTileAt(this.map, tx, ty);
    if (!tile) {
      this.mapRenderer.clearHighlight();
      this.mapRenderer.clearBuildPreview();
      return;
    }

    const unlockedZones = this.run.unlockedZones;

    // Build Mode ghost preview overrides normal hover ring.
    if (this.activeBuildDefense !== null) {
      this.mapRenderer.clearHighlight();
      const inRange = isWithinInteractionRange(this.run.keeper.x, this.run.keeper.y, tx, ty, 1, 1);
      const canPlace = canPlaceDefenseAt(
        this.run.day,
        this.map,
        tx,
        ty,
        this.activeBuildDefense,
        unlockedZones,
      ).ok;
      this.mapRenderer.setBuildPreview(tx, ty, this.activeBuildDefense, inRange && canPlace);
      return;
    }

    this.mapRenderer.clearBuildPreview();

    if (tile.stationId !== undefined) {
      const station = this.mapRenderer.findStationAt(tx, ty);
      if (station) {
        const inRange = isWithinInteractionRange(
          this.run.keeper.x,
          this.run.keeper.y,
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

    if (tile.type === 'PLOT' && tile.zoneId !== undefined && tile.plotId !== undefined) {
      const { x: px, y: py, width: pw, height: ph } = this.plotsById.get(tile.plotId)!;
      const inRange = isWithinInteractionRange(this.run.keeper.x, this.run.keeper.y, px, py, pw, ph);
      if (!inRange) {
        this.mapRenderer.setHighlightRect(px, py, pw, ph, HIGHLIGHT_OUT_OF_RANGE);
        return;
      }

      if (!unlockedZones.has(tile.zoneId)) {
        this.mapRenderer.setHighlightRect(px, py, pw, ph, HIGHLIGHT_LOCKED_GATE);
        return;
      }

      const grave = tile.plotId ? this.run.day.graves.get(tile.plotId) : undefined;
      if (grave) {
        this.mapRenderer.setHighlightRect(
          px,
          py,
          pw,
          ph,
          grave.consecrated ? HIGHLIGHT_CONSECRATED : HIGHLIGHT_OCCUPIED,
        );
        return;
      }

      this.mapRenderer.setHighlightRect(px, py, pw, ph, HIGHLIGHT_GOLD);
      return;
    }

    if (tile.type === 'GATE' && tile.zoneId !== undefined && !unlockedZones.has(tile.zoneId)) {
      const inRange = isWithinInteractionRange(this.run.keeper.x, this.run.keeper.y, tx, ty, 1, 1);
      this.mapRenderer.setHighlightRect(
        tx,
        ty,
        1,
        1,
        inRange ? HIGHLIGHT_LOCKED_GATE : HIGHLIGHT_OUT_OF_RANGE,
      );
      return;
    }

    // Outside Build Mode, highlight ALLEY only when it holds a placed defense (clicking shows durability).
    if (tile.type === 'ALLEY' && this.run.day.placedDefenses.has(defenseTileKey(tx, ty))) {
      const inRange = isWithinInteractionRange(this.run.keeper.x, this.run.keeper.y, tx, ty, 1, 1);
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
      this.run.phase !== 'day' ||
      state.activeDialog !== null
    ) {
      return;
    }

    const tx = Math.floor(worldX / TILE_SIZE);
    const ty = Math.floor(worldY / TILE_SIZE);
    const tile = getTileAt(this.map, tx, ty);
    const unlockedZones = this.run.unlockedZones;

    // Build Mode single-placement flow (with immediate auto-exit on success).
    if (this.activeBuildDefense !== null) {
      const defenseType = this.activeBuildDefense;
      const defName = DEFENSES[defenseType].name;

      if (!isWithinInteractionRange(this.run.keeper.x, this.run.keeper.y, tx, ty, 1, 1)) {
        this.bridge.pushToast(`Move closer to place ${defName}.`, 'info');
        return;
      }

      const check = canPlaceDefenseAt(
        this.run.day,
        this.map,
        tx,
        ty,
        defenseType,
        unlockedZones,
      );
      if (!check.ok) {
        const message =
          !tile || tile.type !== 'ALLEY'
            ? 'Only on empty alley squares'
            : check.reason;
        this.bridge.pushToast(message, 'info');
        return;
      }

      const res = placeDefense(
        this.run.day,
        this.map,
        tx,
        ty,
        defenseType,
        unlockedZones,
      );
      if (!res.ok) {
        this.bridge.pushToast(res.reason, 'danger');
        return;
      }

      this.run.day = res.state;
      this.mapRenderer.setPlacedDefense(res.defense);
      if (defenseType === 'lantern_post') {
        this.refreshDynamicLightSources();
      }
      this.exitBuildMode();
      return;
    }

    if (
      !tile ||
      tile.type === 'VOID' ||
      tile.type === 'WALL' ||
      tile.type === 'CHAPEL_BUILDING' ||
      (tile.type === 'CHAPEL_FLOOR' && tile.stationId === undefined)
    ) {
      return;
    }

    const effectiveUnlockedZone = getMaxUnlockedZone(this.run);

    if (tile.stationId !== undefined) {
      const station = this.mapRenderer.findStationAt(tx, ty);
      if (!station) {
        return;
      }
      if (
        !isWithinInteractionRange(
          this.run.keeper.x,
          this.run.keeper.y,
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
      const { x: px, y: py, width: pw, height: ph } = this.plotsById.get(tile.plotId)!;
      if (!isWithinInteractionRange(this.run.keeper.x, this.run.keeper.y, px, py, pw, ph)) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }

      if (!unlockedZones.has(tile.zoneId)) {
        const remaining = countRemainingPlotsInZone(
          this.run.day.graves,
          this.run.day.unlockedZone,
        );
        const currentZone = getZoneById(this.run.day.unlockedZone);
        const targetZone = getZoneById(tile.zoneId);
        this.mapRenderer.setHighlightRect(px, py, pw, ph, HIGHLIGHT_LOCKED_GATE);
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
            `Fill ${remaining} more plot${remaining === 1 ? '' : 's'} in Zone ${this.run.day.unlockedZone} (${currentZone.name}) to unlock ${targetZone.name}.`,
          ],
        });
        return;
      }

      const existingGrave = this.run.day.graves.get(tile.plotId);
      if (existingGrave) {
        const zone = getZoneById(existingGrave.zoneId);
        const tierConfig = PLOT_TIERS[existingGrave.plotTier];
        const zombieDef = ZOMBIE_ARCHETYPES[existingGrave.zombieArchetype];

        this.mapRenderer.setHighlightRect(
          px,
          py,
          pw,
          ph,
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
          faith: this.run.day.wallet.faith,
          relics: this.run.day.wallet.relics,
        });
        return;
      }

      // Empty unlocked plot -> 1-step direct Funeral Dialog (5 Plot Tiers + 3-way consecration).
      const zone = getZoneById(tile.zoneId);
      const durationHours = getFuneralDurationHours(
        this.run.day.funeralToolLevel,
        this.run.day.equippedRareTool,
      );
      const canFitDaylight = canFitFuneralInDaylight(this.run.day.clockHours, durationHours);
      const nextClockHours = this.run.day.clockHours + durationHours;
      const { goldReward, faithReward } = calculateFuneralPayout(
        tile.zoneId,
        this.run.day.equippedRareTool,
      );
      const tiers: FuneralTierOption[] = PLOT_TIER_ORDER.map((tierId) => {
        const tierDef = PLOT_TIERS[tierId];
        return {
          tier: tierDef.tier,
          name: tierDef.name,
          goldCost: tierDef.goldCost,
          unlockZone: tierDef.unlockZone,
          weakeningLabel: tierDef.weakeningLabel,
          isUnlocked: tierDef.unlockZone <= effectiveUnlockedZone,
          canAfford: canAffordPlotTier(this.run.day.wallet.gold, tierDef.tier),
        };
      });

      this.mapRenderer.setHighlightRect(px, py, pw, ph, HIGHLIGHT_GOLD);
      this.bridge.setDialog({
        kind: 'funeral',
        plotId: tile.plotId,
        tileX: tx,
        tileY: ty,
        zoneId: tile.zoneId,
        zoneName: `Zone ${zone.id}: ${zone.name}`,
        clockHours: this.run.day.clockHours,
        durationHours,
        nextClockHours,
        canFitDaylight,
        gold: this.run.day.wallet.gold,
        faith: this.run.day.wallet.faith,
        relics: this.run.day.wallet.relics,
        consecrateFaithCost: zone.consecrateFaithCost,
        unlockedZone: effectiveUnlockedZone,
        goldReward,
        faithReward,
        tiers,
      });
      return;
    }

    if (tile.type === 'GATE' && tile.zoneId !== undefined && !unlockedZones.has(tile.zoneId)) {
      if (!isWithinInteractionRange(this.run.keeper.x, this.run.keeper.y, tx, ty, 1, 1)) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }

      const remaining = countRemainingPlotsInZone(
        this.run.day.graves,
        this.run.day.unlockedZone,
      );
      const currentZone = getZoneById(this.run.day.unlockedZone);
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
          `Fill ${remaining} more plot${remaining === 1 ? '' : 's'} in Zone ${this.run.day.unlockedZone} (${currentZone.name}) to unlock ${gateZone.name}.`,
        ],
      });
      return;
    }

    // Outside Build Mode: empty ALLEY opens NO dialog; occupied defense shows durability toast.
    if (tile.type === 'ALLEY') {
      const placed = this.run.day.placedDefenses.get(defenseTileKey(tx, ty));
      if (placed) {
        const defName = DEFENSES[placed.type].name;
        this.bridge.pushToast(
          `${defName} — Durability ${placed.durability}/${placed.maxDurability}`,
          'info',
        );
      }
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
      const activeUnconsecrated = countActiveUnconsecratedGraves(this.run.day.graves);
      const ready = canStartNight(this.run.day.funeralsDoneToday, this.run.day.graves.size);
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

    this.bridge.setDialog({
      kind: 'station',
      stationId: station.id,
      title: station.name,
      run: this.run.day,
      unlockedZone: getMaxUnlockedZone(this.run),
    });
  }

  // TEMPORARY QA: performance recorder
  private connectPerfRecorder(): void {
    let drawStart: (() => void) | null = null;
    const onFrameStart = (): void =>
      this.perf.nextFrame({
        phase: this.run.phase,
        area: this.bridge.getState().hud.currentAreaName,
        zombies: this.run.zombiesRemaining,
      });
    const onDrawStart = (): void => {
      drawStart = this.perf.begin('draw');
    };
    const onDrawEnd = (): void => drawStart?.();

    this.game.events.on(Phaser.Core.Events.PRE_STEP, onFrameStart);
    this.game.events.on(Phaser.Core.Events.PRE_RENDER, onDrawStart);
    this.game.events.on(Phaser.Core.Events.POST_RENDER, onDrawEnd);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(Phaser.Core.Events.PRE_STEP, onFrameStart);
      this.game.events.off(Phaser.Core.Events.PRE_RENDER, onDrawStart);
      this.game.events.off(Phaser.Core.Events.POST_RENDER, onDrawEnd);
    });
  }

  private togglePerfRecording(): void {
    if (!this.perf.isRecording) {
      this.perf.start();
      this.bridge.updateHud({ devPerfRecording: true, devPerfReport: null });
      return;
    }
    const { renderer } = this;
    let gpu = 'none (no WebGL)';
    if (renderer.type === Phaser.WEBGL) {
      const { gl } = renderer as Phaser.Renderer.WebGL.WebGLRenderer;
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      gpu = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    }
    const unlocked = this.run.unlockedZones;
    const locked = ([2, 3, 4, 5] as const).filter((zoneId) => !unlocked.has(zoneId));
    const report = this.perf.stop([
      `Screen: ${this.scale.width}x${this.scale.height}, pixel ratio ${window.devicePixelRatio}, zoom ${this.cameras.main.zoom}`,
      `Graphics: ${gpu}`,
      `Browser: ${navigator.userAgent}`,
      `Locked zones: ${locked.join(', ') || 'none'}`,
    ]);
    this.bridge.updateHud({ devPerfRecording: false, devPerfReport: report });
  }

  private handleResize(): void {
    this.refreshView();
  }

  private handleWheelZoom(deltaY: number, deltaMode: number): void {
    const level = getNextZoomLevel(this.zoomLevel, deltaY, deltaMode);
    if (level === this.zoomLevel) {
      return;
    }
    this.zoomLevel = level;
    saveZoomLevel(level);
    this.refreshView();
    // A touch target stays on the screen; a mouse target follows the cursor by itself.
    const { point } = this.targeting;
    if (point && this.bridge.getState().hud.inputMode === 'touch') {
      this.targeting.moveTo(point.x, point.y, this.cameras.main.worldView);
    }
  }

  private refreshView(): void {
    this.updateCameraZoom();
    const camera = this.cameras.main;
    // The held camera has to be put back on the Keeper by hand.
    if (this.targeting.active) {
      const { x, y } = this.keeperView.sprite;
      camera.centerOn(x, y - FOLLOW_OFFSET_Y);
    }
    // Lights, mist and the pointer read the view before the next render.
    camera.preRender();
  }

  private updateCameraZoom(): void {
    const { width, height } = this.scale;
    this.cameras.main.setZoom(getAutoZoom(width, height) * this.zoomLevel);
  }

  private syncInputEnablement(): void {
    const state = this.bridge.getState();
    const active =
      state.screen === 'playing' && !this.simPaused && state.activeDialog === null;
    this.inputManager.setEnabled(active);
    this.inputManager.setPhase(this.run.phase);
  }

  private handleIntent(intent: GameIntent): void {
    switch (intent.type) {
      case 'START_NEW_RUN': {
        this.bridge.clearToasts();
        this.clearAim();
        this.nightCombat.reset();
        this.skills.reset();
        resetRun(this.run);
        this.lightingState = createLightingState('day');
        this.activeBuildDefense = null;
        this.keeperView.setHurt(0, 0);
        this.inputManager.setPhase('day');

        const unlockedZones = this.run.unlockedZones;
        this.mapRenderer.resetAllPlots();
        this.mapRenderer.resetPlacedDefenses();
        this.mapRenderer.updateUnlockedZones(unlockedZones);
        this.mapRenderer.clearHighlight();
        this.mapRenderer.clearBuildPreview();
        this.mistRenderer.reset(unlockedZones);
        this.refreshStaticLightSources();
        this.refreshDynamicLightSources();

        this.run.keeper.x = this.map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
        this.run.keeper.y = this.map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
        this.keeperView.sync(this.run.keeper.x, this.run.keeper.y);
        this.keeperView.playAnim(this.run.keeper.facing, false);
        this.mapRenderer.updateStructureOcclusion(this.run.keeper.x, this.run.keeper.y, 1);
        this.keeperView.resetAreaName();
        this.bridge.updateHud(createInitialHudSnapshot());
        this.syncHudFromState();
        this.bridge.setDialog(null);
        this.bridge.setPaused(false);
        this.bridge.setScreen('playing');
        this.syncPauseState();
        this.bridge.pushToast(
          'Walk to an empty grave to hold a funeral',
          'gold',
        );
        break;
      }

      case 'PERFORM_FUNERAL': {
        if (this.run.phase !== 'day') {
          break;
        }
        const tile = getTileAt(this.map, intent.tileX, intent.tileY);
        const plot = tile?.plotId ? this.plotsById.get(tile.plotId) : undefined;
        if (!plot) {
          this.bridge.pushToast('Selected square is not a valid grave plot.', 'danger');
          break;
        }

        const res = performFuneral(this.run.day, plot, {
          plotTier: intent.plotTier,
          consecrationMethod: intent.consecrationMethod,
          effectiveUnlockedZone: getMaxUnlockedZone(this.run),
        });
        if (!res.ok) {
          this.bridge.pushToast(res.reason, 'danger');
          break;
        }

        this.run.day = res.state;
        refreshUnlockedZones(this.run);
        this.run.stats.totalFunerals += 1;
        if (res.grave.consecrated) {
          this.run.stats.gravesConsecrated += 1;
        }
        this.mapRenderer.updatePlotVisual(
          res.grave.plotId,
          res.grave.plotTier,
          res.grave.consecrated,
        );
        this.refreshDynamicLightSources();
        this.mapRenderer.clearHighlight();
        this.bridge.closeDialog();
        this.syncHudFromState();

        this.bridge.pushToast(
          `Funeral: +${res.goldEarned} Gold, +${res.faithEarned} Faith`,
          'gold',
        );

        if (res.unlockedNewZone !== null) {
          this.mapRenderer.updateUnlockedZones(this.run.unlockedZones);
          this.refreshStaticLightSources();
          this.bridge.pushToast(
            `Zone ${res.unlockedNewZone} unlocked: ${getZoneById(res.unlockedNewZone).name}!`,
            'gold',
          );
        }

        if (res.duskNewlyReached) {
          this.bridge.pushToast(
            'Dusk: ring the Chapel Bell when ready',
            'info',
          );
        }
        break;
      }

      case 'CONSECRATE_GRAVE': {
        if (this.run.phase !== 'day') {
          break;
        }
        const tile = getTileAt(this.map, intent.tileX, intent.tileY);
        const plot = tile?.plotId ? this.plotsById.get(tile.plotId) : undefined;
        if (!plot) {
          this.bridge.pushToast('Selected square is not a valid grave plot.', 'danger');
          break;
        }

        const res = consecrateGrave(this.run.day, plot.plotId, intent.method);
        if (!res.ok) {
          this.bridge.pushToast(res.reason, 'danger');
          break;
        }

        this.run.day = res.state;
        this.run.stats.gravesConsecrated += 1;
        this.mapRenderer.updatePlotVisual(res.grave.plotId, res.grave.plotTier, true);
        this.refreshDynamicLightSources();
        this.mapRenderer.clearHighlight();
        this.bridge.closeDialog();
        this.syncHudFromState();
        break;
      }

      case 'SHOP_ACTION':
        this.handleShopAction(intent.action);
        break;

      case 'OPEN_PLAYER_SCREEN':
        this.openPlayerScreen();
        break;

      case 'GEAR_ACTION':
        this.handleGearAction(intent.action);
        break;

      // TEMPORARY QA: money and rare items for testing the shops
      case 'DEV_GIVE': {
        if (intent.gift === 'riches') {
          const { gold, faith, relics } = this.run.day.wallet;
          this.run.day = {
            ...this.run.day,
            wallet: { gold: gold + 1000, faith: faith + 500, relics: relics + 5 },
          };
        } else {
          for (const itemId of Object.keys(RARE_ITEMS) as RareItemId[]) {
            this.run.day = collectRareItem(this.run.day, itemId);
          }
        }
        this.syncHudFromState();
        break;
      }

      case 'SELECT_BUILD_DEFENSE': {
        this.selectBuildDefense(intent.defenseType);
        break;
      }

      // TEMPORARY QA: toggle Zone 2-5 lock state to preview mist dissolve/relock & gates
      case 'DEV_TOGGLE_ZONE_UNLOCK': {
        if (intent.zoneId === 1) {
          break;
        }
        if (this.run.devUnlockedZones.has(intent.zoneId)) {
          this.run.devUnlockedZones.delete(intent.zoneId);
          if (intent.zoneId <= this.run.day.unlockedZone) {
            this.bridge.pushToast(
              `[QA] Zone ${intent.zoneId} is unlocked for good`,
              'info',
            );
          } else {
            this.bridge.pushToast(`[QA] Zone ${intent.zoneId} relocked`, 'info');
          }
        } else {
          this.run.devUnlockedZones.add(intent.zoneId);
          this.bridge.pushToast(
            `[QA] Zone ${intent.zoneId} unlocked (${getZoneById(intent.zoneId).name})`,
            'gold',
          );
        }
        refreshUnlockedZones(this.run);
        this.mapRenderer.updateUnlockedZones(this.run.unlockedZones);
        this.refreshStaticLightSources();
        this.syncHudFromState();
        break;
      }

      // TEMPORARY QA: record frame times and build a report to copy
      case 'DEV_TOGGLE_PERF_RECORDING': {
        this.togglePerfRecording();
        break;
      }

      // TEMPORARY QA: override lighting mood for Day/Dusk/Night visual review
      case 'DEV_SET_LIGHTING_MOOD': {
        this.run.devLighting = intent.mood;
        this.syncHudFromState();
        break;
      }

      case 'BEGIN_NIGHT': {
        this.nightFlow.beginNight();
        break;
      }

      case 'PLACE_DEFENSE':
        this.selectBuildDefense(intent.defenseType);
        break;

      case 'CLOSE_DIALOG':
        this.mapRenderer.clearHighlight();
        this.bridge.closeDialog();
        break;

      case 'RETURN_TO_TITLE':
        this.clearAim();
        this.nightCombat.reset();
        this.run.phase = 'day';
        this.keeperView.setHurt(0, 0);
        this.inputManager.setPhase('day');
        this.exitBuildMode();
        this.mapRenderer.clearHighlight();
        this.bridge.setDialog(null);
        this.bridge.setPaused(false);
        this.bridge.setScreen('title');
        this.syncPauseState();
        break;

      case 'SET_PAUSED':
        if (intent.paused) {
          this.cancelTargeting();
        }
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
        this.usePotion(intent.potionType);
        break;

      case 'USE_SKILL':
        if (
          this.run.phase === 'night' &&
          !this.simPaused &&
          this.bridge.getState().activeDialog === null
        ) {
          this.skills.press(intent.slotIndex);
        }
        break;

      case 'CONFIRM_SKILL_TARGET':
        if (!this.simPaused) {
          this.confirmTargeting();
        }
        break;

      case 'CANCEL_SKILL_TARGET':
        this.cancelTargeting();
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

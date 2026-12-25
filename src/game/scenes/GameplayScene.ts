import Phaser from 'phaser';
import type { FuneralTierOption, GameBridge, GameIntent, SkillSlotHud } from '../../bridge';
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
  type ShopAction,
  type SkillSlotIndex,
  type GearAction,
  type StationPlacement,
  type Vec2,
} from '../../data';
import { InputManager } from '../../input';
import { KEEPER_HALF_H, KEEPER_HALF_W, moveWithTileCollision } from '../core/collision';
import {
  canFitFuneralInDaylight,
  canStartNight,
  getFuneralDurationHours,
  isDuskReached,
  isWithinInteractionRange,
  startNextDay,
} from '../core/dayLoop';
import {
  burnLanternsAtDawn,
  getDefensePower,
  wearDefenses,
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
import { loadRecords, recordRunOutcome } from '../core/loot';
import { applyShopAction } from '../core/shop';
import {
  absorbDamage,
  checkSkillCast,
  getSkillStats,
  IDLE_SKILL_RUNTIME,
  isAnySkillActive,
  startSkill,
  stepSkillRuntime,
  WARD_SPEED_MULT,
  type SkillRuntime,
} from '../core/skills';
import { applyGearAction } from '../core/loadout';
import { DayNightLightingRenderer } from '../map/DayNightLightingRenderer';
import { GraveyardRenderer } from '../map/GraveyardRenderer';
import { ZoneMistRenderer } from '../map/ZoneMistRenderer';
import { NightCombatManager, type SkillAttack } from '../systems/NightCombatManager';
import { KeeperView } from './gameplay/KeeperView';
import { createRunState, getMaxUnlockedZone, refreshUnlockedZones, resetRun } from './gameplay/runState';

const HIGHLIGHT_GOLD = 0xd9ae54;
const HIGHLIGHT_CONSECRATED = 0x85c7eb;
const HIGHLIGHT_OCCUPIED = 0xe08a4a;
const HIGHLIGHT_LOCKED_GATE = 0x9e2f38;
const HIGHLIGHT_ALLEY = 0x85c7eb;
const HIGHLIGHT_OUT_OF_RANGE = 0x6b7382;

const FPS_SAMPLE_INTERVAL_SEC = 0.25;
const SKILL_HUD_INTERVAL_SEC = 0.1;
const ROLL_GHOST_INTERVAL_SEC = 0.06;

const FACING_ANGLES: Record<FacingDirection, number> = {
  right: 0,
  down: Math.PI / 2,
  left: Math.PI,
  up: -Math.PI / 2,
};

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

  private readonly run = createRunState();
  private lightingState: LightingState = createLightingState('day');
  private activeBuildDefense: DefenseType | null = null;
  private readonly plotsById = new Map<string, PlotPlacement>();

  private skillRuntime: SkillRuntime = IDLE_SKILL_RUNTIME;
  /** Slot pressed since the last frame; it is used in the next one. */
  private pressedSkillSlot: SkillSlotIndex | null = null;
  private skillHudTimerSec = 0;
  private rollGhostTimerSec = 0;
  private readonly perf = new PerfRecorder(); // TEMPORARY QA

  private displayedFps = 60;
  private fpsUpdateAccumSec = 0;

  private simPaused = false;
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

    const worldW = this.map.width * TILE_SIZE;
    const worldH = this.map.height * TILE_SIZE;
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.cameras.main.startFollow(this.keeperView.sprite, true, 0.14, 0.14, 0, 28);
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
    });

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
      this.nightCombat.destroy();
      this.inputManager.destroy();
      this.mistRenderer.destroy();
      this.lightingRenderer.destroy();
    });
  }

  update(time: number, delta: number): void {
    this.perf.measure('update', () => this.stepFrame(time, delta));
  }

  private stepFrame(time: number, delta: number): void {
    this.mapRenderer.updateLanternPulse(time);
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

    if (state.screen === 'playing' && !this.simPaused) {
      this.perf.measure('mist', () =>
        this.mistRenderer.update(dt, this.cameras.main, effectiveUnlockedZones),
      );
    }

    if (state.screen === 'playing') {
      const targetMood = resolveTargetLightingMood(
        this.run.phase,
        this.run.day.clockHours,
        this.run.devLighting,
      );
      this.lightingState = stepLightingState(this.lightingState, targetMood, dt);
      this.perf.measure('lighting', () =>
        this.lightingRenderer.update(
          this.cameras.main,
          this.lightingState,
          createKeeperLanternSource(this.run.keeper.x, this.run.keeper.y),
        ),
      );
    }

    this.mapRenderer.updateStructureOcclusion(this.run.keeper.x, this.run.keeper.y, dt);

    if (this.simPaused || state.screen !== 'playing' || state.activeDialog !== null) {
      this.keeperView.clearOverlays();
      this.mapRenderer.clearBuildPreview();
      this.keeperView.playAnim(this.run.keeper.facing, false);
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

    let skillAttack: SkillAttack | null = null;
    if (this.run.phase === 'night') {
      this.stepSkills(dt);
      const pressedByKey = input.skillTriggers.indexOf(true);
      const slot = pressedByKey >= 0 ? (pressedByKey as SkillSlotIndex) : this.pressedSkillSlot;
      this.pressedSkillSlot = null;
      if (slot !== null) {
        skillAttack = this.useSkillSlot(slot, input.move);
      }
    }
    const { dashRemainingSec, dashVx, dashVy, wardRemainingSec } = this.skillRuntime;
    const isRolling = dashRemainingSec > 0;
    const walkSpeedPx =
      KEEPER_BASE_STATS.moveSpeedPx * (wardRemainingSec > 0 ? WARD_SPEED_MULT : 1);
    const rollSec = Math.min(dt, dashRemainingSec);
    const dx = isRolling ? dashVx * rollSec : input.move.x * walkSpeedPx * dt;
    const dy = isRolling ? dashVy * rollSec : input.move.y * walkSpeedPx * dt;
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
      ownedRareTools: this.run.day.ownedRareTools,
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
      const combatResult = this.perf.measure('combat', () =>
        this.nightCombat.update({
          ...gunContext,
          placedDefenses: this.run.day.placedDefenses,
          spikeDamage: getDefensePower(this.run.day, 'iron_spikes'),
          lanternRadiusPx: getDefensePower(this.run.day, 'lantern_post'),
          skillAttack,
          facingAngleRad: FACING_ANGLES[this.run.keeper.facing],
          wardStrength: this.getWardStrength(),
          camera: this.cameras.main,
          screenShakeEnabled: state.settings.screenShakeEnabled,
        }),
      );

      this.run.keeper.x = combatResult.keeperX;
      this.run.keeper.y = combatResult.keeperY;
      if (combatResult.isFiring && combatResult.aimAngleRad !== null) {
        aimAngleOverride = combatResult.aimAngleRad;
      }

      this.keeperView.setHurt(combatResult.keeperIframeSec, time);

      let hudDirty = false;
      if (combatResult.keeperDamageTaken > 0) {
        const hit = absorbDamage(this.skillRuntime, combatResult.keeperDamageTaken);
        this.skillRuntime = hit.runtime;
        this.run.keeper.hp = Math.max(0, this.run.keeper.hp - hit.hpDamage);
        hudDirty = true;
      }
      if (combatResult.keeperHealedHp > 0 && this.run.keeper.hp > 0) {
        this.run.keeper.hp = Math.min(
          KEEPER_BASE_STATS.baseHp,
          this.run.keeper.hp + combatResult.keeperHealedHp,
        );
        hudDirty = true;
      }
      if (combatResult.relicsCollected > 0) {
        this.run.day = {
          ...this.run.day,
          wallet: {
            ...this.run.day.wallet,
            relics: this.run.day.wallet.relics + combatResult.relicsCollected,
          },
        };
        this.bridge.pushToast(
          `+${combatResult.relicsCollected} Relic${combatResult.relicsCollected === 1 ? '' : 's'}`,
          'gold',
        );
        hudDirty = true;
      }
      for (const rareId of combatResult.rareItemsCollected) {
        this.run.day = collectRareItem(this.run.day, rareId);
        this.bridge.pushToast(`Rare Drop: ${RARE_ITEMS[rareId].name}!`, 'gold');
        hudDirty = true;
      }
      if (combatResult.spikeWear.size > 0) {
        this.applyDefenseWear(wearDefenses(this.run.day, combatResult.spikeWear));
      }
      if (combatResult.zombiesSlainThisTick > 0) {
        this.run.stats.zombiesSlain += combatResult.zombiesSlainThisTick;
      }
      if (combatResult.zombiesRemaining !== this.run.zombiesRemaining) {
        this.run.zombiesRemaining = combatResult.zombiesRemaining;
        hudDirty = true;
      }

      if (this.run.keeper.hp <= 0) {
        this.keeperView.sync(this.run.keeper.x, this.run.keeper.y);
        this.keeperView.playAnim(this.run.keeper.facing, false);
        this.keeperView.clearOverlays();
        this.syncHudFromState();
        this.triggerGameOver();
        return;
      }

      if (combatResult.dawnReady) {
        this.keeperView.sync(this.run.keeper.x, this.run.keeper.y);
        this.completeDawn(false);
        return;
      }

      if (hudDirty) {
        this.syncHudFromState();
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
            getDefensePower(this.run.day, 'lantern_post') / TILE_SIZE,
          ),
        );
      }
    }

    this.lightingRenderer.setDynamicLightSources(sources);
  }

  private syncHudFromState(): void {
    const durationHours = getFuneralDurationHours(
      this.run.day.funeralToolLevel,
      this.run.day.equippedRareTool,
    );
    const lightingMood = resolveTargetLightingMood(
      this.run.phase,
      this.run.day.clockHours,
      this.run.devLighting,
    );

    this.bridge.updateHud({
      phase: this.run.phase,
      dayNumber: this.run.day.dayNumber,
      nightsSurvived: this.run.day.nightsSurvived,
      clockHours: this.run.day.clockHours,
      funeralsDoneToday: this.run.day.funeralsDoneToday,
      unlockedZone: this.run.day.unlockedZone,
      unlockedZones: Array.from(this.run.unlockedZones),
      hp: this.run.keeper.hp,
      maxHp: KEEPER_BASE_STATS.baseHp,
      mana: this.run.keeper.mana,
      maxMana: getMaxMana(this.run.day),
      shieldHp: Math.ceil(this.skillRuntime.shieldHp),
      potions: this.run.day.potions,
      hasUnseenGear: this.run.day.hasUnseenGear,
      skillSlots: [
        this.createSkillSlotHud(0),
        this.createSkillSlotHud(1),
        this.createSkillSlotHud(2),
        this.createSkillSlotHud(3),
      ],
      gold: this.run.day.wallet.gold,
      faith: this.run.day.wallet.faith,
      relics: this.run.day.wallet.relics,
      zombiesRemaining: this.run.zombiesRemaining,
      canStartNight: canStartNight(this.run.day.funeralsDoneToday, this.run.day.graves.size),
      isDusk: isDuskReached(this.run.day.clockHours, durationHours),
      lightingMood,
      devLightingOverride: this.run.devLighting,
      activeBuildDefense: this.activeBuildDefense,
      defenseInventory: {
        iron_spikes: this.run.day.defenseInventory.iron_spikes,
        lantern_post: this.run.day.defenseInventory.lantern_post,
      },
      fps: this.displayedFps,
    });
  }

  private createSkillSlotHud(slotIndex: SkillSlotIndex): SkillSlotHud {
    const skillId = this.run.day.skillLoadout[slotIndex];
    const skill = skillId ? SKILLS[skillId] : null;
    const level = skillId ? (this.run.day.skillLevels[skillId] ?? 1) : 1;
    return {
      slotIndex,
      skillId,
      name: skill?.name ?? null,
      cooldownRemainingSec: skillId ? (this.skillRuntime.cooldowns[skillId] ?? 0) : 0,
      cooldownTotalSec: skillId ? getSkillStats(skillId, level).cooldownSec : 0,
      manaCost: skill?.manaCost ?? 0,
      isReady:
        skillId !== null &&
        checkSkillCast(this.skillRuntime, skillId, this.run.keeper.mana) === 'ready',
      isTargeting: false,
    };
  }

  private getWardStrength(): number {
    const level = this.run.day.skillLevels.sanctuary_ward;
    return level === undefined
      ? 0
      : this.skillRuntime.shieldHp / getSkillStats('sanctuary_ward', level).power;
  }

  /** Counts down cooldowns and effects, and refreshes the skill bar a few times per second. */
  private stepSkills(dt: number): void {
    const wasActive = isAnySkillActive(this.skillRuntime);
    this.skillRuntime = stepSkillRuntime(this.skillRuntime, dt);
    if (!wasActive) {
      return;
    }
    this.skillHudTimerSec -= dt;
    if (this.skillHudTimerSec <= 0 || !isAnySkillActive(this.skillRuntime)) {
      this.skillHudTimerSec = SKILL_HUD_INTERVAL_SEC;
      this.syncHudFromState();
    }
    if (this.skillRuntime.dashRemainingSec > 0) {
      this.rollGhostTimerSec -= dt;
      if (this.rollGhostTimerSec <= 0) {
        this.rollGhostTimerSec = ROLL_GHOST_INTERVAL_SEC;
        this.keeperView.spawnRollGhost();
      }
    }
  }

  /** Pays for and starts the skill in a slot. Returns it if it attacks zombies right away. */
  private useSkillSlot(slot: SkillSlotIndex, move: Vec2): SkillAttack | null {
    const skillId = this.run.day.skillLoadout[slot];
    if (skillId === null) {
      return null;
    }
    // TEMPORARY until Milestone 5, step 3
    if (SKILLS[skillId].targeting !== 'instant') {
      this.bridge.pushToast('Aimed skills start working in the next test version.', 'info');
      return null;
    }
    const check = checkSkillCast(this.skillRuntime, skillId, this.run.keeper.mana);
    if (check === 'mana') {
      this.bridge.pushToast('Not enough Mana', 'danger');
    }
    if (check !== 'ready') {
      return null;
    }

    const level = this.run.day.skillLevels[skillId] ?? 1;
    const isWalking = Math.hypot(move.x, move.y) > 0.1;
    const rollAngleRad = isWalking ? Math.atan2(move.y, move.x) : FACING_ANGLES[this.run.keeper.facing];
    this.skillRuntime = startSkill(this.skillRuntime, skillId, level, rollAngleRad);
    this.run.keeper.mana -= SKILLS[skillId].manaCost;
    this.skillHudTimerSec = SKILL_HUD_INTERVAL_SEC;
    this.rollGhostTimerSec = 0;
    this.syncHudFromState();
    return skillId === 'shovel_sweep' || skillId === 'fan_volley' ? { skillId, level } : null;
  }

  private resetSkills(): void {
    this.skillRuntime = IDLE_SKILL_RUNTIME;
    this.pressedSkillSlot = null;
  }

  private usePotion(type: PotionType): void {
    if (this.run.phase !== 'night' || this.simPaused) {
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

    const stock = this.run.day.defenseInventory[defenseType] ?? 0;
    if (stock <= 0) {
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
            ? 'Defenses can only be placed on empty alley squares.'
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
      this.bridge.pushToast(`Placed ${defName}`, 'gold');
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

  private handleBeginNight(): void {
    if (this.run.phase !== 'day') {
      return;
    }
    if (!canStartNight(this.run.day.funeralsDoneToday, this.run.day.graves.size)) {
      this.bridge.pushToast(
        'Perform at least 1 funeral before beginning the night.',
        'danger',
      );
      return;
    }

    this.exitBuildMode();
    this.mapRenderer.clearHighlight();
    this.bridge.setDialog(null);

    const activeGraves = [...this.run.day.graves.values()].filter((g) => !g.consecrated);
    if (activeGraves.length === 0) {
      this.completeDawn(true);
      return;
    }

    this.run.devLighting = null;
    this.resetSkills();
    this.run.phase = 'night';
    this.run.keeper.hp = KEEPER_BASE_STATS.baseHp;
    this.run.keeper.mana = getMaxMana(this.run.day);
    this.run.zombiesRemaining = activeGraves.length;
    this.keeperView.setHurt(0, 0);
    this.inputManager.setPhase('night');
    this.nightCombat.beginNight(
      activeGraves,
      this.run.day.unlockedZone,
      this.run.unlockedZones,
    );

    this.bridge.pushToast(
      `Night ${this.run.day.dayNumber} begins — ${activeGraves.length} risen dead approach!`,
      'danger',
    );
    this.syncHudFromState();
  }

  private completeDawn(peaceful: boolean): void {
    this.nightCombat.reset();
    this.resetSkills();
    const nextDay = startNextDay(
      this.run.day.dayNumber,
      this.run.day.nightsSurvived,
      this.run.day.graves.size,
    );
    this.run.day = {
      ...this.run.day,
      dayNumber: nextDay.dayNumber,
      nightsSurvived: nextDay.nightsSurvived,
      clockHours: nextDay.clockHours,
      funeralsDoneToday: nextDay.funeralsDoneToday,
    };
    const burned = burnLanternsAtDawn(this.run.day);
    this.applyDefenseWear(burned);
    this.run.phase = 'day';
    this.run.keeper.hp = KEEPER_BASE_STATS.baseHp;
    this.run.keeper.mana = getMaxMana(this.run.day);
    this.run.zombiesRemaining = 0;
    this.keeperView.setHurt(0, 0);
    this.inputManager.setPhase('day');

    this.bridge.pushToast(
      peaceful
        ? 'All graves are consecrated — Night passes peacefully!'
        : `Dawn breaks — Night ${nextDay.nightsSurvived} survived!`,
      'gold',
    );
    if (burned.destroyedKeys.length > 0) {
      const count = burned.destroyedKeys.length;
      this.bridge.pushToast(`${count} Lantern Post${count === 1 ? '' : 's'} burned out.`, 'info');
    }
    this.syncHudFromState();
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

  private triggerGameOver(): void {
    this.nightCombat.reset();
    this.keeperView.setHurt(0, 0);
    this.run.zombiesRemaining = 0;
    this.inputManager.setEnabled(false);

    const outcome = recordRunOutcome(this.run.day.nightsSurvived);
    this.bridge.setRecords(
      outcome.records.bestNightsSurvived,
      this.bridge.getState().hasSavedRun,
    );
    this.bridge.setScreen('gameover');
    this.bridge.setDialog({
      kind: 'gameOver',
      nightsSurvived: this.run.day.nightsSurvived,
      isNewBest: outcome.isNewBest,
      totalFunerals: this.run.stats.totalFunerals,
      gravesConsecrated: this.run.stats.gravesConsecrated,
      zombiesSlain: this.run.stats.zombiesSlain,
      zonesUnlocked: getMaxUnlockedZone(this.run),
    });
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
    this.inputManager.setPhase(this.run.phase);
  }

  private handleIntent(intent: GameIntent): void {
    switch (intent.type) {
      case 'START_NEW_RUN': {
        this.nightCombat.reset();
        this.resetSkills();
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
          'Explore the Courtyard & Zone 1: Old Parish Yard. Approach an empty grave plot to perform a funeral.',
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

        let consecrationNote = '';
        if (res.faithSpent > 0) {
          consecrationNote = ` · Consecrated (${res.faithSpent} Faith)`;
        } else if (res.relicsSpent > 0) {
          consecrationNote = ' · Consecrated (1 Relic)';
        }
        this.bridge.pushToast(
          `Funeral complete! +${res.goldEarned} Gold, +${res.faithEarned} Faith${consecrationNote}`,
          'gold',
        );

        if (res.unlockedNewZone !== null) {
          this.mapRenderer.updateUnlockedZones(this.run.unlockedZones);
          this.refreshStaticLightSources();
          this.bridge.pushToast(
            `Zone ${res.unlockedNewZone} Unlocked: ${getZoneById(res.unlockedNewZone).name}!`,
            'gold',
          );
        }

        if (res.duskNewlyReached) {
          this.bridge.pushToast(
            'Dusk has fallen — ring the Chapel Bell when ready to begin the night.',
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
        this.bridge.pushToast(
          'Grave consecrated! 0 zombies will rise from this plot.',
          'faith',
        );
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
              `[QA] Zone ${intent.zoneId} is permanently unlocked by progress.`,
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
        this.handleBeginNight();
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
        if (this.run.phase === 'night' && !this.simPaused) {
          this.pressedSkillSlot = intent.slotIndex;
        }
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

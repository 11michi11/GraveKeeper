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
  type LightingMood,
  type Phase,
  type PlotPlacement,
  type PlotTier,
  type PotionType,
  type RareItemId,
  type ShopAction,
  type SkillSlotIndex,
  type GearAction,
  type StationPlacement,
  type Vec2,
  type ZoneId,
} from '../../data';
import { InputManager, STICK_MAX_RADIUS } from '../../input';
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
  createInitialDayState,
  defenseTileKey,
  performFuneral,
  placeDefense,
  type DaySimulationState,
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
import { isZoneUnlocked } from '../core/zoneMist';
import { DayNightLightingRenderer } from '../map/DayNightLightingRenderer';
import { GraveyardRenderer } from '../map/GraveyardRenderer';
import { ZoneMistRenderer } from '../map/ZoneMistRenderer';
import { NightCombatManager, type SkillAttack } from '../systems/NightCombatManager';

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
const ALL_ZONE_IDS: readonly ZoneId[] = [1, 2, 3, 4, 5];

interface RunStats {
  totalFunerals: number;
  gravesConsecrated: number;
  zombiesSlain: number;
}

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

  private keeperSprite!: Phaser.GameObjects.Sprite;
  private keeperShadow!: Phaser.GameObjects.Ellipse;
  private aimIndicator!: Phaser.GameObjects.Graphics;
  private stickOverlay!: Phaser.GameObjects.Graphics;

  private phase: Phase = 'day';
  private dayState: DaySimulationState = createInitialDayState();
  private lightingState: LightingState = createLightingState('day');
  private activeBuildDefense: DefenseType | null = null;
  private readonly plotsById = new Map<string, PlotPlacement>();

  private keeperHp: number = KEEPER_BASE_STATS.baseHp;
  private keeperMana: number = KEEPER_BASE_STATS.baseMaxMana;
  private skillRuntime: SkillRuntime = IDLE_SKILL_RUNTIME;
  /** Slot pressed since the last frame; it is used in the next one. */
  private pressedSkillSlot: SkillSlotIndex | null = null;
  private skillHudTimerSec = 0;
  private rollGhostTimerSec = 0;
  private zombiesRemaining = 0;
  private readonly perf = new PerfRecorder(); // TEMPORARY QA
  private runStats: RunStats = {
    totalFunerals: 0,
    gravesConsecrated: 0,
    zombiesSlain: 0,
  };

  // TEMPORARY QA: independent Zone unlock & lighting mood toggles for inspection
  private readonly devUnlockedZones = new Set<ZoneId>();
  private devLightingOverride: LightingMood | null = null;

  private displayedFps = 60;
  private fpsUpdateAccumSec = 0;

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
    this.input.mouse?.disableContextMenu();

    const records = loadRecords();
    this.bridge.setRecords(records.bestNightsSurvived, this.bridge.getState().hasSavedRun);

    this.phase = 'day';
    this.dayState = createInitialDayState();
    this.lightingState = createLightingState('day');
    this.activeBuildDefense = null;
    this.keeperHp = KEEPER_BASE_STATS.baseHp;
    this.keeperMana = KEEPER_BASE_STATS.baseMaxMana;
    this.zombiesRemaining = 0;
    this.runStats = { totalFunerals: 0, gravesConsecrated: 0, zombiesSlain: 0 };
    this.devUnlockedZones.clear();
    this.devLightingOverride = null;
    this.displayedFps = 60;
    this.fpsUpdateAccumSec = 0;

    this.map = createGraveyardMap();
    this.plotsById.clear();
    for (const plot of this.map.plots) {
      this.plotsById.set(plot.plotId, plot);
    }

    const initialUnlockedZones = this.getEffectiveUnlockedZones();
    this.mapRenderer = new GraveyardRenderer(this, this.map, this.dayState.unlockedZone);
    this.mapRenderer.updateUnlockedZones(initialUnlockedZones);
    this.mistRenderer = new ZoneMistRenderer(this, this.map, initialUnlockedZones);
    this.lightingRenderer = new DayNightLightingRenderer(this);
    this.connectPerfRecorder();
    this.nightCombat = new NightCombatManager(this, this.map);
    this.refreshStaticLightSources();
    this.refreshDynamicLightSources();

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

    this.mistRenderer.update(0, this.cameras.main, initialUnlockedZones);
    this.lightingRenderer.update(
      this.cameras.main,
      this.lightingState,
      createKeeperLanternSource(this.playerX, this.playerY),
    );
    this.mapRenderer.updateStructureOcclusion(this.playerX, this.playerY, 1);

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
    const effectiveUnlockedZones = this.getEffectiveUnlockedZones();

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
        this.phase,
        this.dayState.clockHours,
        this.devLightingOverride,
      );
      this.lightingState = stepLightingState(this.lightingState, targetMood, dt);
      this.perf.measure('lighting', () =>
        this.lightingRenderer.update(
          this.cameras.main,
          this.lightingState,
          createKeeperLanternSource(this.playerX, this.playerY),
        ),
      );
    }

    this.mapRenderer.updateStructureOcclusion(this.playerX, this.playerY, dt);

    if (this.simPaused || state.screen !== 'playing' || state.activeDialog !== null) {
      this.aimIndicator.clear();
      this.stickOverlay.clear();
      this.mapRenderer.clearBuildPreview();
      this.playKeeperAnim(false);
      return;
    }

    const input = this.inputManager.sample(
      this.playerX,
      this.playerY - KEEPER_MUZZLE_HEIGHT_PX,
    );

    // Daytime Build Mode desktop hotkeys: 1 = Iron Spikes, 2 = Lantern Post.
    if (this.phase === 'day') {
      if (input.skillTriggers[0]) {
        this.selectBuildDefense('iron_spikes');
      } else if (input.skillTriggers[1]) {
        this.selectBuildDefense('lantern_post');
      }
    }

    let skillAttack: SkillAttack | null = null;
    if (this.phase === 'night') {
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
            this.playerX,
            this.playerY,
            dx,
            dy,
            KEEPER_HALF_W,
            KEEPER_HALF_H,
            this.dayState.unlockedZone,
            effectiveUnlockedZones,
          )
        : this.nightCombat.moveKeeper(
            this.playerX,
            this.playerY,
            dx,
            dy,
            this.dayState.unlockedZone,
            effectiveUnlockedZones,
          );
      this.playerX = next.x;
      this.playerY = next.y;
      this.updateCurrentAreaHud();
    }

    let aimAngleOverride: number | null = null;
    const gun = getEquippedGun(this.dayState);
    const weapon = resolveWeapon(gun.weaponId);
    const gunContext = {
      dtSec: dt,
      playerX: this.playerX,
      playerY: this.playerY,
      input,
      unlockedZone: this.dayState.unlockedZone,
      unlockedZones: effectiveUnlockedZones,
      ownedRareTools: this.dayState.ownedRareTools,
      equippedFirearmId: weapon.firearmId,
      equippedRareFirearm: weapon.rareId,
      firearmLevel: gun.level,
      isRolling,
    };
    if (this.phase === 'night') {
      if (input.potionTriggers.hp) {
        this.usePotion('hp');
      }
      if (input.potionTriggers.mana) {
        this.usePotion('mana');
      }
      const combatResult = this.perf.measure('combat', () =>
        this.nightCombat.update({
          ...gunContext,
          placedDefenses: this.dayState.placedDefenses,
          spikeDamage: getDefensePower(this.dayState, 'iron_spikes'),
          lanternRadiusPx: getDefensePower(this.dayState, 'lantern_post'),
          skillAttack,
          facingAngleRad: FACING_ANGLES[this.facing],
          wardStrength: this.getWardStrength(),
          camera: this.cameras.main,
          screenShakeEnabled: state.settings.screenShakeEnabled,
        }),
      );

      this.playerX = combatResult.keeperX;
      this.playerY = combatResult.keeperY;
      if (combatResult.isFiring && combatResult.aimAngleRad !== null) {
        aimAngleOverride = combatResult.aimAngleRad;
      }

      if (combatResult.keeperIframeSec > 0) {
        this.keeperSprite.setAlpha(Math.sin(time * 0.045) >= 0 ? 1.0 : 0.45);
      } else {
        this.keeperSprite.setAlpha(1.0);
      }

      let hudDirty = false;
      if (combatResult.keeperDamageTaken > 0) {
        const hit = absorbDamage(this.skillRuntime, combatResult.keeperDamageTaken);
        this.skillRuntime = hit.runtime;
        this.keeperHp = Math.max(0, this.keeperHp - hit.hpDamage);
        hudDirty = true;
      }
      if (combatResult.keeperHealedHp > 0 && this.keeperHp > 0) {
        this.keeperHp = Math.min(
          KEEPER_BASE_STATS.baseHp,
          this.keeperHp + combatResult.keeperHealedHp,
        );
        hudDirty = true;
      }
      if (combatResult.relicsCollected > 0) {
        this.dayState = {
          ...this.dayState,
          wallet: {
            ...this.dayState.wallet,
            relics: this.dayState.wallet.relics + combatResult.relicsCollected,
          },
        };
        this.bridge.pushToast(
          `+${combatResult.relicsCollected} Relic${combatResult.relicsCollected === 1 ? '' : 's'}`,
          'gold',
        );
        hudDirty = true;
      }
      for (const rareId of combatResult.rareItemsCollected) {
        this.dayState = collectRareItem(this.dayState, rareId);
        this.bridge.pushToast(`Rare Drop: ${RARE_ITEMS[rareId].name}!`, 'gold');
        hudDirty = true;
      }
      if (combatResult.spikeWear.size > 0) {
        this.applyDefenseWear(wearDefenses(this.dayState, combatResult.spikeWear));
      }
      if (combatResult.zombiesSlainThisTick > 0) {
        this.runStats.zombiesSlain += combatResult.zombiesSlainThisTick;
      }
      if (combatResult.zombiesRemaining !== this.zombiesRemaining) {
        this.zombiesRemaining = combatResult.zombiesRemaining;
        hudDirty = true;
      }

      if (this.keeperHp <= 0) {
        this.syncKeeperTransform();
        this.playKeeperAnim(false);
        this.aimIndicator.clear();
        this.stickOverlay.clear();
        this.syncHudFromState();
        this.triggerGameOver();
        return;
      }

      if (combatResult.dawnReady) {
        this.syncKeeperTransform();
        this.completeDawn(false);
        return;
      }

      if (hudDirty) {
        this.syncHudFromState();
      }
    } else {
      this.keeperSprite.setAlpha(1.0);
      const shot = this.perf.measure('combat', () => this.nightCombat.updateDay(gunContext));
      if (shot.isFiring) {
        aimAngleOverride = shot.aimAngleRad;
      }
    }

    if (aimAngleOverride !== null) {
      this.facing = resolveFacingDirection(
        Math.cos(aimAngleOverride),
        Math.sin(aimAngleOverride),
        this.facing,
      );
    } else if (isMoving) {
      this.facing = resolveFacingDirection(dx / dt, dy / dt, this.facing);
    } else if (input.hasAimInput) {
      this.facing = resolveFacingDirection(input.aim.x, input.aim.y, this.facing);
    }

    this.syncKeeperTransform();
    this.playKeeperAnim(isMoving);

    this.drawAimDirection(
      input.hasAimInput ? input.aim.x : 0,
      input.hasAimInput ? input.aim.y : 0,
      this.phase === 'night',
    );
    this.updateHoverOrBuildPreview(this.phase === 'day' && input.inputMode === 'desktop');
    this.drawVirtualSticks();
  }

  private getEffectiveUnlockedZones(): ReadonlySet<ZoneId> {
    const unlocked = new Set<ZoneId>();
    for (const zoneId of ALL_ZONE_IDS) {
      if (isZoneUnlocked(zoneId, this.dayState.unlockedZone, this.devUnlockedZones)) {
        unlocked.add(zoneId);
      }
    }
    return unlocked;
  }

  private getEffectiveMaxUnlockedZone(): ZoneId {
    let maxZone: ZoneId = this.dayState.unlockedZone;
    for (const zoneId of this.devUnlockedZones) {
      if (zoneId > maxZone) {
        maxZone = zoneId;
      }
    }
    return maxZone;
  }

  private refreshStaticLightSources(): void {
    const sources = collectStaticMapLightSources(this.map, this.getEffectiveUnlockedZones());
    this.lightingRenderer.setStaticLightSources(sources);
  }

  private refreshDynamicLightSources(): void {
    const sources: WorldLightSource[] = [];

    for (const grave of this.dayState.graves.values()) {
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

    for (const defense of this.dayState.placedDefenses.values()) {
      if (defense.type === 'lantern_post') {
        sources.push(
          createLanternPostLightSource(
            defense.key,
            defense.tileX,
            defense.tileY,
            getDefensePower(this.dayState, 'lantern_post') / TILE_SIZE,
          ),
        );
      }
    }

    this.lightingRenderer.setDynamicLightSources(sources);
  }

  private syncHudFromState(): void {
    const durationHours = getFuneralDurationHours(
      this.dayState.funeralToolLevel,
      this.dayState.equippedRareTool,
    );
    const lightingMood = resolveTargetLightingMood(
      this.phase,
      this.dayState.clockHours,
      this.devLightingOverride,
    );

    this.bridge.updateHud({
      phase: this.phase,
      dayNumber: this.dayState.dayNumber,
      nightsSurvived: this.dayState.nightsSurvived,
      clockHours: this.dayState.clockHours,
      funeralsDoneToday: this.dayState.funeralsDoneToday,
      unlockedZone: this.dayState.unlockedZone,
      unlockedZones: Array.from(this.getEffectiveUnlockedZones()),
      hp: this.keeperHp,
      maxHp: KEEPER_BASE_STATS.baseHp,
      mana: this.keeperMana,
      maxMana: getMaxMana(this.dayState),
      shieldHp: Math.ceil(this.skillRuntime.shieldHp),
      potions: this.dayState.potions,
      hasUnseenGear: this.dayState.hasUnseenGear,
      skillSlots: [
        this.createSkillSlotHud(0),
        this.createSkillSlotHud(1),
        this.createSkillSlotHud(2),
        this.createSkillSlotHud(3),
      ],
      gold: this.dayState.wallet.gold,
      faith: this.dayState.wallet.faith,
      relics: this.dayState.wallet.relics,
      zombiesRemaining: this.zombiesRemaining,
      canStartNight: canStartNight(this.dayState.funeralsDoneToday, this.dayState.graves.size),
      isDusk: isDuskReached(this.dayState.clockHours, durationHours),
      lightingMood,
      devLightingOverride: this.devLightingOverride,
      activeBuildDefense: this.activeBuildDefense,
      defenseInventory: {
        iron_spikes: this.dayState.defenseInventory.iron_spikes,
        lantern_post: this.dayState.defenseInventory.lantern_post,
      },
      fps: this.displayedFps,
    });
  }

  private createSkillSlotHud(slotIndex: SkillSlotIndex): SkillSlotHud {
    const skillId = this.dayState.skillLoadout[slotIndex];
    const skill = skillId ? SKILLS[skillId] : null;
    const level = skillId ? (this.dayState.skillLevels[skillId] ?? 1) : 1;
    return {
      slotIndex,
      skillId,
      name: skill?.name ?? null,
      cooldownRemainingSec: skillId ? (this.skillRuntime.cooldowns[skillId] ?? 0) : 0,
      cooldownTotalSec: skillId ? getSkillStats(skillId, level).cooldownSec : 0,
      manaCost: skill?.manaCost ?? 0,
      isReady:
        skillId !== null &&
        checkSkillCast(this.skillRuntime, skillId, this.keeperMana) === 'ready',
      isTargeting: false,
    };
  }

  private getWardStrength(): number {
    const level = this.dayState.skillLevels.sanctuary_ward;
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
        this.spawnRollGhost();
      }
    }
  }

  /** Fading copy of the Keeper left behind during an Evade Roll. */
  private spawnRollGhost(): void {
    const { x, y, texture, frame, scaleX, scaleY, depth } = this.keeperSprite;
    const ghost = this.add.sprite(x, y, texture.key, frame.name);
    ghost.setOrigin(0.5, KEEPER_ORIGIN_Y);
    ghost.setScale(scaleX, scaleY);
    ghost.setDepth(depth - 1);
    ghost.setTint(0x9fc4e8);
    ghost.setAlpha(0.5);
    this.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 260,
      onComplete: () => ghost.destroy(),
    });
  }

  /** Pays for and starts the skill in a slot. Returns it if it attacks zombies right away. */
  private useSkillSlot(slot: SkillSlotIndex, move: Vec2): SkillAttack | null {
    const skillId = this.dayState.skillLoadout[slot];
    if (skillId === null) {
      return null;
    }
    // TEMPORARY until Milestone 5, step 3
    if (SKILLS[skillId].targeting !== 'instant') {
      this.bridge.pushToast('Aimed skills start working in the next test version.', 'info');
      return null;
    }
    const check = checkSkillCast(this.skillRuntime, skillId, this.keeperMana);
    if (check === 'mana') {
      this.bridge.pushToast('Not enough Mana', 'danger');
    }
    if (check !== 'ready') {
      return null;
    }

    const level = this.dayState.skillLevels[skillId] ?? 1;
    const isWalking = Math.hypot(move.x, move.y) > 0.1;
    const rollAngleRad = isWalking ? Math.atan2(move.y, move.x) : FACING_ANGLES[this.facing];
    this.skillRuntime = startSkill(this.skillRuntime, skillId, level, rollAngleRad);
    this.keeperMana -= SKILLS[skillId].manaCost;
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
    if (this.phase !== 'night' || this.simPaused) {
      return;
    }
    const isHp = type === 'hp';
    const drunk = drinkPotion(
      this.dayState,
      type,
      isHp ? this.keeperHp : this.keeperMana,
      isHp ? KEEPER_BASE_STATS.baseHp : getMaxMana(this.dayState),
    );
    if (!drunk) {
      return;
    }
    this.dayState = drunk.gear;
    if (isHp) {
      this.keeperHp = drunk.value;
    } else {
      this.keeperMana = drunk.value;
    }
    this.syncHudFromState();
  }

  /** Stores worn defenses and removes the broken ones from the map. */
  private applyDefenseWear({ state, destroyedKeys }: DefenseWearResult): void {
    this.dayState = state;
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
    if (this.phase !== 'day' || dialog?.kind !== 'station') {
      return;
    }
    const result = applyShopAction(this.dayState, action, dialog.unlockedZone);
    if (!result.ok) {
      this.bridge.pushToast(result.reason, 'danger');
      return;
    }
    this.dayState = result.state;
    this.keeperMana = getMaxMana(this.dayState);
    this.refreshDynamicLightSources();
    this.syncHudFromState();
    // The open dialog shows the result, so success needs no toast.
    this.bridge.setDialog({ ...dialog, run: this.dayState });
  }

  /** Opens the Keeper Screen. At night this pauses the fight, like every dialog. */
  private openPlayerScreen(): void {
    const { screen, activeDialog } = this.bridge.getState();
    if (screen !== 'playing' || this.simPaused || activeDialog !== null) {
      return;
    }
    this.exitBuildMode();
    this.dayState = { ...this.dayState, hasUnseenGear: false };
    this.syncHudFromState();
    this.bridge.setDialog({
      kind: 'player',
      run: this.dayState,
      unlockedZone: this.getEffectiveMaxUnlockedZone(),
      canChange: this.phase === 'day',
    });
  }

  private handleGearAction(action: GearAction): void {
    const dialog = this.bridge.getState().activeDialog;
    if (this.phase !== 'day' || dialog?.kind !== 'player') {
      return;
    }
    const next = applyGearAction(this.dayState, action);
    if (next === null) {
      return;
    }
    this.dayState = next;
    this.syncHudFromState();
    this.bridge.setDialog({ ...dialog, run: this.dayState });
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

  private drawAimDirection(aimX: number, aimY: number, isCombat: boolean): void {
    this.aimIndicator.clear();
    if (aimX === 0 && aimY === 0) {
      return;
    }
    const startX = this.playerX + aimX * 28;
    const originY = this.playerY - KEEPER_MUZZLE_HEIGHT_PX;
    const startY = originY + aimY * 28;
    const endX = this.playerX + aimX * (isCombat ? 54 : 46);
    const endY = originY + aimY * (isCombat ? 54 : 46);

    this.aimIndicator.lineStyle(isCombat ? 2.5 : 2, isCombat ? 0xf7dc92 : 0xd9ae54, 0.85);
    this.aimIndicator.beginPath();
    this.aimIndicator.moveTo(startX, startY);
    this.aimIndicator.lineTo(endX, endY);
    this.aimIndicator.strokePath();
    this.aimIndicator.fillStyle(isCombat ? 0xfff2bd : 0xf7dc92, 0.95);
    this.aimIndicator.fillCircle(endX, endY, isCombat ? 3.5 : 3);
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
    if (this.phase !== 'day') {
      return;
    }

    if (defenseType === null || defenseType === this.activeBuildDefense) {
      this.exitBuildMode();
      return;
    }

    const stock = this.dayState.defenseInventory[defenseType] ?? 0;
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

    const unlockedZones = this.getEffectiveUnlockedZones();

    // Build Mode ghost preview overrides normal hover ring.
    if (this.activeBuildDefense !== null) {
      this.mapRenderer.clearHighlight();
      const inRange = isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1);
      const canPlace = canPlaceDefenseAt(
        this.dayState,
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

    if (tile.type === 'PLOT' && tile.zoneId !== undefined && tile.plotId !== undefined) {
      const { x: px, y: py, width: pw, height: ph } = this.plotsById.get(tile.plotId)!;
      const inRange = isWithinInteractionRange(this.playerX, this.playerY, px, py, pw, ph);
      if (!inRange) {
        this.mapRenderer.setHighlightRect(px, py, pw, ph, HIGHLIGHT_OUT_OF_RANGE);
        return;
      }

      if (!unlockedZones.has(tile.zoneId)) {
        this.mapRenderer.setHighlightRect(px, py, pw, ph, HIGHLIGHT_LOCKED_GATE);
        return;
      }

      const grave = tile.plotId ? this.dayState.graves.get(tile.plotId) : undefined;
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

    // Outside Build Mode, highlight ALLEY only when it holds a placed defense (clicking shows durability).
    if (tile.type === 'ALLEY' && this.dayState.placedDefenses.has(defenseTileKey(tx, ty))) {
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
      this.phase !== 'day' ||
      state.activeDialog !== null
    ) {
      return;
    }

    const tx = Math.floor(worldX / TILE_SIZE);
    const ty = Math.floor(worldY / TILE_SIZE);
    const tile = getTileAt(this.map, tx, ty);
    const unlockedZones = this.getEffectiveUnlockedZones();

    // Build Mode single-placement flow (with immediate auto-exit on success).
    if (this.activeBuildDefense !== null) {
      const defenseType = this.activeBuildDefense;
      const defName = DEFENSES[defenseType].name;

      if (!isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1)) {
        this.bridge.pushToast(`Move closer to place ${defName}.`, 'info');
        return;
      }

      const check = canPlaceDefenseAt(
        this.dayState,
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
        this.dayState,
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

      this.dayState = res.state;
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

    const effectiveUnlockedZone = this.getEffectiveMaxUnlockedZone();

    if (tile.stationId !== undefined) {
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
      const { x: px, y: py, width: pw, height: ph } = this.plotsById.get(tile.plotId)!;
      if (!isWithinInteractionRange(this.playerX, this.playerY, px, py, pw, ph)) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }

      if (!unlockedZones.has(tile.zoneId)) {
        const remaining = countRemainingPlotsInZone(
          this.dayState.graves,
          this.dayState.unlockedZone,
        );
        const currentZone = getZoneById(this.dayState.unlockedZone);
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
            `Fill ${remaining} more plot${remaining === 1 ? '' : 's'} in Zone ${this.dayState.unlockedZone} (${currentZone.name}) to unlock ${targetZone.name}.`,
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
          faith: this.dayState.wallet.faith,
          relics: this.dayState.wallet.relics,
        });
        return;
      }

      // Empty unlocked plot -> 1-step direct Funeral Dialog (5 Plot Tiers + 3-way consecration).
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
          weakeningLabel: tierDef.weakeningLabel,
          isUnlocked: tierDef.unlockZone <= effectiveUnlockedZone,
          canAfford: canAffordPlotTier(this.dayState.wallet.gold, tierDef.tier),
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
        clockHours: this.dayState.clockHours,
        durationHours,
        nextClockHours,
        canFitDaylight,
        gold: this.dayState.wallet.gold,
        faith: this.dayState.wallet.faith,
        relics: this.dayState.wallet.relics,
        consecrateFaithCost: zone.consecrateFaithCost,
        unlockedZone: effectiveUnlockedZone,
        goldReward,
        faithReward,
        tiers,
      });
      return;
    }

    if (tile.type === 'GATE' && tile.zoneId !== undefined && !unlockedZones.has(tile.zoneId)) {
      if (!isWithinInteractionRange(this.playerX, this.playerY, tx, ty, 1, 1)) {
        this.bridge.pushToast('Move closer to interact.', 'info');
        return;
      }

      const remaining = countRemainingPlotsInZone(
        this.dayState.graves,
        this.dayState.unlockedZone,
      );
      const currentZone = getZoneById(this.dayState.unlockedZone);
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
          `Fill ${remaining} more plot${remaining === 1 ? '' : 's'} in Zone ${this.dayState.unlockedZone} (${currentZone.name}) to unlock ${gateZone.name}.`,
        ],
      });
      return;
    }

    // Outside Build Mode: empty ALLEY opens NO dialog; occupied defense shows durability toast.
    if (tile.type === 'ALLEY') {
      const placed = this.dayState.placedDefenses.get(defenseTileKey(tx, ty));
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

    this.bridge.setDialog({
      kind: 'station',
      stationId: station.id,
      title: station.name,
      run: this.dayState,
      unlockedZone: this.getEffectiveMaxUnlockedZone(),
    });
  }

  private handleBeginNight(): void {
    if (this.phase !== 'day') {
      return;
    }
    if (!canStartNight(this.dayState.funeralsDoneToday, this.dayState.graves.size)) {
      this.bridge.pushToast(
        'Perform at least 1 funeral before beginning the night.',
        'danger',
      );
      return;
    }

    this.exitBuildMode();
    this.mapRenderer.clearHighlight();
    this.bridge.setDialog(null);

    const activeGraves = [...this.dayState.graves.values()].filter((g) => !g.consecrated);
    if (activeGraves.length === 0) {
      this.completeDawn(true);
      return;
    }

    this.devLightingOverride = null;
    this.resetSkills();
    this.phase = 'night';
    this.keeperHp = KEEPER_BASE_STATS.baseHp;
    this.keeperMana = getMaxMana(this.dayState);
    this.zombiesRemaining = activeGraves.length;
    this.keeperSprite.setAlpha(1.0);
    this.inputManager.setPhase('night');
    this.nightCombat.beginNight(
      activeGraves,
      this.dayState.unlockedZone,
      this.getEffectiveUnlockedZones(),
    );

    this.bridge.pushToast(
      `Night ${this.dayState.dayNumber} begins — ${activeGraves.length} risen dead approach!`,
      'danger',
    );
    this.syncHudFromState();
  }

  private completeDawn(peaceful: boolean): void {
    this.nightCombat.reset();
    this.resetSkills();
    const nextDay = startNextDay(
      this.dayState.dayNumber,
      this.dayState.nightsSurvived,
      this.dayState.graves.size,
    );
    this.dayState = {
      ...this.dayState,
      dayNumber: nextDay.dayNumber,
      nightsSurvived: nextDay.nightsSurvived,
      clockHours: nextDay.clockHours,
      funeralsDoneToday: nextDay.funeralsDoneToday,
    };
    const burned = burnLanternsAtDawn(this.dayState);
    this.applyDefenseWear(burned);
    this.phase = 'day';
    this.keeperHp = KEEPER_BASE_STATS.baseHp;
    this.keeperMana = getMaxMana(this.dayState);
    this.zombiesRemaining = 0;
    this.keeperSprite.setAlpha(1.0);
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
        phase: this.phase,
        area: this.bridge.getState().hud.currentAreaName,
        zombies: this.zombiesRemaining,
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
    const unlocked = this.getEffectiveUnlockedZones();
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
    this.keeperSprite.setAlpha(1.0);
    this.zombiesRemaining = 0;
    this.inputManager.setEnabled(false);

    const outcome = recordRunOutcome(this.dayState.nightsSurvived);
    this.bridge.setRecords(
      outcome.records.bestNightsSurvived,
      this.bridge.getState().hasSavedRun,
    );
    this.bridge.setScreen('gameover');
    this.bridge.setDialog({
      kind: 'gameOver',
      nightsSurvived: this.dayState.nightsSurvived,
      isNewBest: outcome.isNewBest,
      totalFunerals: this.runStats.totalFunerals,
      gravesConsecrated: this.runStats.gravesConsecrated,
      zombiesSlain: this.runStats.zombiesSlain,
      zonesUnlocked: this.getEffectiveMaxUnlockedZone(),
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
    this.inputManager.setPhase(this.phase);
  }

  private handleIntent(intent: GameIntent): void {
    switch (intent.type) {
      case 'START_NEW_RUN': {
        this.nightCombat.reset();
        this.resetSkills();
        this.phase = 'day';
        this.dayState = createInitialDayState();
        this.lightingState = createLightingState('day');
        this.activeBuildDefense = null;
        this.keeperHp = KEEPER_BASE_STATS.baseHp;
        this.keeperMana = KEEPER_BASE_STATS.baseMaxMana;
        this.zombiesRemaining = 0;
        this.runStats = { totalFunerals: 0, gravesConsecrated: 0, zombiesSlain: 0 };
        this.devUnlockedZones.clear();
        this.devLightingOverride = null;
        this.facing = 'down';
        this.keeperSprite.setAlpha(1.0);
        this.inputManager.setPhase('day');

        const unlockedZones = this.getEffectiveUnlockedZones();
        this.mapRenderer.resetAllPlots();
        this.mapRenderer.resetPlacedDefenses();
        this.mapRenderer.updateUnlockedZones(unlockedZones);
        this.mapRenderer.clearHighlight();
        this.mapRenderer.clearBuildPreview();
        this.mistRenderer.reset(unlockedZones);
        this.refreshStaticLightSources();
        this.refreshDynamicLightSources();

        this.playerX = this.map.spawnTile.x * TILE_SIZE + TILE_SIZE / 2;
        this.playerY = this.map.spawnTile.y * TILE_SIZE + TILE_SIZE / 2;
        this.syncKeeperTransform();
        this.playKeeperAnim(false);
        this.mapRenderer.updateStructureOcclusion(this.playerX, this.playerY, 1);
        this.lastAreaName = 'Chapel Courtyard';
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
        if (this.phase !== 'day') {
          break;
        }
        const tile = getTileAt(this.map, intent.tileX, intent.tileY);
        const plot = tile?.plotId ? this.plotsById.get(tile.plotId) : undefined;
        if (!plot) {
          this.bridge.pushToast('Selected square is not a valid grave plot.', 'danger');
          break;
        }

        const res = performFuneral(this.dayState, plot, {
          plotTier: intent.plotTier,
          consecrationMethod: intent.consecrationMethod,
          effectiveUnlockedZone: this.getEffectiveMaxUnlockedZone(),
        });
        if (!res.ok) {
          this.bridge.pushToast(res.reason, 'danger');
          break;
        }

        this.dayState = res.state;
        this.runStats.totalFunerals += 1;
        if (res.grave.consecrated) {
          this.runStats.gravesConsecrated += 1;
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
          this.mapRenderer.updateUnlockedZones(this.getEffectiveUnlockedZones());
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
        if (this.phase !== 'day') {
          break;
        }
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
        this.runStats.gravesConsecrated += 1;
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
          const { gold, faith, relics } = this.dayState.wallet;
          this.dayState = {
            ...this.dayState,
            wallet: { gold: gold + 1000, faith: faith + 500, relics: relics + 5 },
          };
        } else {
          for (const itemId of Object.keys(RARE_ITEMS) as RareItemId[]) {
            this.dayState = collectRareItem(this.dayState, itemId);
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
        if (this.devUnlockedZones.has(intent.zoneId)) {
          this.devUnlockedZones.delete(intent.zoneId);
          if (intent.zoneId <= this.dayState.unlockedZone) {
            this.bridge.pushToast(
              `[QA] Zone ${intent.zoneId} is permanently unlocked by progress.`,
              'info',
            );
          } else {
            this.bridge.pushToast(`[QA] Zone ${intent.zoneId} relocked`, 'info');
          }
        } else {
          this.devUnlockedZones.add(intent.zoneId);
          this.bridge.pushToast(
            `[QA] Zone ${intent.zoneId} unlocked (${getZoneById(intent.zoneId).name})`,
            'gold',
          );
        }
        this.mapRenderer.updateUnlockedZones(this.getEffectiveUnlockedZones());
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
        this.devLightingOverride = intent.mood;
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
        this.phase = 'day';
        this.keeperSprite.setAlpha(1.0);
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
        if (this.phase === 'night' && !this.simPaused) {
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

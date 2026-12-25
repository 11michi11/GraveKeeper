import Phaser from 'phaser';
import {
  DEFENSES,
  FIREARMS,
  SKILLS,
  TILE_SIZE,
  ZOMBIE_ARCHETYPES,
  type FacingDirection,
  type FirearmId,
  type GraveyardMapData,
  type InputState,
  type RareItemId,
  type RareToolId,
  type SkillId,
  type ZombieArchetypeId,
  type ZoneId,
} from '../../data';
import {
  KEEPER_BODY_RADIUS_PX,
  isTouching,
  moveKeeperAmongBodies,
  resolveBodies,
  type KeeperBody,
  type WallMover,
} from '../core/bodyCollision';
import {
  isPointBlockedForProjectile,
  KEEPER_HALF_H,
  KEEPER_HALF_W,
  moveWithTileCollision,
} from '../core/collision';
import {
  applySpeedModifiers,
  computeDamageAgainstZombie,
  computeEffectiveZombieStats,
  computeKnockbackImpulse,
  computeScreenEdgeIndicator,
  computeWeaponShotSpecs,
  FLOATING_DAMAGE_DURATION_SEC,
  hasProjectileLineOfSight,
  isBulletBlockedByCover,
  isBulletHittingZombie,
  KEEPER_MUZZLE_HEIGHT_PX,
  KEEPER_COLLISION_RADIUS_PX,
  KEEPER_HIT_IFRAMES_SEC,
  type EffectiveZombieStats,
} from '../core/combat';
import {
  computeFlowField,
  computeSeparationVector,
  findSpawnStandTile,
  sampleFlowDirection,
  type FlowField,
  type SeparationBody,
} from '../core/flowField';
import { isInsideLanternLight } from '../core/defenses';
import { defenseTileKey, type GraveRecord, type PlacedDefenseState } from '../core/graves';
import {
  HEALING_SOUL_HP,
  LOOT_MAGNET_SPEED_PX,
  LOOT_PICKUP_RADIUS_PX,
  getDroppableRareItems,
  rollZombieLootDrops,
  type LootDropKind,
} from '../core/loot';
import {
  FAN_VOLLEY_SHOTS,
  getFanVolleyAngle,
  getSkillStats,
  isInShovelArc,
} from '../core/skills';
import {
  createNightSpawnerState,
  stepNightSpawner,
  type NightSpawnerState,
} from '../core/spawner';

const FLOW_FIELD_REFRESH_SEC = 0.2;
const PROJECTILE_SUBSTEP_PX = 14;
const HIT_FLASH_DURATION_SEC = 0.09;
const SPIT_WINDUP_SEC = 0.38;
const KNOCKBACK_DECAY_RATE = 10;
const KNOCKBACK_VELOCITY_MULT = 6.5;
const DAWN_MAGNET_SAFETY_CAP_SEC = 1.4;
const SHOVEL_SWING_SEC = 0.2;
const BURN_TICK_SEC = 0.5;
const BULLET_HIT_PADDING_PX = 7;
const BILE_HIT_RADIUS_PX = KEEPER_COLLISION_RADIUS_PX + 8;
const KEEPER_TORSO_OFFSET_Y = -14;

const ZOMBIE_ORIGIN_Y = 152 / 160;
const ZOMBIE_FOOT_OFFSET_Y = 6;

const DEPTH_TELEGRAPH = 18;
const DEPTH_LOOT = 9000;
const DEPTH_PLAYER_PROJECTILE = 14000;
const DEPTH_VFX = 14002;
const DEPTH_INDICATOR = 26000;
const DEPTH_FLOATING_TEXT = 26050;

const FONT_FAMILY = "'Courier New', Courier, monospace";

interface ArchetypeVisualSpec {
  readonly scale: number;
  readonly tint: number;
  readonly timeScale: number;
  readonly barWidth: number;
  readonly headOffsetY: number;
  readonly shadowWidth: number;
  readonly shadowHeight: number;
}

/**
 * TEMPORARY PLACEHOLDER (Option A): All 4 archetypes reuse `zombie_shambler_sheet`
 * with distinct scale, tint, and animation cadence until dedicated Nano Banana sheets
 * are delivered on Dec 25.
 */
const ARCHETYPE_VISUALS: Record<ZombieArchetypeId, ArchetypeVisualSpec> = {
  shambler: {
    scale: 0.48,
    tint: 0xffffff,
    timeScale: 1.0,
    barWidth: 30,
    headOffsetY: 70,
    shadowWidth: 28,
    shadowHeight: 11,
  },
  ghoul: {
    scale: 0.41,
    tint: 0x9fe6b8,
    timeScale: 1.45,
    barWidth: 28,
    headOffsetY: 60,
    shadowWidth: 24,
    shadowHeight: 10,
  },
  blight_spitter: {
    scale: 0.46,
    tint: 0xb8f26b,
    timeScale: 0.95,
    barWidth: 30,
    headOffsetY: 68,
    shadowWidth: 28,
    shadowHeight: 11,
  },
  dread_brute: {
    scale: 0.62,
    tint: 0xd98a8a,
    timeScale: 0.78,
    barWidth: 38,
    headOffsetY: 88,
    shadowWidth: 38,
    shadowHeight: 15,
  },
};

interface ActiveZombie {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  stats: EffectiveZombieStats;
  facing: FacingDirection;
  attackCooldownSec: number;
  spitWindupSec: number;
  hitFlashSec: number;
  knockVx: number;
  knockVy: number;
  isInLanternLight: boolean;
  isOnSpikes: boolean;
  spikeCooldownSec: number;
  burnDps: number;
  burnRemainingSec: number;
  burnTickSec: number;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  hpBarBg: Phaser.GameObjects.Rectangle;
  hpBarFill: Phaser.GameObjects.Rectangle;
  visual: ArchetypeVisualSpec;
}

interface PlayerBullet {
  x: number;
  y: number;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  damage: number;
  pierceCount: number;
  knockbackPx: number;
  burnDps: number;
  burnDurationSec: number;
  tracerLengthPx: number;
  /** Rare gun that fired the shot, for its damage bonus; skill shots have none. */
  rareFirearm: RareItemId | null;
  remainingRangePx: number;
  hitZombieIds: Set<number>;
}

interface EnemyBileOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  remainingRangePx: number;
  ageSec: number;
}

/** Shots of a Fan Volley that still have to leave the gun. */
interface PendingVolley {
  aimAngleRad: number;
  damage: number;
  nextShot: number;
  timerSec: number;
}

interface ShovelSwing {
  aimAngleRad: number;
  ageSec: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  size: number;
  ageSec: number;
  maxAgeSec: number;
}

interface MuzzleFlash {
  x: number;
  y: number;
  angleRad: number;
  ageSec: number;
  maxAgeSec: number;
}

interface LootPickup {
  kind: LootDropKind;
  rareItemId?: RareItemId;
  x: number;
  y: number;
  bobPhase: number;
  container: Phaser.GameObjects.Graphics;
}

interface FloatingText {
  textObj: Phaser.GameObjects.Text;
  startY: number;
  ageSec: number;
  durationSec: number;
}

/** An instant attack skill used this tick. */
export interface SkillAttack {
  readonly skillId: SkillId;
  readonly level: number;
}

/** What firing the equipped gun needs, by Day and by Night. */
export interface GunContext {
  readonly dtSec: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly input: InputState;
  readonly unlockedZone: ZoneId;
  readonly unlockedZones: ReadonlySet<ZoneId>;
  readonly ownedRareTools: readonly RareToolId[];
  readonly equippedFirearmId: FirearmId;
  readonly equippedRareFirearm: RareItemId | null;
  readonly firearmLevel: number;
  /** Evade Roll: nothing hurts the Keeper and the gun stays silent. */
  readonly isRolling: boolean;
}

export interface NightCombatUpdateContext extends GunContext {
  readonly placedDefenses: ReadonlyMap<string, PlacedDefenseState>;
  readonly spikeDamage: number;
  readonly lanternRadiusPx: number;
  readonly skillAttack: SkillAttack | null;
  /** Used for skills when the player is not aiming. */
  readonly facingAngleRad: number;
  /** Remaining Sanctuary Ward strength from 0 to 1. */
  readonly wardStrength: number;
  readonly camera: Phaser.Cameras.Scene2D.Camera;
  readonly screenShakeEnabled: boolean;
}

export interface GunTickResult {
  readonly isFiring: boolean;
  readonly aimAngleRad: number | null;
}

export interface NightCombatTickResult extends GunTickResult {
  /** Differs from the given position only if a wedged zombie had to nudge the Keeper. */
  readonly keeperX: number;
  readonly keeperY: number;
  readonly keeperDamageTaken: number;
  readonly keeperHealedHp: number;
  readonly relicsCollected: number;
  readonly rareItemsCollected: readonly RareItemId[];
  readonly zombiesSlainThisTick: number;
  /** Durability lost by each Iron Spikes this tick. */
  readonly spikeWear: ReadonlyMap<string, number>;
  readonly zombiesRemaining: number;
  readonly keeperIframeSec: number;
  readonly dawnReady: boolean;
}

const NO_WEAR: ReadonlyMap<string, number> = new Map();

function resolveFacingDirection(
  x: number,
  y: number,
  fallback: FacingDirection,
): FacingDirection {
  if (Math.abs(x) < 0.08 && Math.abs(y) < 0.08) {
    return fallback;
  }
  if (Math.abs(x) >= Math.abs(y)) {
    return x < 0 ? 'left' : 'right';
  }
  return y < 0 ? 'up' : 'down';
}

function buildUnlockedZonesKey(
  unlockedZone: ZoneId,
  unlockedZones: ReadonlySet<ZoneId>,
): string {
  const parts: number[] = [unlockedZone];
  for (let z = 1; z <= 5; z++) {
    if (unlockedZones.has(z as ZoneId)) {
      parts.push(z);
    }
  }
  return parts.join(',');
}

/**
 * Self-contained Night Combat simulation and Phaser visual manager.
 * Drives flow-field pathing, staggered grave eruption telegraphs, all 4 zombie
 * archetypes (Option A placeholders), full-silhouette bullet hit detection fired
 * from the Keeper's chest, enemy bile projectiles, floating damage numbers,
 * loot drops with Dawn auto-magnetization, and the off-screen last-zombie chevron.
 */
export class NightCombatManager {
  private readonly scene: Phaser.Scene;
  private readonly map: GraveyardMapData;

  private readonly telegraphGraphics: Phaser.GameObjects.Graphics;
  private readonly projectileGraphics: Phaser.GameObjects.Graphics;
  private readonly vfxGraphics: Phaser.GameObjects.Graphics;
  private readonly indicatorGraphics: Phaser.GameObjects.Graphics;

  private spawnerState: NightSpawnerState = createNightSpawnerState([]);
  private flowField: FlowField | null = null;
  private flowFieldTimerSec = 0;
  private lastPlayerTileX = -1;
  private lastPlayerTileY = -1;
  private lastUnlockedZonesKey = '';

  private zombies: ActiveZombie[] = [];
  private bullets: PlayerBullet[] = [];
  private bileOrbs: EnemyBileOrb[] = [];
  private sparks: SparkParticle[] = [];
  private muzzleFlashes: MuzzleFlash[] = [];
  private lootDrops: LootPickup[] = [];
  private floatingTexts: FloatingText[] = [];
  private readonly separationBuffer: SeparationBody[] = [];

  private nextZombieId = 1;
  private volley: PendingVolley | null = null;
  private shovelSwing: ShovelSwing | null = null;
  private slainThisTick = 0;
  private lanterns: readonly PlacedDefenseState[] = [];
  private lanternSource: ReadonlyMap<string, PlacedDefenseState> | null = null;
  private fireCooldownSec = 0;
  private keeperIframeSec = 0;
  private animTimeSec = 0;
  private dawnMagnetActive = false;
  private dawnMagnetElapsedSec = 0;
  private active = false;
  private destroyed = false;

  constructor(scene: Phaser.Scene, map: GraveyardMapData) {
    this.scene = scene;
    this.map = map;

    this.telegraphGraphics = scene.add.graphics();
    this.telegraphGraphics.setDepth(DEPTH_TELEGRAPH);

    this.projectileGraphics = scene.add.graphics();
    this.projectileGraphics.setDepth(DEPTH_PLAYER_PROJECTILE);

    this.vfxGraphics = scene.add.graphics();
    this.vfxGraphics.setDepth(DEPTH_VFX);

    this.indicatorGraphics = scene.add.graphics();
    this.indicatorGraphics.setScrollFactor(0);
    this.indicatorGraphics.setDepth(DEPTH_INDICATOR);
  }

  beginNight(
    activeUnconsecratedGraves: readonly GraveRecord[],
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
  ): void {
    this.reset();
    this.active = true;
    this.spawnerState = createNightSpawnerState(activeUnconsecratedGraves);
    this.lastUnlockedZonesKey = buildUnlockedZonesKey(unlockedZone, unlockedZones);
    this.flowField = null;
    this.flowFieldTimerSec = 0;
    this.lastPlayerTileX = -1;
    this.lastPlayerTileY = -1;
  }

  update(ctx: NightCombatUpdateContext): NightCombatTickResult {
    if (this.destroyed || !this.active) {
      return {
        keeperX: ctx.playerX,
        keeperY: ctx.playerY,
        keeperDamageTaken: 0,
        keeperHealedHp: 0,
        relicsCollected: 0,
        rareItemsCollected: [],
        zombiesSlainThisTick: 0,
        spikeWear: NO_WEAR,
        zombiesRemaining: 0,
        keeperIframeSec: 0,
        isFiring: false,
        aimAngleRad: null,
        dawnReady: false,
      };
    }

    const dt = this.tickGunTimers(ctx.dtSec);
    this.keeperIframeSec = Math.max(0, this.keeperIframeSec - dt);

    let keeperDamageTaken = 0;
    let keeperHealedHp = 0;
    let relicsCollected = 0;
    const rareItemsCollected: RareItemId[] = [];
    this.slainThisTick = 0;

    // 1. Refresh BFS Flow-Field at 5 Hz or when Keeper changes tile / unlocked zones change.
    this.refreshFlowFieldIfNeeded(
      dt,
      ctx.playerX,
      ctx.playerY,
      ctx.unlockedZone,
      ctx.unlockedZones,
    );

    // 2. Step staggered cluster grave spawner & spawn erupted zombies.
    const spawnerStep = stepNightSpawner(this.spawnerState, dt, this.zombies.length);
    this.spawnerState = spawnerStep.state;
    for (const grave of spawnerStep.spawnedGraves) {
      this.spawnZombieFromGrave(grave, ctx.unlockedZone, ctx.unlockedZones);
    }
    this.renderGraveTelegraphs();

    // 3. Resolve twin-stick aim angle from the Keeper's chest (NO auto-aim).
    const inputAngleRad = this.resolveAimAngle(ctx.input, ctx.playerX, ctx.playerY);
    const aimAngleRad = inputAngleRad ?? (ctx.skillAttack ? ctx.facingAngleRad : null);
    if (ctx.skillAttack !== null && aimAngleRad !== null) {
      this.startSkillAttack(ctx.skillAttack, aimAngleRad, ctx);
    }
    this.stepVolley(dt, ctx.playerX, ctx.playerY);
    const isFiring = this.stepGun(ctx, inputAngleRad);

    // 4. Update living zombies (flow-field, separation, melee & blight spitter ranged AI).
    const applyDamageToKeeper = (amount: number): void => {
      if (amount <= 0 || this.keeperIframeSec > 0 || ctx.isRolling) {
        return;
      }
      keeperDamageTaken += amount;
      this.keeperIframeSec = KEEPER_HIT_IFRAMES_SEC;
      if (ctx.screenShakeEnabled) {
        ctx.camera.shake(120, 0.004);
      }
    };

    const spikeWear = this.updateZombieEffects(dt, ctx);
    this.updateZombies(dt, ctx);

    // Contact is judged on final positions, so what hurts is what is seen touching.
    const keeper = this.createKeeperBody(ctx.playerX, ctx.playerY);
    resolveBodies(
      this.zombies,
      ctx.isRolling ? null : keeper,
      this.createWallMover(ctx.unlockedZone, ctx.unlockedZones),
    );
    this.applyContactDamage(keeper, applyDamageToKeeper);
    this.syncZombieVisuals();

    // 5. Step player bullets (sub-stepped <= 14px to prevent body/wall tunneling).
    this.updatePlayerBullets(
      dt,
      ctx.unlockedZone,
      ctx.unlockedZones,
      ctx.ownedRareTools,
    );

    // 6. Step enemy toxic bile orbs (blocked by walls/buildings/locked gates, passes over plots).
    this.updateBileOrbs(dt, ctx, applyDamageToKeeper);

    // 7. Update loot drops & Dawn auto-magnetization.
    if (this.spawnerState.isComplete && this.zombies.length === 0) {
      this.dawnMagnetActive = true;
    }
    const lootResult = this.updateLootDrops(dt, ctx.playerX, ctx.playerY);
    relicsCollected += lootResult.relics;
    keeperHealedHp += lootResult.healedHp;
    for (const rareId of lootResult.rareItems) {
      rareItemsCollected.push(rareId);
    }

    // 8. Render projectiles, muzzle flashes, sparks, floating texts & last-zombie chevron.
    this.renderProjectiles();
    this.updateAndRenderVfx(dt);
    this.renderSkillEffects(dt, ctx);
    this.updateFloatingTexts(dt);
    this.renderLastZombieIndicator(ctx.camera);

    const unspawnedCount = Math.max(
      0,
      this.spawnerState.totalExpectedZombies - this.spawnerState.spawnedCount,
    );
    const zombiesRemaining = this.zombies.length + unspawnedCount;
    const dawnReady =
      this.spawnerState.isComplete &&
      this.zombies.length === 0 &&
      this.lootDrops.length === 0;

    return {
      keeperX: keeper.x,
      keeperY: keeper.y,
      keeperDamageTaken,
      keeperHealedHp,
      relicsCollected,
      rareItemsCollected,
      zombiesSlainThisTick: this.slainThisTick,
      spikeWear,
      zombiesRemaining,
      keeperIframeSec: this.keeperIframeSec,
      isFiring: isFiring || ctx.skillAttack !== null,
      aimAngleRad,
      dawnReady,
    };
  }

  /** By Day only the gun works: bullets, wall impacts and flashes, with no night rules. */
  updateDay(ctx: GunContext): GunTickResult {
    if (this.destroyed || this.active) {
      return { isFiring: false, aimAngleRad: null };
    }
    const dt = this.tickGunTimers(ctx.dtSec);
    const aimAngleRad = this.resolveAimAngle(ctx.input, ctx.playerX, ctx.playerY);
    const isFiring = this.stepGun(ctx, aimAngleRad);
    this.updatePlayerBullets(dt, ctx.unlockedZone, ctx.unlockedZones, ctx.ownedRareTools);
    this.renderProjectiles();
    this.updateAndRenderVfx(dt);
    return { isFiring, aimAngleRad };
  }

  /** The Keeper's walking step, blocked by zombies (not used while rolling). */
  moveKeeper(
    x: number,
    y: number,
    dx: number,
    dy: number,
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
  ): { x: number; y: number } {
    return moveKeeperAmongBodies(
      this.createKeeperBody(x, y),
      dx,
      dy,
      this.zombies,
      this.createWallMover(unlockedZone, unlockedZones),
    );
  }

  private tickGunTimers(dtSec: number): number {
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    this.animTimeSec += dt;
    this.fireCooldownSec = Math.max(0, this.fireCooldownSec - dt);
    return dt;
  }

  /** Fires the equipped gun if the trigger is held. Returns whether it is being fired. */
  private stepGun(ctx: GunContext, aimAngleRad: number | null): boolean {
    if (!ctx.input.isFiring || aimAngleRad === null || ctx.isRolling) {
      return false;
    }
    if (this.fireCooldownSec <= 0) {
      this.firePlayerWeapon(
        ctx.playerX,
        ctx.playerY,
        aimAngleRad,
        ctx.equippedFirearmId,
        ctx.firearmLevel,
        ctx.equippedRareFirearm,
      );
    }
    return true;
  }

  private createKeeperBody(x: number, y: number): KeeperBody {
    return { x, y, radius: KEEPER_BODY_RADIUS_PX, halfW: KEEPER_HALF_W, halfH: KEEPER_HALF_H };
  }

  private createWallMover(unlockedZone: ZoneId, unlockedZones: ReadonlySet<ZoneId>): WallMover {
    return (x, y, dx, dy, halfW, halfH) =>
      moveWithTileCollision(this.map, x, y, dx, dy, halfW, halfH, unlockedZone, unlockedZones);
  }

  reset(): void {
    for (const z of this.zombies) {
      z.sprite.destroy();
      z.shadow.destroy();
      z.hpBarBg.destroy();
      z.hpBarFill.destroy();
    }
    this.zombies = [];

    for (const drop of this.lootDrops) {
      drop.container.destroy();
    }
    this.lootDrops = [];

    for (const ft of this.floatingTexts) {
      ft.textObj.destroy();
    }
    this.floatingTexts = [];

    this.bullets = [];
    this.bileOrbs = [];
    this.sparks = [];
    this.muzzleFlashes = [];
    this.separationBuffer.length = 0;

    this.spawnerState = createNightSpawnerState([]);
    this.flowField = null;
    this.flowFieldTimerSec = 0;
    this.lastPlayerTileX = -1;
    this.lastPlayerTileY = -1;
    this.lastUnlockedZonesKey = '';
    this.volley = null;
    this.shovelSwing = null;
    this.lanterns = [];
    this.lanternSource = null;
    this.fireCooldownSec = 0;
    this.keeperIframeSec = 0;
    this.dawnMagnetActive = false;
    this.dawnMagnetElapsedSec = 0;
    this.active = false;

    if (!this.destroyed) {
      this.telegraphGraphics.clear();
      this.projectileGraphics.clear();
      this.vfxGraphics.clear();
      this.indicatorGraphics.clear();
    }
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.reset();
    this.destroyed = true;
    this.telegraphGraphics.destroy();
    this.projectileGraphics.destroy();
    this.vfxGraphics.destroy();
    this.indicatorGraphics.destroy();
  }

  private refreshFlowFieldIfNeeded(
    dt: number,
    playerX: number,
    playerY: number,
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
  ): void {
    this.flowFieldTimerSec -= dt;
    const playerTileX = Math.floor(playerX / TILE_SIZE);
    const playerTileY = Math.floor(playerY / TILE_SIZE);
    const zonesKey = buildUnlockedZonesKey(unlockedZone, unlockedZones);

    if (
      this.flowField !== null &&
      this.flowFieldTimerSec > 0 &&
      playerTileX === this.lastPlayerTileX &&
      playerTileY === this.lastPlayerTileY &&
      zonesKey === this.lastUnlockedZonesKey
    ) {
      return;
    }

    this.flowField = computeFlowField(
      this.map,
      playerTileX,
      playerTileY,
      unlockedZone,
      unlockedZones,
    );
    this.flowFieldTimerSec = FLOW_FIELD_REFRESH_SEC;
    this.lastPlayerTileX = playerTileX;
    this.lastPlayerTileY = playerTileY;
    this.lastUnlockedZonesKey = zonesKey;
  }

  private spawnZombieFromGrave(
    grave: GraveRecord,
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
  ): void {
    const plot = this.map.plots.find((p) => p.plotId === grave.plotId);
    const standTile = findSpawnStandTile(
      this.map,
      grave.tileX,
      grave.tileY,
      unlockedZone,
      unlockedZones,
      plot?.width,
      plot?.height,
    );
    const x = (standTile.x + 0.5) * TILE_SIZE;
    const y = (standTile.y + 0.5) * TILE_SIZE;
    const stats = computeEffectiveZombieStats(
      grave.zombieArchetype,
      grave.zoneId,
      grave.plotTier,
      grave.toolWeakeningPct,
    );
    const visual = ARCHETYPE_VISUALS[grave.zombieArchetype];

    const shadow = this.scene.add.ellipse(
      x,
      y + ZOMBIE_FOOT_OFFSET_Y,
      visual.shadowWidth,
      visual.shadowHeight,
      0x000000,
      0.42,
    );
    shadow.setDepth(Math.round(y) - 1);

    const sprite = this.scene.add.sprite(
      x,
      y + ZOMBIE_FOOT_OFFSET_Y,
      'zombie_shambler_sheet',
      0,
    );
    sprite.setOrigin(0.5, ZOMBIE_ORIGIN_Y);
    sprite.setScale(visual.scale);
    sprite.setTint(visual.tint);
    sprite.anims.timeScale = visual.timeScale;
    sprite.setDepth(Math.round(y));
    sprite.play('zombie_shambler_walk_down');

    const barY = y - visual.headOffsetY;
    const hpBarBg = this.scene.add.rectangle(x, barY, visual.barWidth + 2, 5, 0x0b0c10, 0.92);
    hpBarBg.setDepth(Math.round(y) + 2);
    hpBarBg.setStrokeStyle(1, 0x262933, 0.9);

    const hpBarFill = this.scene.add.rectangle(
      x - visual.barWidth * 0.5,
      barY,
      visual.barWidth,
      3,
      0xd9434b,
      1,
    );
    hpBarFill.setOrigin(0, 0.5);
    hpBarFill.setDepth(Math.round(y) + 3);

    this.zombies.push({
      id: this.nextZombieId++,
      x,
      y,
      radius: stats.collisionRadiusPx,
      hp: stats.maxHp,
      stats,
      facing: 'down',
      attackCooldownSec: 0.35,
      spitWindupSec: 0,
      hitFlashSec: 0,
      knockVx: 0,
      knockVy: 0,
      isInLanternLight: false,
      isOnSpikes: false,
      spikeCooldownSec: 0,
      burnDps: 0,
      burnRemainingSec: 0,
      burnTickSec: 0,
      sprite,
      shadow,
      hpBarBg,
      hpBarFill,
      visual,
    });

    // Brief eerie dirt burst when erupting from the grave.
    this.spawnSparks(x, y, 0x6dd985, 6, 95, 0.28);
  }

  private renderGraveTelegraphs(): void {
    const g = this.telegraphGraphics;
    g.clear();

    for (const entry of this.spawnerState.activeTelegraphs) {
      const plot = this.map.plots.find((p) => p.plotId === entry.grave.plotId);
      const cx = (entry.grave.tileX + (plot?.width ?? 1) / 2) * TILE_SIZE;
      const cy = (entry.grave.tileY + (plot?.height ?? 1) / 2) * TILE_SIZE;
      const progress = Math.max(0, Math.min(1, 1 - entry.remainingSec / entry.durationSec));
      const pulse = 0.5 + 0.5 * Math.sin(this.animTimeSec * (10 + progress * 14));
      const jitterX = Math.sin(this.animTimeSec * 42 + entry.grave.tileX) * 2.2 * progress;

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

  private resolveAimAngle(
    input: InputState,
    playerX: number,
    playerY: number,
  ): number | null {
    if (input.inputMode === 'desktop' && input.aimWorld !== null) {
      const dx = input.aimWorld.x - playerX;
      const dy = input.aimWorld.y - (playerY - KEEPER_MUZZLE_HEIGHT_PX);
      if (Math.hypot(dx, dy) > 2) {
        return Math.atan2(dy, dx);
      }
    }
    if (input.hasAimInput && Math.hypot(input.aim.x, input.aim.y) > 0.05) {
      return Math.atan2(input.aim.y, input.aim.x);
    }
    return null;
  }

  private startSkillAttack(
    { skillId, level }: SkillAttack,
    aimAngleRad: number,
    ctx: NightCombatUpdateContext,
  ): void {
    const { power } = getSkillStats(skillId, level);
    if (skillId === 'fan_volley') {
      this.volley = { aimAngleRad, damage: power, nextShot: 0, timerSec: 0 };
    } else if (skillId === 'shovel_sweep') {
      this.shovelSwing = { aimAngleRad, ageSec: 0 };
      this.hitWithShovel(aimAngleRad, power, ctx);
    }
  }

  private hitWithShovel(
    aimAngleRad: number,
    damage: number,
    ctx: NightCombatUpdateContext,
  ): void {
    for (let zi = this.zombies.length - 1; zi >= 0; zi--) {
      const z = this.zombies[zi]!;
      const dx = z.x - ctx.playerX;
      const dy = z.y - ctx.playerY;
      const isHit =
        isInShovelArc(dx, dy, aimAngleRad, z.stats.collisionRadiusPx) &&
        hasProjectileLineOfSight(
          this.map,
          ctx.playerX,
          ctx.playerY,
          z.x,
          z.y,
          ctx.unlockedZone,
          ctx.unlockedZones,
        );
      if (!isHit) {
        continue;
      }
      const pushAngle = Math.hypot(dx, dy) > 1 ? Math.atan2(dy, dx) : aimAngleRad;
      this.pushZombie(z, pushAngle, SKILLS.shovel_sweep.knockbackPx ?? 0);
      this.spawnSparks(z.x, z.y - 24, 0xe8edf5, 6, 150, 0.22);
      this.damageZombieAtIndex(
        zi,
        this.scaleDamageInLight(z, damage),
        '#f4f7ff',
        ctx.ownedRareTools,
      );
    }
  }

  private pushZombie(z: ActiveZombie, angleRad: number, knockbackPx: number): void {
    const impulse =
      computeKnockbackImpulse(knockbackPx, z.stats.knockbackResistance) * KNOCKBACK_VELOCITY_MULT;
    z.knockVx += Math.cos(angleRad) * impulse;
    z.knockVy += Math.sin(angleRad) * impulse;
  }

  /** Fires the shots of a Fan Volley one after another, sweeping across the fan. */
  private stepVolley(dt: number, playerX: number, playerY: number): void {
    const { volley } = this;
    if (volley === null) {
      return;
    }
    const def = SKILLS.fan_volley;
    volley.timerSec -= dt;
    while (volley.timerSec <= 0 && volley.nextShot < FAN_VOLLEY_SHOTS) {
      const angleRad = getFanVolleyAngle(volley.aimAngleRad, volley.nextShot);
      const x = playerX;
      const y = playerY - KEEPER_MUZZLE_HEIGHT_PX;
      this.bullets.push({
        x,
        y,
        startX: x,
        startY: y,
        vx: Math.cos(angleRad) * FIREARMS.revolver.projectileSpeedPx,
        vy: Math.sin(angleRad) * FIREARMS.revolver.projectileSpeedPx,
        damage: volley.damage,
        pierceCount: 0,
        knockbackPx: def.knockbackPx ?? 0,
        burnDps: 0,
        burnDurationSec: 0,
        tracerLengthPx: 26,
        rareFirearm: null,
        remainingRangePx: def.rangePx,
        hitZombieIds: new Set<number>(),
      });
      this.muzzleFlashes.push({
        x: x + Math.cos(angleRad) * 26,
        y: y + Math.sin(angleRad) * 26,
        angleRad,
        ageSec: 0,
        maxAgeSec: 0.075,
      });
      volley.nextShot += 1;
      volley.timerSec += def.durationSec / FAN_VOLLEY_SHOTS;
    }
    if (volley.nextShot >= FAN_VOLLEY_SHOTS) {
      this.volley = null;
    }
  }

  private renderSkillEffects(dt: number, ctx: NightCombatUpdateContext): void {
    const g = this.vfxGraphics;

    if (this.shovelSwing !== null) {
      const swing = this.shovelSwing;
      swing.ageSec += dt;
      const progress = Math.min(1, swing.ageSec / SHOVEL_SWING_SEC);
      const halfArc = (70 * Math.PI) / 180;
      const start = swing.aimAngleRad - halfArc;
      const end = start + halfArc * 2 * progress;
      const y = ctx.playerY - 20;
      for (const [radius, width, alpha] of [
        [SKILLS.shovel_sweep.rangePx - 8, 10, 0.35],
        [SKILLS.shovel_sweep.rangePx - 22, 18, 0.22],
        [SKILLS.shovel_sweep.rangePx - 4, 3, 0.95],
      ] as const) {
        g.lineStyle(width, 0xe8edf5, alpha * (1.15 - progress));
        g.beginPath();
        g.arc(ctx.playerX, y, radius, start, end);
        g.strokePath();
      }
      if (progress >= 1) {
        this.shovelSwing = null;
      }
    }

    if (ctx.wardStrength > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(this.animTimeSec * 6);
      const y = ctx.playerY - 34;
      g.fillStyle(0x9fd8ff, 0.08 + ctx.wardStrength * 0.12);
      g.fillCircle(ctx.playerX, y, 50);
      g.lineStyle(3, 0xd8f1ff, 0.35 + ctx.wardStrength * 0.45 + pulse * 0.1);
      g.strokeCircle(ctx.playerX, y, 50 + pulse * 2);
    }
  }

  private firePlayerWeapon(
    playerX: number,
    playerY: number,
    aimAngleRad: number,
    firearmId: FirearmId,
    firearmLevel: number,
    equippedRareFirearm: RareItemId | null,
  ): void {
    const firearmDef = FIREARMS[firearmId];
    this.fireCooldownSec = 1 / firearmDef.fireRatePerSec;

    // Fire from the Keeper's chest, where the weapon is held, exactly along the aim line; starting
    // at the body's center line means shots never spawn behind point-blank zombies.
    const fireOriginX = playerX;
    const fireOriginY = playerY - KEEPER_MUZZLE_HEIGHT_PX;
    const muzzleX = fireOriginX + Math.cos(aimAngleRad) * 26;
    const muzzleY = fireOriginY + Math.sin(aimAngleRad) * 26;

    const specs = computeWeaponShotSpecs(
      firearmId,
      firearmLevel,
      aimAngleRad,
      equippedRareFirearm,
    );

    for (const spec of specs) {
      this.bullets.push({
        x: fireOriginX,
        y: fireOriginY,
        startX: fireOriginX,
        startY: fireOriginY,
        vx: Math.cos(spec.angleRad) * spec.speedPx,
        vy: Math.sin(spec.angleRad) * spec.speedPx,
        damage: spec.damage,
        pierceCount: spec.pierceCount,
        knockbackPx: spec.knockbackPx,
        burnDps: spec.burnDps,
        burnDurationSec: spec.burnDurationSec,
        tracerLengthPx: firearmId === 'crossbow' ? 36 : 22,
        rareFirearm: equippedRareFirearm,
        remainingRangePx: spec.rangePx,
        hitZombieIds: new Set<number>(),
      });
    }

    this.muzzleFlashes.push({
      x: muzzleX,
      y: muzzleY,
      angleRad: aimAngleRad,
      ageSec: 0,
      maxAgeSec: 0.075,
    });
  }

  /** Applies placed defenses and burning, and returns the durability each Iron Spikes lost. */
  private updateZombieEffects(
    dt: number,
    ctx: NightCombatUpdateContext,
  ): ReadonlyMap<string, number> {
    if (this.lanternSource !== ctx.placedDefenses) {
      this.lanternSource = ctx.placedDefenses;
      this.lanterns = [...ctx.placedDefenses.values()].filter((d) => d.type === 'lantern_post');
    }
    let spikeWear: Map<string, number> | null = null;

    for (let zi = this.zombies.length - 1; zi >= 0; zi--) {
      const z = this.zombies[zi]!;
      z.isInLanternLight = isInsideLanternLight(z.x, z.y, this.lanterns, ctx.lanternRadiusPx);
      z.spikeCooldownSec = Math.max(0, z.spikeCooldownSec - dt);

      const key = defenseTileKey(Math.floor(z.x / TILE_SIZE), Math.floor(z.y / TILE_SIZE));
      const defense = ctx.placedDefenses.get(key);
      const wear = spikeWear?.get(key) ?? 0;
      z.isOnSpikes = defense?.type === 'iron_spikes' && wear < defense.durability;
      if (z.isOnSpikes && z.spikeCooldownSec <= 0) {
        spikeWear ??= new Map();
        spikeWear.set(key, wear + 1);
        z.spikeCooldownSec = DEFENSES.iron_spikes.tickIntervalSec ?? 0.6;
        const damage = this.scaleDamageInLight(z, ctx.spikeDamage);
        if (this.damageZombieAtIndex(zi, damage, '#d8dde6', ctx.ownedRareTools)) {
          continue;
        }
      }

      if (z.burnRemainingSec > 0) {
        z.burnRemainingSec -= dt;
        z.burnTickSec += dt;
        if (z.burnTickSec >= BURN_TICK_SEC - 1e-6) {
          z.burnTickSec -= BURN_TICK_SEC;
          this.spawnSparks(z.x, z.y - 24, 0xff8a3d, 4, 60, 0.3);
          const damage = this.scaleDamageInLight(z, z.burnDps * BURN_TICK_SEC);
          this.damageZombieAtIndex(zi, damage, '#ff9a4d', ctx.ownedRareTools);
        }
      } else {
        z.burnTickSec = 0;
      }
    }
    return spikeWear ?? NO_WEAR;
  }

  private scaleDamageInLight(z: ActiveZombie, damage: number): number {
    return computeDamageAgainstZombie(damage, z.stats.archetypeId, null, z.isInLanternLight);
  }

  private resolveZombieSpeed(z: ActiveZombie): number {
    if (!z.isOnSpikes && !z.isInLanternLight) {
      return z.stats.speedPx;
    }
    return applySpeedModifiers(
      z.stats.speedPx,
      [
        z.isOnSpikes ? 1 - DEFENSES.iron_spikes.slowPct : 1,
        z.isInLanternLight ? 1 - DEFENSES.lantern_post.slowPct : 1,
      ],
      ZOMBIE_ARCHETYPES[z.stats.archetypeId].speedPx,
    );
  }

  /** Shows the damage and removes the zombie if it dies. Returns whether it died. */
  private damageZombieAtIndex(
    index: number,
    damage: number,
    color: string,
    ownedRareTools: readonly RareToolId[],
  ): boolean {
    const z = this.zombies[index]!;
    z.hp -= damage;
    z.hitFlashSec = HIT_FLASH_DURATION_SEC;
    z.sprite.setTintFill(0xffffff);
    this.spawnFloatingText(
      z.x + (Math.random() - 0.5) * 14,
      z.y - z.visual.headOffsetY - 8,
      `${damage}`,
      color,
      15,
    );
    if (z.hp > 0) {
      return false;
    }
    this.killZombieAtIndex(index, ownedRareTools);
    this.slainThisTick += 1;
    return true;
  }

  private updateZombies(dt: number, ctx: NightCombatUpdateContext): void {
    const sep = this.separationBuffer;
    sep.length = 0;
    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i]!;
      sep.push({
        id: z.id,
        x: z.x,
        y: z.y,
        radius: z.stats.collisionRadiusPx + 4,
      });
    }

    const knockDecay = Math.exp(-KNOCKBACK_DECAY_RATE * dt);

    for (let i = 0; i < this.zombies.length; i++) {
      const z = this.zombies[i]!;
      z.attackCooldownSec = Math.max(0, z.attackCooldownSec - dt);

      if (z.hitFlashSec > 0) {
        z.hitFlashSec -= dt;
        if (z.hitFlashSec <= 0) {
          z.sprite.clearTint();
          z.sprite.setTint(z.visual.tint);
        }
      }

      const toPlayerX = ctx.playerX - z.x;
      const toPlayerY = ctx.playerY - z.y;
      const distToPlayer = Math.hypot(toPlayerX, toPlayerY);

      let moveVx = 0;
      let moveVy = 0;
      let holdingToSpit = false;

      if (z.stats.archetypeId === 'blight_spitter') {
        const inRange = distToPlayer <= (z.stats.attackRangePx ?? 0);
        const hasLos =
          inRange &&
          hasProjectileLineOfSight(
            this.map,
            z.x,
            z.y,
            ctx.playerX,
            ctx.playerY,
            ctx.unlockedZone,
            ctx.unlockedZones,
          );

        if (hasLos) {
          holdingToSpit = true;
          z.facing = resolveFacingDirection(toPlayerX, toPlayerY, z.facing);
          if (z.spitWindupSec > 0) {
            z.spitWindupSec -= dt;
            if (z.spitWindupSec <= 0) {
              this.spawnEnemyBileOrb(z, ctx.playerX, ctx.playerY);
              z.attackCooldownSec = z.stats.attackCooldownSec;
            }
          } else if (z.attackCooldownSec <= 0) {
            z.spitWindupSec = SPIT_WINDUP_SEC;
          }
        } else {
          z.spitWindupSec = 0;
        }
      }

      if (!holdingToSpit && this.flowField !== null) {
        const flowDir = sampleFlowDirection(
          this.flowField,
          this.map,
          z.x,
          z.y,
          ctx.playerX,
          ctx.playerY,
          ctx.unlockedZone,
          ctx.unlockedZones,
        );
        const push = computeSeparationVector(sep[i]!, sep, 1.0);
        let dirX = flowDir.x + push.x * 0.85;
        let dirY = flowDir.y + push.y * 0.85;
        const len = Math.hypot(dirX, dirY);
        const isAtKeeper =
          !ctx.isRolling && distToPlayer <= z.radius + KEEPER_BODY_RADIUS_PX + 1;
        if (isAtKeeper) {
          // Stop pressing, which would only jitter; still edge sideways to make room.
          const nx = toPlayerX / (distToPlayer || 1);
          const ny = toPlayerY / (distToPlayer || 1);
          const side = push.y * nx - push.x * ny;
          const speedPx = this.resolveZombieSpeed(z);
          moveVx = -ny * side * speedPx;
          moveVy = nx * side * speedPx;
          z.facing = resolveFacingDirection(nx, ny, z.facing);
        } else if (len > 0.05) {
          dirX /= len;
          dirY /= len;
          const speedPx = this.resolveZombieSpeed(z);
          moveVx = dirX * speedPx;
          moveVy = dirY * speedPx;
          z.facing = resolveFacingDirection(dirX, dirY, z.facing);
        }
      }

      const totalDx = (moveVx + z.knockVx) * dt;
      const totalDy = (moveVy + z.knockVy) * dt;
      if (totalDx !== 0 || totalDy !== 0) {
        const nextPos = moveWithTileCollision(
          this.map,
          z.x,
          z.y,
          totalDx,
          totalDy,
          z.stats.collisionRadiusPx,
          z.stats.collisionRadiusPx,
          ctx.unlockedZone,
          ctx.unlockedZones,
        );
        z.x = nextPos.x;
        z.y = nextPos.y;
      }

      z.knockVx *= knockDecay;
      z.knockVy *= knockDecay;
      if (Math.abs(z.knockVx) < 2) z.knockVx = 0;
      if (Math.abs(z.knockVy) < 2) z.knockVy = 0;
    }
  }

  private applyContactDamage(
    keeper: KeeperBody,
    applyDamageToKeeper: (amount: number) => void,
  ): void {
    for (const z of this.zombies) {
      if (
        z.stats.archetypeId !== 'blight_spitter' &&
        z.attackCooldownSec <= 0 &&
        isTouching(z, keeper)
      ) {
        applyDamageToKeeper(z.stats.damage);
        z.attackCooldownSec = z.stats.attackCooldownSec;
      }
    }
  }

  private syncZombieVisuals(): void {
    for (const z of this.zombies) {
      const depth = Math.round(z.y);
      z.shadow.setPosition(z.x, z.y + ZOMBIE_FOOT_OFFSET_Y);
      z.shadow.setDepth(depth - 1);

      z.sprite.setPosition(z.x, z.y + ZOMBIE_FOOT_OFFSET_Y);
      z.sprite.setDepth(depth);

      const animKey = `zombie_shambler_walk_${z.facing}`;
      if (z.sprite.anims.currentAnim?.key !== animKey) {
        z.sprite.play(animKey, true);
      }

      const barY = z.y - z.visual.headOffsetY;
      const hpRatio = Math.max(0, Math.min(1, z.hp / z.stats.maxHp));
      z.hpBarBg.setPosition(z.x, barY);
      z.hpBarBg.setDepth(depth + 2);
      z.hpBarFill.setPosition(z.x - z.visual.barWidth * 0.5, barY);
      z.hpBarFill.setDisplaySize(Math.max(1, z.visual.barWidth * hpRatio), 3);
      z.hpBarFill.setVisible(hpRatio > 0);
      z.hpBarFill.setDepth(depth + 3);
    }
  }

  private spawnEnemyBileOrb(z: ActiveZombie, targetX: number, targetY: number): void {
    const angle = Math.atan2(targetY + KEEPER_TORSO_OFFSET_Y - (z.y - 12), targetX - z.x);
    const speed = z.stats.projectileSpeedPx ?? 320;
    this.bileOrbs.push({
      x: z.x + Math.cos(angle) * 18,
      y: z.y - 12 + Math.sin(angle) * 18,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: z.stats.damage,
      remainingRangePx: (z.stats.attackRangePx ?? 0) * 1.35,
      ageSec: 0,
    });
  }

  private updatePlayerBullets(
    dt: number,
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
    ownedRareTools: readonly RareToolId[],
  ): void {
    for (let bi = this.bullets.length - 1; bi >= 0; bi--) {
      const b = this.bullets[bi]!;
      const stepTotalDist = Math.hypot(b.vx * dt, b.vy * dt);
      const subSteps = Math.max(1, Math.ceil(stepTotalDist / PROJECTILE_SUBSTEP_PX));
      const subDx = (b.vx * dt) / subSteps;
      const subDy = (b.vy * dt) / subSteps;
      const subDist = stepTotalDist / subSteps;

      let removeBullet = false;

      for (let s = 0; s < subSteps; s++) {
        b.x += subDx;
        b.y += subDy;
        b.remainingRangePx -= subDist;

        if (isBulletBlockedByCover(this.map, b.x, b.y, unlockedZone, unlockedZones)) {
          this.spawnSparks(b.x, b.y, 0xf2d079, 4, 120, 0.18);
          removeBullet = true;
          break;
        }

        // Check full-silhouette zombie body hitbox impacts.
        for (let zi = this.zombies.length - 1; zi >= 0; zi--) {
          const z = this.zombies[zi]!;
          if (b.hitZombieIds.has(z.id)) {
            continue;
          }
          if (
            !isBulletHittingZombie(
              b.x,
              b.y,
              z.x,
              z.y,
              z.stats.archetypeId,
              BULLET_HIT_PADDING_PX,
            )
          ) {
            continue;
          }

          b.hitZombieIds.add(z.id);
          const dmg = computeDamageAgainstZombie(
            b.damage,
            z.stats.archetypeId,
            b.rareFirearm,
            z.isInLanternLight,
          );
          this.pushZombie(z, Math.atan2(b.vy, b.vx), b.knockbackPx);

          if (b.burnDps > 0) {
            z.burnDps = b.burnDps;
            z.burnRemainingSec = b.burnDurationSec;
          }
          this.spawnSparks(b.x, b.y, 0xffd166, 5, 140, 0.2);
          this.damageZombieAtIndex(zi, dmg, '#ffe58f', ownedRareTools);

          if (b.hitZombieIds.size > b.pierceCount) {
            removeBullet = true;
            break;
          }
        }

        if (removeBullet || b.remainingRangePx <= 0) {
          removeBullet = true;
          break;
        }
      }

      if (removeBullet) {
        this.bullets.splice(bi, 1);
      }
    }
  }

  private killZombieAtIndex(index: number, ownedRareTools: readonly RareToolId[]): void {
    const z = this.zombies[index]!;
    this.zombies.splice(index, 1);

    this.spawnSparks(z.x, z.y - 12, 0xd9434b, 8, 130, 0.28);

    const drops = rollZombieLootDrops(
      z.stats.archetypeId,
      getDroppableRareItems(ownedRareTools, this.lootDrops),
    );
    for (let i = 0; i < drops.length; i++) {
      const spec = drops[i]!;
      const spreadAngle = i * 2.1 + Math.random() * Math.PI * 2;
      const offsetDist = drops.length > 1 ? 16 : 0;
      this.spawnLootPickup(
        spec.kind,
        z.x + Math.cos(spreadAngle) * offsetDist,
        z.y + Math.sin(spreadAngle) * offsetDist,
        spec.rareItemId,
      );
    }

    z.sprite.destroy();
    z.shadow.destroy();
    z.hpBarBg.destroy();
    z.hpBarFill.destroy();
  }

  private spawnLootPickup(
    kind: LootDropKind,
    x: number,
    y: number,
    rareItemId?: RareItemId,
  ): void {
    const g = this.scene.add.graphics();
    g.setDepth(DEPTH_LOOT);
    g.setPosition(x, y);

    if (kind === 'relic') {
      g.fillStyle(0xf5b942, 0.28);
      g.fillCircle(0, 0, 14);
      g.fillStyle(0xffe17d, 1);
      g.lineStyle(1.5, 0x3b2406, 1);
      g.beginPath();
      g.moveTo(0, -9);
      g.lineTo(7, 0);
      g.lineTo(0, 9);
      g.lineTo(-7, 0);
      g.closePath();
      g.fillPath();
      g.strokePath();
    } else if (kind === 'healing_soul') {
      g.fillStyle(0x63e6a0, 0.28);
      g.fillCircle(0, 0, 14);
      g.fillStyle(0x9bf5c2, 1);
      g.lineStyle(1.5, 0x11452b, 1);
      g.fillCircle(0, -1, 7);
      g.strokeCircle(0, -1, 7);
      g.fillStyle(0xe8fff2, 0.9);
      g.fillCircle(-2, -3, 2.5);
    } else {
      g.fillStyle(0xb983ff, 0.34);
      g.fillCircle(0, 0, 17);
      g.lineStyle(2, 0xffe48a, 0.95);
      g.strokeCircle(0, 0, 11);
      g.fillStyle(0xdfc2ff, 1);
      g.beginPath();
      g.moveTo(0, -10);
      g.lineTo(3, -3);
      g.lineTo(10, 0);
      g.lineTo(3, 3);
      g.lineTo(0, 10);
      g.lineTo(-3, 3);
      g.lineTo(-10, 0);
      g.lineTo(-3, -3);
      g.closePath();
      g.fillPath();
    }

    this.lootDrops.push({
      kind,
      rareItemId,
      x,
      y,
      bobPhase: Math.random() * Math.PI * 2,
      container: g,
    });
  }

  private updateLootDrops(
    dt: number,
    playerX: number,
    playerY: number,
  ): { relics: number; healedHp: number; rareItems: RareItemId[] } {
    let relics = 0;
    let healedHp = 0;
    const rareItems: RareItemId[] = [];

    if (this.dawnMagnetActive) {
      this.dawnMagnetElapsedSec += dt;
    }
    const forceCollectAll =
      this.dawnMagnetActive && this.dawnMagnetElapsedSec >= DAWN_MAGNET_SAFETY_CAP_SEC;

    for (let i = this.lootDrops.length - 1; i >= 0; i--) {
      const drop = this.lootDrops[i]!;
      drop.bobPhase += dt * 4.2;

      const dx = playerX - drop.x;
      const dy = playerY - drop.y;
      const dist = Math.hypot(dx, dy);

      if (this.dawnMagnetActive && dist > 1) {
        const step = Math.min(dist, LOOT_MAGNET_SPEED_PX * dt);
        drop.x += (dx / dist) * step;
        drop.y += (dy / dist) * step;
      }

      if (forceCollectAll || dist <= LOOT_PICKUP_RADIUS_PX) {
        if (drop.kind === 'relic') {
          relics += 1;
        } else if (drop.kind === 'healing_soul') {
          healedHp += HEALING_SOUL_HP;
          this.spawnFloatingText(playerX, playerY - 46, `+${HEALING_SOUL_HP}`, '#7ff2ab', 16);
        } else if (drop.kind === 'rare_item' && drop.rareItemId) {
          rareItems.push(drop.rareItemId);
        }
        drop.container.destroy();
        this.lootDrops.splice(i, 1);
        continue;
      }

      const bobOffset = Math.sin(drop.bobPhase) * 4;
      drop.container.setPosition(drop.x, drop.y + bobOffset);
      const pulseScale = 0.94 + Math.sin(drop.bobPhase * 1.3) * 0.08;
      drop.container.setScale(pulseScale);
    }

    return { relics, healedHp, rareItems };
  }

  private updateBileOrbs(
    dt: number,
    ctx: NightCombatUpdateContext,
    applyDamageToKeeper: (amount: number) => void,
  ): void {
    const keeperTorsoY = ctx.playerY + KEEPER_TORSO_OFFSET_Y;

    for (let i = this.bileOrbs.length - 1; i >= 0; i--) {
      const orb = this.bileOrbs[i]!;
      orb.ageSec += dt;

      const stepTotalDist = Math.hypot(orb.vx * dt, orb.vy * dt);
      const subSteps = Math.max(1, Math.ceil(stepTotalDist / PROJECTILE_SUBSTEP_PX));
      const subDx = (orb.vx * dt) / subSteps;
      const subDy = (orb.vy * dt) / subSteps;
      const subDist = stepTotalDist / subSteps;

      let removeOrb = false;

      for (let s = 0; s < subSteps; s++) {
        orb.x += subDx;
        orb.y += subDy;
        orb.remainingRangePx -= subDist;

        if (
          isPointBlockedForProjectile(
            this.map,
            orb.x,
            orb.y,
            ctx.unlockedZone,
            ctx.unlockedZones,
          )
        ) {
          this.spawnSparks(orb.x, orb.y, 0x9ef03c, 5, 100, 0.22);
          removeOrb = true;
          break;
        }

        if (
          Math.hypot(orb.x - ctx.playerX, orb.y - ctx.playerY) <= BILE_HIT_RADIUS_PX ||
          Math.hypot(orb.x - ctx.playerX, orb.y - keeperTorsoY) <= BILE_HIT_RADIUS_PX
        ) {
          applyDamageToKeeper(orb.damage);
          this.spawnSparks(orb.x, orb.y, 0xa8f542, 6, 110, 0.24);
          removeOrb = true;
          break;
        }

        if (orb.remainingRangePx <= 0) {
          removeOrb = true;
          break;
        }
      }

      if (removeOrb) {
        this.bileOrbs.splice(i, 1);
      }
    }
  }

  private renderProjectiles(): void {
    const g = this.projectileGraphics;
    g.clear();
    g.setDepth(DEPTH_PLAYER_PROJECTILE);

    // Enemy bile orbs (drawn first inside shared graphics layer).
    for (const orb of this.bileOrbs) {
      const pulse = 1 + Math.sin(orb.ageSec * 20) * 0.14;
      g.fillStyle(0x7fe82c, 0.28);
      g.fillCircle(orb.x, orb.y, 13 * pulse);
      g.fillStyle(0xa8ff47, 0.96);
      g.fillCircle(orb.x, orb.y, 6.5 * pulse);
      g.fillStyle(0xeaffc4, 1);
      g.fillCircle(orb.x - 1.5, orb.y - 1.5, 2.5);
    }

    // Player brass-gold bullet tracers (clamped to origin so frame-1 tracers never poke behind Keeper).
    for (const b of this.bullets) {
      const speed = Math.hypot(b.vx, b.vy) || 1;
      const traveled = Math.hypot(b.x - b.startX, b.y - b.startY);
      const outerLen = Math.min(b.tracerLengthPx, traveled);
      const innerLen = Math.min(b.tracerLengthPx * 0.55, traveled);

      g.lineStyle(4, 0xd99b26, 0.45);
      g.beginPath();
      g.moveTo(b.x - (b.vx / speed) * outerLen, b.y - (b.vy / speed) * outerLen);
      g.lineTo(b.x, b.y);
      g.strokePath();

      g.lineStyle(2, 0xfff0b3, 1);
      g.beginPath();
      g.moveTo(b.x - (b.vx / speed) * innerLen, b.y - (b.vy / speed) * innerLen);
      g.lineTo(b.x, b.y);
      g.strokePath();

      g.fillStyle(0xffffff, 1);
      g.fillCircle(b.x, b.y, 2.4);
    }
  }

  private spawnSparks(
    x: number,
    y: number,
    color: number,
    count: number,
    speedPx: number,
    maxAgeSec: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = speedPx * (0.45 + Math.random() * 0.75);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        color,
        size: 2 + Math.random() * 2,
        ageSec: 0,
        maxAgeSec: maxAgeSec * (0.7 + Math.random() * 0.5),
      });
    }
  }

  private updateAndRenderVfx(dt: number): void {
    const g = this.vfxGraphics;
    g.clear();

    // Blight Spitter toxic-lime charge telegraph glows.
    for (const z of this.zombies) {
      if (z.spitWindupSec > 0) {
        const progress = 1 - z.spitWindupSec / SPIT_WINDUP_SEC;
        const pulse = 0.65 + 0.35 * Math.sin(this.animTimeSec * 36);
        g.fillStyle(0xa8ff3e, (0.28 + progress * 0.45) * pulse);
        g.fillCircle(z.x, z.y - 24, 9 + progress * 8);
        g.lineStyle(2, 0xe8ffb0, 0.75);
        g.strokeCircle(z.x, z.y - 24, 10 + progress * 7);
      }
    }

    // Muzzle flashes.
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const f = this.muzzleFlashes[i]!;
      f.ageSec += dt;
      if (f.ageSec >= f.maxAgeSec) {
        this.muzzleFlashes.splice(i, 1);
        continue;
      }
      const alpha = 1 - f.ageSec / f.maxAgeSec;
      const r = 10 + (1 - alpha) * 8;
      g.fillStyle(0xffc94d, alpha * 0.75);
      g.fillCircle(f.x, f.y, r);
      g.fillStyle(0xfffbe0, alpha);
      g.fillCircle(f.x, f.y, r * 0.52);

      g.lineStyle(3, 0xffe699, alpha * 0.9);
      g.beginPath();
      g.moveTo(f.x, f.y);
      g.lineTo(f.x + Math.cos(f.angleRad) * (r + 12), f.y + Math.sin(f.angleRad) * (r + 12));
      g.strokePath();
    }

    // Hit / wall / death sparks.
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i]!;
      sp.ageSec += dt;
      if (sp.ageSec >= sp.maxAgeSec) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.88;
      sp.vy *= 0.88;
      const alpha = 1 - sp.ageSec / sp.maxAgeSec;
      g.fillStyle(sp.color, alpha);
      g.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    label: string,
    color: string,
    fontSize: number,
  ): void {
    const textObj = this.scene.add.text(x, y, label, {
      fontFamily: FONT_FAMILY,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
      stroke: '#0d0e12',
      strokeThickness: 3,
    });
    textObj.setOrigin(0.5, 0.5);
    textObj.setDepth(DEPTH_FLOATING_TEXT);

    this.floatingTexts.push({
      textObj,
      startY: y,
      ageSec: 0,
      durationSec: FLOATING_DAMAGE_DURATION_SEC,
    });
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i]!;
      ft.ageSec += dt;
      if (ft.ageSec >= ft.durationSec) {
        ft.textObj.destroy();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      const progress = ft.ageSec / ft.durationSec;
      ft.textObj.setY(ft.startY - progress * 34);
      ft.textObj.setAlpha(1 - progress * progress);
    }
  }

  private renderLastZombieIndicator(camera: Phaser.Cameras.Scene2D.Camera): void {
    const g = this.indicatorGraphics;
    g.clear();

    if (!this.spawnerState.isComplete || this.zombies.length !== 1) {
      return;
    }

    const camW = camera.width;
    const camH = camera.height;
    const zoom = camera.zoom > 0 ? camera.zoom : 1;
    if (camW <= 0 || camH <= 0) {
      return;
    }

    // Match DayNightLightingRenderer's zoom compensation for scrollFactor(0) objects.
    const viewW = camW / zoom;
    const viewH = camH / zoom;
    const offsetX = (camW - viewW) * 0.5;
    const offsetY = (camH - viewH) * 0.5;
    const worldView = camera.worldView;
    const viewLeft = worldView.width > 0 ? worldView.x : camera.scrollX;
    const viewTop = worldView.width > 0 ? worldView.y : camera.scrollY;

    const lastZombie = this.zombies[0]!;
    const indicator = computeScreenEdgeIndicator(
      lastZombie.x,
      lastZombie.y,
      viewLeft,
      viewTop,
      viewW,
      viewH,
      44,
    );
    if (!indicator.visible) {
      return;
    }

    const px = offsetX + indicator.screenX;
    const py = offsetY + indicator.screenY;
    const pulse = 1 + Math.sin(this.animTimeSec * 8) * 0.14;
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
}

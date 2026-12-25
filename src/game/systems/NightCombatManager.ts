import Phaser from 'phaser';
import {
  FIREARMS,
  SKILLS,
  TILE_SIZE,
  type FirearmId,
  type GraveyardMapData,
  type InputState,
  type RareItemId,
  type RareToolId,
  type ZoneId,
} from '../../data';
import {
  KEEPER_BODY_RADIUS_PX,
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
  computeDamageAgainstZombie,
  computeScreenEdgeIndicator,
  computeWeaponShotSpecs,
  hasProjectileLineOfSight,
  isBulletBlockedByCover,
  isBulletHittingZombie,
  KEEPER_MUZZLE_HEIGHT_PX,
  KEEPER_COLLISION_RADIUS_PX,
  KEEPER_HIT_IFRAMES_SEC,
} from '../core/combat';
import type { GraveRecord } from '../core/graves';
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
import { Effects } from './combat/Effects';
import { LootSystem } from './combat/LootSystem';
import { NO_WEAR, ZombieHorde } from './combat/ZombieHorde';
import type {
  ActiveZombie,
  GunContext,
  GunTickResult,
  KeeperHurt,
  NightCombatTickResult,
  NightCombatUpdateContext,
  SkillAttack,
} from './combat/types';

export type {
  GunContext,
  GunTickResult,
  NightCombatTickResult,
  NightCombatUpdateContext,
  SkillAttack,
} from './combat/types';

const PROJECTILE_SUBSTEP_PX = 14;
const SHOVEL_SWING_SEC = 0.2;
const BULLET_HIT_PADDING_PX = 7;
const BILE_HIT_RADIUS_PX = KEEPER_COLLISION_RADIUS_PX + 8;
const KEEPER_TORSO_OFFSET_Y = -14;

const DEPTH_TELEGRAPH = 18;
const DEPTH_PLAYER_PROJECTILE = 14000;
const DEPTH_INDICATOR = 26000;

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

/**
 * Self-contained Night Combat simulation and Phaser visual manager.
 * Drives flow-field pathing, staggered grave eruption telegraphs, all 4 zombie
 * archetypes (Option A placeholders), full-silhouette bullet hit detection fired
 * from the Keeper's chest, enemy bile projectiles, floating damage numbers,
 * loot drops with Dawn auto-magnetization, and the off-screen last-zombie chevron.
 */
export class NightCombatManager {
  private readonly map: GraveyardMapData;

  private readonly telegraphGraphics: Phaser.GameObjects.Graphics;
  private readonly projectileGraphics: Phaser.GameObjects.Graphics;
  private readonly indicatorGraphics: Phaser.GameObjects.Graphics;
  private readonly effects: Effects;
  private readonly loot: LootSystem;
  private readonly horde: ZombieHorde;

  private spawnerState: NightSpawnerState = createNightSpawnerState([]);

  private bullets: PlayerBullet[] = [];
  private bileOrbs: EnemyBileOrb[] = [];

  private volley: PendingVolley | null = null;
  private shovelSwing: ShovelSwing | null = null;
  private fireCooldownSec = 0;
  private animTimeSec = 0;
  private active = false;
  private destroyed = false;

  /** Damage to the Keeper in this tick; one reused object for everything that can hurt. */
  private readonly keeperHurt = {
    taken: 0,
    iframeSec: 0,
    ctx: null as NightCombatUpdateContext | null,
    hurt(amount: number): void {
      const ctx = this.ctx!;
      if (amount <= 0 || this.iframeSec > 0 || ctx.isRolling) {
        return;
      }
      this.taken += amount;
      this.iframeSec = KEEPER_HIT_IFRAMES_SEC;
      if (ctx.screenShakeEnabled) {
        ctx.camera.shake(120, 0.004);
      }
    },
  };

  private readonly spitBile = (z: ActiveZombie, targetX: number, targetY: number): void =>
    this.spawnEnemyBileOrb(z, targetX, targetY);

  constructor(scene: Phaser.Scene, map: GraveyardMapData) {
    this.map = map;

    this.telegraphGraphics = scene.add.graphics();
    this.telegraphGraphics.setDepth(DEPTH_TELEGRAPH);

    this.projectileGraphics = scene.add.graphics();
    this.projectileGraphics.setDepth(DEPTH_PLAYER_PROJECTILE);

    this.effects = new Effects(scene);
    this.loot = new LootSystem(scene, this.effects);
    this.horde = new ZombieHorde(scene, map, this.effects, this.loot);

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
    this.horde.beginNight(unlockedZone, unlockedZones);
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
    const hurt = this.keeperHurt;
    hurt.iframeSec = Math.max(0, hurt.iframeSec - dt);
    hurt.taken = 0;
    hurt.ctx = ctx;

    let keeperHealedHp = 0;
    let relicsCollected = 0;
    const rareItemsCollected: RareItemId[] = [];
    this.horde.slainThisTick = 0;

    // 1. Refresh BFS Flow-Field at 5 Hz or when Keeper changes tile / unlocked zones change.
    this.horde.refreshFlowFieldIfNeeded(
      dt,
      ctx.playerX,
      ctx.playerY,
      ctx.unlockedZone,
      ctx.unlockedZones,
    );

    // 2. Step staggered cluster grave spawner & spawn erupted zombies.
    const spawnerStep = stepNightSpawner(this.spawnerState, dt, this.horde.list.length);
    this.spawnerState = spawnerStep.state;
    for (const grave of spawnerStep.spawnedGraves) {
      this.horde.spawn(grave, ctx.unlockedZone, ctx.unlockedZones);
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
    const spikeWear = this.horde.applyEffects(dt, ctx);
    this.horde.move(dt, ctx, this.spitBile);

    // Contact is judged on final positions, so what hurts is what is seen touching.
    const keeper = this.createKeeperBody(ctx.playerX, ctx.playerY);
    resolveBodies(
      this.horde.list,
      ctx.isRolling ? null : keeper,
      this.createWallMover(ctx.unlockedZone, ctx.unlockedZones),
    );
    this.horde.contact(keeper, hurt);
    this.horde.syncViews();

    // 5. Step player bullets (sub-stepped <= 14px to prevent body/wall tunneling).
    this.updatePlayerBullets(
      dt,
      ctx.unlockedZone,
      ctx.unlockedZones,
      ctx.ownedRareTools,
    );

    // 6. Step enemy toxic bile orbs (blocked by walls/buildings/locked gates, passes over plots).
    this.updateBileOrbs(dt, ctx, hurt);

    // 7. Update loot drops & Dawn auto-magnetization.
    if (this.spawnerState.isComplete && this.horde.list.length === 0) {
      this.loot.startDawnMagnet();
    }
    const lootResult = this.loot.update(dt, ctx.playerX, ctx.playerY);
    relicsCollected += lootResult.relics;
    keeperHealedHp += lootResult.healedHp;
    for (const rareId of lootResult.rareItems) {
      rareItemsCollected.push(rareId);
    }

    // 8. Render projectiles, muzzle flashes, sparks, floating texts & last-zombie chevron.
    this.renderProjectiles();
    this.renderVfx(dt);
    this.renderSkillEffects(dt, ctx);
    this.effects.renderTexts(dt);
    this.renderLastZombieIndicator(ctx.camera);

    const unspawnedCount = Math.max(
      0,
      this.spawnerState.totalExpectedZombies - this.spawnerState.spawnedCount,
    );
    const zombiesRemaining = this.horde.list.length + unspawnedCount;
    const dawnReady =
      this.spawnerState.isComplete &&
      this.horde.list.length === 0 &&
      this.loot.count === 0;

    return {
      keeperX: keeper.x,
      keeperY: keeper.y,
      keeperDamageTaken: hurt.taken,
      keeperHealedHp,
      relicsCollected,
      rareItemsCollected,
      zombiesSlainThisTick: this.horde.slainThisTick,
      spikeWear,
      zombiesRemaining,
      keeperIframeSec: hurt.iframeSec,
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
    this.renderVfx(dt);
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
      this.horde.list,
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
    this.horde.clear();
    this.loot.clear();
    this.effects.clear();

    this.bullets = [];
    this.bileOrbs = [];

    this.spawnerState = createNightSpawnerState([]);
    this.volley = null;
    this.shovelSwing = null;
    this.fireCooldownSec = 0;
    this.keeperHurt.taken = 0;
    this.keeperHurt.iframeSec = 0;
    this.keeperHurt.ctx = null;
    this.active = false;

    if (!this.destroyed) {
      this.telegraphGraphics.clear();
      this.projectileGraphics.clear();
      this.effects.graphics.clear();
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
    this.effects.graphics.destroy();
    this.indicatorGraphics.destroy();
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
    for (let zi = this.horde.list.length - 1; zi >= 0; zi--) {
      const z = this.horde.list[zi]!;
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
      this.horde.push(z, pushAngle, SKILLS.shovel_sweep.knockbackPx ?? 0);
      this.effects.spark(z.x, z.y - 24, 0xe8edf5, 6, 150, 0.22);
      this.horde.damageAt(
        zi,
        this.horde.scaleDamageInLight(z, damage),
        '#f4f7ff',
        ctx.ownedRareTools,
      );
    }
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
      this.effects.flash(x + Math.cos(angleRad) * 26, y + Math.sin(angleRad) * 26, angleRad);
      volley.nextShot += 1;
      volley.timerSec += def.durationSec / FAN_VOLLEY_SHOTS;
    }
    if (volley.nextShot >= FAN_VOLLEY_SHOTS) {
      this.volley = null;
    }
  }

  private renderSkillEffects(dt: number, ctx: NightCombatUpdateContext): void {
    const g = this.effects.graphics;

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

    this.effects.flash(muzzleX, muzzleY, aimAngleRad);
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
          this.effects.spark(b.x, b.y, 0xf2d079, 4, 120, 0.18);
          removeBullet = true;
          break;
        }

        // Check full-silhouette zombie body hitbox impacts.
        for (let zi = this.horde.list.length - 1; zi >= 0; zi--) {
          const z = this.horde.list[zi]!;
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
          this.horde.push(z, Math.atan2(b.vy, b.vx), b.knockbackPx);

          if (b.burnDps > 0) {
            z.burnDps = b.burnDps;
            z.burnRemainingSec = b.burnDurationSec;
          }
          this.effects.spark(b.x, b.y, 0xffd166, 5, 140, 0.2);
          this.horde.damageAt(zi, dmg, '#ffe58f', ownedRareTools);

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

  private updateBileOrbs(
    dt: number,
    ctx: NightCombatUpdateContext,
    hurt: KeeperHurt,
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
          this.effects.spark(orb.x, orb.y, 0x9ef03c, 5, 100, 0.22);
          removeOrb = true;
          break;
        }

        if (
          Math.hypot(orb.x - ctx.playerX, orb.y - ctx.playerY) <= BILE_HIT_RADIUS_PX ||
          Math.hypot(orb.x - ctx.playerX, orb.y - keeperTorsoY) <= BILE_HIT_RADIUS_PX
        ) {
          hurt.hurt(orb.damage);
          this.effects.spark(orb.x, orb.y, 0xa8f542, 6, 110, 0.24);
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

  /** First on the shared vfx layer each tick: clears it, then spitter glows, flashes and sparks. */
  private renderVfx(dt: number): void {
    const g = this.effects.graphics;
    g.clear();

    this.horde.renderSpitGlows(g, this.animTimeSec);
    this.effects.render(dt);
  }

  private renderLastZombieIndicator(camera: Phaser.Cameras.Scene2D.Camera): void {
    const g = this.indicatorGraphics;
    g.clear();

    if (!this.spawnerState.isComplete || this.horde.list.length !== 1) {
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

    const lastZombie = this.horde.list[0]!;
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

import type Phaser from 'phaser';
import {
  FIREARMS,
  type FirearmId,
  type GraveyardMapData,
  type RareItemId,
  type RareToolId,
  type ZoneId,
} from '../../../data';
import { isPointBlockedForProjectile } from '../../core/collision';
import {
  computeDamageAgainstZombie,
  computeWeaponShotSpecs,
  isBulletBlockedByCover,
  isBulletHittingZombie,
  KEEPER_COLLISION_RADIUS_PX,
  KEEPER_MUZZLE_HEIGHT_PX,
} from '../../core/combat';
import { weakenDamage } from '../../core/skills';
import type { Effects } from './Effects';
import { getSpitterMouth } from './zombieView';
import type { ActiveZombie, GunContext, KeeperHurt, NightCombatUpdateContext } from './types';
import type { ZombieHorde } from './ZombieHorde';

const PROJECTILE_SUBSTEP_PX = 14;
const BULLET_HIT_PADDING_PX = 7;
const BILE_HIT_RADIUS_PX = KEEPER_COLLISION_RADIUS_PX + 8;
const KEEPER_TORSO_OFFSET_Y = -14;
const BILE_GLIDE_SEC = 0.3;
const BILE_SCALE = 0.5;

const DEPTH_PLAYER_PROJECTILE = 14000;

export interface PlayerBullet {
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
  /** From the real start to the mouth: the orb is drawn there first, then glides onto its path. */
  mouthDx: number;
  mouthDy: number;
  image: Phaser.GameObjects.Image;
}

/** Everything that flies: the Keeper's bullets and the spitters' bile, plus the gun's cooldown. */
export class Projectiles {
  private readonly scene: Phaser.Scene;
  private readonly map: GraveyardMapData;
  private readonly effects: Effects;
  private readonly horde: ZombieHorde;
  readonly graphics: Phaser.GameObjects.Graphics;

  private bullets: PlayerBullet[] = [];
  private bileOrbs: EnemyBileOrb[] = [];
  private fireCooldownSec = 0;

  constructor(scene: Phaser.Scene, map: GraveyardMapData, effects: Effects, horde: ZombieHorde) {
    this.scene = scene;
    this.map = map;
    this.effects = effects;
    this.horde = horde;
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(DEPTH_PLAYER_PROJECTILE);
  }

  tickCooldown(dt: number): void {
    this.fireCooldownSec = Math.max(0, this.fireCooldownSec - dt);
  }

  /** Fires the equipped gun if the trigger is held. Returns whether it is being fired. */
  tryFire(ctx: GunContext, aimAngleRad: number | null): boolean {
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

  addBullet(bullet: PlayerBullet): void {
    this.bullets.push(bullet);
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

  spawnBile(z: ActiveZombie, targetX: number, targetY: number): void {
    const angle = Math.atan2(targetY + KEEPER_TORSO_OFFSET_Y - (z.y - 12), targetX - z.x);
    const speed = z.stats.projectileSpeedPx ?? 320;
    const x = z.x + Math.cos(angle) * 18;
    const y = z.y - 12 + Math.sin(angle) * 18;
    const mouth = getSpitterMouth(z);
    const image = this.scene.add.image(mouth.x, mouth.y, 'icon_bile');
    image.setDepth(DEPTH_PLAYER_PROJECTILE + 1);
    this.bileOrbs.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      damage: weakenDamage(z.stats.damage, z.isWeakened),
      remainingRangePx: (z.stats.attackRangePx ?? 0) * 1.35,
      ageSec: 0,
      mouthDx: mouth.x - x,
      mouthDy: mouth.y - y,
      image,
    });
  }

  updateBullets(
    dt: number,
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
    rareSpadePool: readonly RareToolId[],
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
          this.horde.damageAt(zi, dmg, '#ffe58f', rareSpadePool);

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

  updateBile(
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
        orb.image.destroy();
        this.bileOrbs.splice(i, 1);
      }
    }
  }

  render(): void {
    const g = this.graphics;
    g.clear();
    g.setDepth(DEPTH_PLAYER_PROJECTILE);

    for (const orb of this.bileOrbs) {
      const pulse = 1 + Math.sin(orb.ageSec * 20) * 0.14;
      g.fillStyle(0x7fe82c, 0.28);
      const fromMouth = Math.max(0, 1 - orb.ageSec / BILE_GLIDE_SEC);
      const x = orb.x + orb.mouthDx * fromMouth;
      const y = orb.y + orb.mouthDy * fromMouth;
      g.fillCircle(x, y, 14 * pulse);
      orb.image.setPosition(x, y).setScale(BILE_SCALE * pulse).setRotation(orb.ageSec * 5);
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

  clear(): void {
    this.bullets = [];
    for (const orb of this.bileOrbs) orb.image.destroy();
    this.bileOrbs = [];
    this.fireCooldownSec = 0;
  }
}

import type Phaser from 'phaser';
import {
  DEFENSES,
  TILE_SIZE,
  ZOMBIE_ARCHETYPES,
  type FacingDirection,
  type GraveyardMapData,
  type RareToolId,
  type ZoneId,
} from '../../../data';
import { KEEPER_BODY_RADIUS_PX, isTouching, type KeeperBody } from '../../core/bodyCollision';
import { moveWithTileCollision } from '../../core/collision';
import {
  applySpeedModifiers,
  computeDamageAgainstZombie,
  computeEffectiveZombieStats,
  computeKnockbackImpulse,
  hasProjectileLineOfSight,
} from '../../core/combat';
import {
  computeFlowField,
  computeSeparationVector,
  findSpawnStandTile,
  sampleFlowDirection,
  type FlowField,
  type SeparationBody,
} from '../../core/flowField';
import { CHAINS_SLOW_PCT, weakenDamage } from '../../core/skills';
import { getDefensePower, isInsideLanternLight } from '../../core/defenses';
import { defenseTileKey, type GraveRecord, type PlacedDefenseState } from '../../core/graves';
import type { Effects } from './Effects';
import type { LootSystem } from './LootSystem';
import type { ActiveZombie, KeeperHurt, NightCombatUpdateContext } from './types';
import { createZombieView, destroyZombieView, getSpitterMouth, syncZombieView } from './zombieView';

const FLOW_FIELD_REFRESH_SEC = 0.2;
const HIT_FLASH_DURATION_SEC = 0.09;
const SPIT_WINDUP_SEC = 0.38;
const KNOCKBACK_DECAY_RATE = 10;
const KNOCKBACK_VELOCITY_MULT = 6.5;
const BURN_TICK_SEC = 0.5;

export const NO_WEAR: ReadonlyMap<string, number> = new Map();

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

/** The living zombies: pathing, placed defenses, their attacks, damage and death. */
export class ZombieHorde {
  private readonly scene: Phaser.Scene;
  private readonly map: GraveyardMapData;
  private readonly effects: Effects;
  private readonly loot: LootSystem;

  list: ActiveZombie[] = [];
  /** Kills since the manager last set this to zero. */
  slainThisTick = 0;

  private flowField: FlowField | null = null;
  private flowFieldTimerSec = 0;
  private lastPlayerTileX = -1;
  private lastPlayerTileY = -1;
  private lastUnlockedZonesKey = '';
  private readonly separationBuffer: SeparationBody[] = [];
  private nextZombieId = 1;
  private lanterns: readonly PlacedDefenseState[] = [];
  private lanternSource: ReadonlyMap<string, PlacedDefenseState> | null = null;

  constructor(scene: Phaser.Scene, map: GraveyardMapData, effects: Effects, loot: LootSystem) {
    this.scene = scene;
    this.map = map;
    this.effects = effects;
    this.loot = loot;
  }

  beginNight(unlockedZone: ZoneId, unlockedZones: ReadonlySet<ZoneId>): void {
    this.lastUnlockedZonesKey = buildUnlockedZonesKey(unlockedZone, unlockedZones);
    this.flowField = null;
    this.flowFieldTimerSec = 0;
    this.lastPlayerTileX = -1;
    this.lastPlayerTileY = -1;
  }

  refreshFlowFieldIfNeeded(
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

  spawn(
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
      grave.rareToolId,
    );
    const view = createZombieView(this.scene, grave.zombieArchetype, x, y);

    this.list.push({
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
      holdSec: 0,
      slowSec: 0,
      stunSec: 0,
      haltSec: 0,
      isWeakened: false,
      ...view,
    });

    // Brief eerie dirt burst when erupting from the grave.
    this.effects.spark(x, y, 0x6dd985, 6, 95, 0.28);
  }

  /** Applies placed defenses and burning, and returns the durability each Iron Spikes lost. */
  applyEffects(
    dt: number,
    ctx: NightCombatUpdateContext,
  ): ReadonlyMap<string, number> {
    if (this.lanternSource !== ctx.placedDefenses) {
      this.lanternSource = ctx.placedDefenses;
      this.lanterns = [...ctx.placedDefenses.values()].filter((d) => d.type === 'lantern_post');
    }
    let spikeWear: Map<string, number> | null = null;

    for (let zi = this.list.length - 1; zi >= 0; zi--) {
      const z = this.list[zi]!;
      z.isInLanternLight = isInsideLanternLight(z.x, z.y, this.lanterns);
      z.spikeCooldownSec = Math.max(0, z.spikeCooldownSec - dt);
      this.tickStatusTimers(z, dt);

      const key = defenseTileKey(Math.floor(z.x / TILE_SIZE), Math.floor(z.y / TILE_SIZE));
      const defense = ctx.placedDefenses.get(key);
      const wear = spikeWear?.get(key) ?? 0;
      z.isOnSpikes = defense?.type === 'iron_spikes' && wear < defense.durability;
      if (z.isOnSpikes && z.spikeCooldownSec <= 0) {
        spikeWear ??= new Map();
        spikeWear.set(key, wear + 1);
        z.spikeCooldownSec = DEFENSES.iron_spikes.tickIntervalSec ?? 0.6;
        const damage = this.scaleDamageInLight(z, getDefensePower('iron_spikes', defense!.level));
        if (this.damageAt(zi, damage, '#d8dde6', ctx.rareSpadePool)) {
          continue;
        }
      }

      if (z.burnRemainingSec > 0) {
        z.burnRemainingSec -= dt;
        z.burnTickSec += dt;
        if (z.burnTickSec >= BURN_TICK_SEC - 1e-6) {
          z.burnTickSec -= BURN_TICK_SEC;
          this.effects.spark(z.x, z.y - 24, 0xff8a3d, 4, 60, 0.3);
          const damage = this.scaleDamageInLight(z, z.burnDps * BURN_TICK_SEC);
          this.damageAt(zi, damage, '#ff9a4d', ctx.rareSpadePool);
        }
      } else {
        z.burnTickSec = 0;
      }
    }
    return spikeWear ?? NO_WEAR;
  }

  /** The chains' slow only starts to run out once the hold is over. */
  private tickStatusTimers(z: ActiveZombie, dt: number): void {
    const tick = (sec: number): number => (sec - dt > 1e-6 ? sec - dt : 0);
    if (z.holdSec > 0) {
      z.holdSec = tick(z.holdSec);
    } else {
      z.slowSec = tick(z.slowSec);
    }
    z.stunSec = tick(z.stunSec);
    z.haltSec = tick(z.haltSec);
  }

  scaleDamageInLight(z: ActiveZombie, damage: number): number {
    return computeDamageAgainstZombie(damage, z.stats.archetypeId, null, z.isInLanternLight);
  }

  private resolveZombieSpeed(z: ActiveZombie): number {
    const isChainSlowed = z.slowSec > 0;
    if (!z.isOnSpikes && !z.isInLanternLight && !isChainSlowed) {
      return z.stats.speedPx;
    }
    return applySpeedModifiers(
      z.stats.speedPx,
      [
        z.isOnSpikes ? 1 - DEFENSES.iron_spikes.slowPct : 1,
        z.isInLanternLight ? 1 - DEFENSES.lantern_post.slowPct : 1,
        isChainSlowed ? 1 - CHAINS_SLOW_PCT : 1,
      ],
      ZOMBIE_ARCHETYPES[z.stats.archetypeId].speedPx,
    );
  }

  /** Shows the damage and removes the zombie if it dies. Returns whether it died. */
  damageAt(
    index: number,
    damage: number,
    color: string,
    rareSpadePool: readonly RareToolId[],
  ): boolean {
    const z = this.list[index]!;
    z.hp -= damage;
    z.hitFlashSec = HIT_FLASH_DURATION_SEC;
    z.sprite.setTintFill(0xffffff);
    this.effects.text(
      z.x + (Math.random() - 0.5) * 14,
      z.y - z.visual.headOffsetY - 8,
      `${damage}`,
      color,
      15,
    );
    if (z.hp > 0) {
      return false;
    }
    this.killAt(index, rareSpadePool);
    this.slainThisTick += 1;
    return true;
  }

  /** Walking, separation, knockback and the spitters' attack, which throws bile through `spit`. */
  move(
    dt: number,
    ctx: NightCombatUpdateContext,
    spit: (z: ActiveZombie, targetX: number, targetY: number) => void,
  ): void {
    const sep = this.separationBuffer;
    sep.length = 0;
    for (let i = 0; i < this.list.length; i++) {
      const z = this.list[i]!;
      sep.push({
        id: z.id,
        x: z.x,
        y: z.y,
        radius: z.stats.collisionRadiusPx + 4,
      });
    }

    const knockDecay = Math.exp(-KNOCKBACK_DECAY_RATE * dt);

    for (let i = 0; i < this.list.length; i++) {
      const z = this.list[i]!;
      z.attackCooldownSec = Math.max(0, z.attackCooldownSec - dt);

      if (z.hitFlashSec > 0) {
        z.hitFlashSec -= dt;
        if (z.hitFlashSec <= 0) {
          z.sprite.clearTint();
          z.sprite.clearTint();
        }
      }

      const toPlayerX = ctx.playerX - z.x;
      const toPlayerY = ctx.playerY - z.y;
      const distToPlayer = Math.hypot(toPlayerX, toPlayerY);

      let moveVx = 0;
      let moveVy = 0;
      let holdingToSpit = false;
      const isStunned = z.stunSec > 0;
      const isRooted = isStunned || z.holdSec > 0 || z.haltSec > 0;

      if (z.stats.archetypeId === 'blight_spitter' && !isStunned) {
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
              spit(z, ctx.playerX, ctx.playerY);
              z.attackCooldownSec = z.stats.attackCooldownSec;
            }
          } else if (z.attackCooldownSec <= 0) {
            z.spitWindupSec = SPIT_WINDUP_SEC;
          }
        } else {
          z.spitWindupSec = 0;
        }
      }

      if (!holdingToSpit && !isRooted && this.flowField !== null) {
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

  contact(keeper: KeeperBody, hurt: KeeperHurt): void {
    for (const z of this.list) {
      if (
        z.stats.archetypeId !== 'blight_spitter' &&
        z.attackCooldownSec <= 0 &&
        z.stunSec <= 0 &&
        isTouching(z, keeper)
      ) {
        hurt.hurt(weakenDamage(z.stats.damage, z.isWeakened));
        z.attackCooldownSec = z.stats.attackCooldownSec;
      }
    }
  }

  syncViews(): void {
    for (const z of this.list) {
      syncZombieView(z);
    }
  }

  /** Chained zombies cannot be pushed. */
  push(
    z: ActiveZombie,
    angleRad: number,
    knockbackPx: number,
    { ignoreResistance = false }: { readonly ignoreResistance?: boolean } = {},
  ): void {
    if (z.holdSec > 0) {
      return;
    }
    const resistance = ignoreResistance ? 0 : z.stats.knockbackResistance;
    const impulse = computeKnockbackImpulse(knockbackPx, resistance) * KNOCKBACK_VELOCITY_MULT;
    z.knockVx += Math.cos(angleRad) * impulse;
    z.knockVy += Math.sin(angleRad) * impulse;
  }

  /** Roots a zombie for the chains, or stops it dead for a stun. */
  root(z: ActiveZombie, holdSec: number, slowSec: number): void {
    z.holdSec = holdSec;
    z.slowSec = slowSec;
    z.knockVx = 0;
    z.knockVy = 0;
  }

  stun(z: ActiveZombie, stunSec: number): void {
    z.stunSec = stunSec;
    z.spitWindupSec = 0;
    z.knockVx = 0;
    z.knockVy = 0;
  }

  killAt(index: number, rareSpadePool: readonly RareToolId[]): void {
    const z = this.list[index]!;
    this.list.splice(index, 1);

    this.effects.spark(z.x, z.y - 12, 0xd9434b, 8, 130, 0.28);

    this.loot.dropFrom(z, rareSpadePool);

    destroyZombieView(z);
  }

  /** Charge glows of the spitters, drawn on the shared vfx layer. */
  renderSpitGlows(g: Phaser.GameObjects.Graphics, animTimeSec: number): void {
    // Blight Spitter toxic-lime charge telegraph glows.
    for (const z of this.list) {
      if (z.spitWindupSec > 0) {
        const progress = 1 - z.spitWindupSec / SPIT_WINDUP_SEC;
        const pulse = 0.65 + 0.35 * Math.sin(animTimeSec * 36);
        const mouth = getSpitterMouth(z);
        g.fillStyle(0xa8ff3e, (0.28 + progress * 0.45) * pulse);
        g.fillCircle(mouth.x, mouth.y, 5 + progress * 7);
        g.lineStyle(2, 0xe8ffb0, 0.75);
        g.strokeCircle(mouth.x, mouth.y, 6 + progress * 6);
      }
    }
  }

  clear(): void {
    for (const z of this.list) {
      destroyZombieView(z);
    }
    this.list = [];
    this.separationBuffer.length = 0;
    this.flowField = null;
    this.flowFieldTimerSec = 0;
    this.lastPlayerTileX = -1;
    this.lastPlayerTileY = -1;
    this.lastUnlockedZonesKey = '';
    this.lanterns = [];
    this.lanternSource = null;
  }
}

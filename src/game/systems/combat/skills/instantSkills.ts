import { FIREARMS, SKILLS, type GraveyardMapData } from '../../../../data';
import { hasProjectileLineOfSight, KEEPER_MUZZLE_HEIGHT_PX } from '../../../core/combat';
import {
  FAN_VOLLEY_SHOTS,
  getFanVolleyAngle,
  getSkillStats,
  isInShovelArc,
} from '../../../core/skills';
import type { Effects } from '../Effects';
import type { Projectiles } from '../Projectiles';
import type { NightCombatUpdateContext, SkillAttack } from '../types';
import type { ZombieHorde } from '../ZombieHorde';

const SHOVEL_SWING_SEC = 0.2;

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

/** Skills that act at once: the shovel swing, Fan Volley, and the visual of Sanctuary Ward. */
export class InstantSkills {
  private readonly map: GraveyardMapData;
  private readonly effects: Effects;
  private readonly horde: ZombieHorde;
  private readonly projectiles: Projectiles;

  private volley: PendingVolley | null = null;
  private shovelSwing: ShovelSwing | null = null;

  constructor(
    map: GraveyardMapData,
    effects: Effects,
    horde: ZombieHorde,
    projectiles: Projectiles,
  ) {
    this.map = map;
    this.effects = effects;
    this.horde = horde;
    this.projectiles = projectiles;
  }

  cast(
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
  step(dt: number, playerX: number, playerY: number): void {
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
      this.projectiles.addBullet({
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

  render(dt: number, ctx: NightCombatUpdateContext, animTimeSec: number): void {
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
      const pulse = 0.5 + 0.5 * Math.sin(animTimeSec * 6);
      const y = ctx.playerY - 34;
      g.fillStyle(0x9fd8ff, 0.08 + ctx.wardStrength * 0.12);
      g.fillCircle(ctx.playerX, y, 50);
      g.lineStyle(3, 0xd8f1ff, 0.35 + ctx.wardStrength * 0.45 + pulse * 0.1);
      g.strokeCircle(ctx.playerX, y, 50 + pulse * 2);
    }
  }

  clear(): void {
    this.volley = null;
    this.shovelSwing = null;
  }
}

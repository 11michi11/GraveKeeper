import { SKILLS, type GraveyardMapData } from '../../../../data';
import { getLineLength, isOnLine, type SkillCast } from '../../../core/aimedSkills';
import { KEEPER_MUZZLE_HEIGHT_PX } from '../../../core/combat';
import { getSkillStats } from '../../../core/skills';
import type { Effects } from '../Effects';
import type { NightCombatUpdateContext } from '../types';
import type { ZombieHorde } from '../ZombieHorde';

const BOLT_FADE_SEC = 0.3;
const TRACER_FADE_SEC = 0.45;
const SMOKE_STEP_PX = 44;

/** What is still to be seen of a shot that has already hit. */
interface Trail {
  readonly isBeam: boolean;
  readonly x: number;
  readonly y: number;
  readonly angleRad: number;
  readonly lengthPx: number;
  readonly widthPx: number;
  ageSec: number;
}

/** Aimed line skills, Gravebreaker Shot and Consecrated Bolt: they hit everything at once. */
export class LineSkills {
  private readonly map: GraveyardMapData;
  private readonly effects: Effects;
  private readonly horde: ZombieHorde;

  private trails: Trail[] = [];

  constructor(map: GraveyardMapData, effects: Effects, horde: ZombieHorde) {
    this.map = map;
    this.effects = effects;
    this.horde = horde;
  }

  cast(cast: SkillCast, ctx: NightCombatUpdateContext): void {
    const { skillId, angleRad } = cast;
    const def = SKILLS[skillId];
    const { power } = getSkillStats(skillId, cast.level);
    const origin = { x: cast.originX, y: cast.originY };
    const lengthPx = getLineLength(skillId, origin, angleRad, {
      map: this.map,
      unlockedZone: ctx.unlockedZone,
      unlockedZones: ctx.unlockedZones,
    });
    const isBeam = def.branch === 'spirit';

    for (let zi = this.horde.list.length - 1; zi >= 0; zi--) {
      const z = this.horde.list[zi]!;
      if (!isOnLine(origin, angleRad, lengthPx, def.radiusPx, z, z.stats.archetypeId)) {
        continue;
      }
      if (def.knockbackPx !== undefined) {
        this.horde.push(z, angleRad, def.knockbackPx, { ignoreResistance: true });
      }
      this.effects.spark(z.x, z.y - 24, isBeam ? 0xffeeb0 : 0xffb35c, 6, 150, 0.22);
      this.horde.damageAt(
        zi,
        this.horde.scaleDamageInLight(z, power),
        isBeam ? '#ffe9a8' : '#ffd0a0',
        ctx.rareSpadePool,
      );
    }

    const x = cast.originX;
    const y = cast.originY - KEEPER_MUZZLE_HEIGHT_PX;
    this.trails.push({ isBeam, x, y, angleRad, lengthPx, widthPx: def.radiusPx * 2, ageSec: 0 });
    if (!isBeam) {
      this.effects.flash(x + Math.cos(angleRad) * 26, y + Math.sin(angleRad) * 26, angleRad);
      this.effects.spark(
        x + Math.cos(angleRad) * lengthPx,
        y + Math.sin(angleRad) * lengthPx,
        0xffc06a,
        12,
        170,
        0.3,
      );
    }
  }

  /** PLACEHOLDER: code-drawn beam and tracer, until effect art is approved. */
  render(dt: number): void {
    const g = this.effects.graphics;
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const trail = this.trails[i]!;
      trail.ageSec += dt;
      const fadeSec = trail.isBeam ? BOLT_FADE_SEC : TRACER_FADE_SEC;
      if (trail.ageSec >= fadeSec) {
        this.trails.splice(i, 1);
        continue;
      }
      const alpha = 1 - trail.ageSec / fadeSec;
      const cos = Math.cos(trail.angleRad);
      const sin = Math.sin(trail.angleRad);
      const endX = trail.x + cos * trail.lengthPx;
      const endY = trail.y + sin * trail.lengthPx;
      const stroke = (width: number, color: number, strokeAlpha: number): void => {
        g.lineStyle(width, color, strokeAlpha);
        g.lineBetween(trail.x, trail.y, endX, endY);
      };

      if (trail.isBeam) {
        stroke(trail.widthPx, 0xf3dd8c, 0.24 * alpha);
        stroke(trail.widthPx * 0.4, 0xffeeb8, 0.4 * alpha);
        stroke(4, 0xfffbe8, 0.9 * alpha);
        continue;
      }
      for (let d = SMOKE_STEP_PX; d < trail.lengthPx; d += SMOKE_STEP_PX) {
        const side = ((d / SMOKE_STEP_PX) % 3) - 1;
        const drift = side * 5 * (1 + trail.ageSec * 3);
        g.fillStyle(0xa09ca6, 0.32 * alpha);
        g.fillCircle(
          trail.x + cos * d - sin * drift,
          trail.y + sin * d + cos * drift - trail.ageSec * 14,
          7 + trail.ageSec * 22,
        );
      }
      stroke(9, 0xff8a2a, 0.45 * alpha);
      stroke(3, 0xfff3d6, alpha);
    }
  }

  clear(): void {
    this.trails = [];
  }
}

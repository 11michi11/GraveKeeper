import { SKILLS, type GraveyardMapData } from '../../../../data';
import { getLineLength, isOnLine, type SkillCast } from '../../../core/aimedSkills';
import { KEEPER_MUZZLE_HEIGHT_PX } from '../../../core/combat';
import { getSkillStats } from '../../../core/skills';
import type { Effects } from '../Effects';
import type { NightCombatUpdateContext } from '../types';
import type { ZombieHorde } from '../ZombieHorde';
import type { SkillFx } from './SkillFx';

/** Aimed line skills, Gravebreaker Shot and Consecrated Bolt: they hit everything at once. */
export class LineSkills {
  private readonly map: GraveyardMapData;
  private readonly effects: Effects;
  private readonly horde: ZombieHorde;
  private readonly fx: SkillFx;

  constructor(map: GraveyardMapData, effects: Effects, horde: ZombieHorde, fx: SkillFx) {
    this.map = map;
    this.effects = effects;
    this.horde = horde;
    this.fx = fx;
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
    if (isBeam) {
      this.fx.bolt(x, y, angleRad, lengthPx, def.radiusPx * 2);
    } else {
      this.fx.shot(x, y, angleRad, lengthPx, lengthPx < def.rangePx);
    }
  }
}

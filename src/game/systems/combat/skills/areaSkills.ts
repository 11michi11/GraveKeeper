import { SKILLS, type GraveyardMapData } from '../../../../data';
import {
  countTicksDue,
  getTickDamage,
  isInCircle,
  isReachable,
  type SkillCast,
  type WallContext,
} from '../../../core/aimedSkills';
import { CHAINS_SLOW_SEC, getPowerMult, getSkillStats } from '../../../core/skills';
import type { ActiveZombie, NightCombatUpdateContext } from '../types';
import type { ZombieHorde } from '../ZombieHorde';
import type { AreaFx, SkillFx } from './SkillFx';

const CHAINS_TICK_SEC = 1;
const BURN_AREA_TICK_SEC = 0.5;
const TEMPEST_TICK_SEC = 0.3;
const TEMPEST_HALT_SEC = 0.15;
/** Chains and lanterns fall this long before they take effect. */
const FALL_SEC = 0.25;
/** Spears fall this long before the pillar of Divine Judgment strikes. */
const PILLAR_STRIKE_SEC = 0.6;
/** Forgives the float error of summed frame times. */
const TIME_EPSILON = 1e-6;

/** A circle that keeps working for a while, at a fixed place on the map. */
interface Area {
  readonly cast: SkillCast;
  readonly fx: AreaFx;
  /** Seconds from the cast until it works; the duration and the ticks count from there. */
  readonly landSec: number;
  readonly durationSec: number;
  readonly tickSec: number;
  readonly ticks: number;
  readonly totalDamage: number;
  ageSec: number;
  ticksDone: number;
  hasLanded: boolean;
  /** Zombies held by the chains; other areas look for theirs on every tick. */
  caught: ActiveZombie[];
}

function createArea(
  cast: SkillCast,
  fx: AreaFx,
  landSec: number,
  durationSec: number,
  tickSec: number,
  totalDamage: number,
): Area {
  return {
    cast,
    fx,
    landSec,
    durationSec,
    tickSec,
    ticks: totalDamage > 0 ? Math.floor(durationSec / tickSec + TIME_EPSILON) : 0,
    totalDamage,
    ageSec: 0,
    ticksDone: 0,
    hasLanded: false,
    caught: [],
  };
}

function isInside(cast: SkillCast, z: ActiveZombie): boolean {
  return isInCircle(cast, SKILLS[cast.skillId].radiusPx, z, z.stats.collisionRadiusPx);
}

/** Aimed circle skills: Hallowed Chains, Lantern Flare, Lead Tempest and Divine Judgment. */
export class AreaSkills {
  private readonly map: GraveyardMapData;
  private readonly horde: ZombieHorde;
  private readonly fx: SkillFx;

  private areas: Area[] = [];

  constructor(map: GraveyardMapData, horde: ZombieHorde, fx: SkillFx) {
    this.map = map;
    this.horde = horde;
    this.fx = fx;
  }

  cast(cast: SkillCast, ctx: NightCombatUpdateContext): void {
    const def = SKILLS[cast.skillId];
    const { power, durationSec } = getSkillStats(cast.skillId, cast.level);
    let landSec = 0;
    let tickSec = BURN_AREA_TICK_SEC;
    let totalDamage = 0;
    switch (cast.skillId) {
      case 'hallowed_chains':
        landSec = FALL_SEC;
        tickSec = CHAINS_TICK_SEC;
        totalDamage = def.holdDps![cast.level - 1]! * Math.floor(durationSec);
        break;
      case 'lantern_flare':
        landSec = FALL_SEC;
        totalDamage = power * durationSec;
        break;
      case 'lead_tempest':
        tickSec = TEMPEST_TICK_SEC;
        totalDamage = power;
        break;
      case 'divine_judgment':
        landSec = PILLAR_STRIKE_SEC;
        totalDamage = def.groundDps! * getPowerMult(cast.level) * durationSec;
        break;
    }
    const origin = { x: cast.originX, y: cast.originY };
    const walls = this.walls(ctx);
    const fx = this.fx.area(cast, landSec, durationSec, (x, y) =>
      isReachable(cast.skillId, origin, { x, y }, walls),
    );
    this.areas.push(createArea(cast, fx, landSec, durationSec, tickSec, totalDamage));
  }

  step(dt: number, ctx: NightCombatUpdateContext): void {
    for (const z of this.horde.list) {
      z.isWeakened = false;
    }
    for (const area of this.areas) {
      area.ageSec += dt;
      const activeSec = area.ageSec - area.landSec;
      if (activeSec < -TIME_EPSILON) {
        continue;
      }
      if (!area.hasLanded) {
        area.hasLanded = true;
        this.land(area, ctx);
      }
      const due = countTicksDue(activeSec, area.tickSec, area.ticks);
      while (area.ticksDone < due) {
        this.tick(area, getTickDamage(area.totalDamage, area.ticks, area.ticksDone), ctx);
        area.ticksDone += 1;
      }
    }
    this.areas = this.areas.filter(
      (area) => area.ageSec < area.landSec + area.durationSec - TIME_EPSILON,
    );
    for (const { cast, hasLanded } of this.areas) {
      if (cast.skillId !== 'lantern_flare' || !hasLanded) {
        continue;
      }
      for (const z of this.horde.list) {
        z.isWeakened ||= isInside(cast, z);
      }
    }
  }

  /** What happens once, at the moment the circle starts to work, to those inside then. */
  private land(area: Area, ctx: NightCombatUpdateContext): void {
    const { cast } = area;
    const def = SKILLS[cast.skillId];
    if (cast.skillId === 'hallowed_chains') {
      area.caught = this.horde.list.filter((z) => isInside(cast, z));
      area.fx.held = area.caught;
      for (const other of this.areas) {
        if (other !== area) {
          other.caught = other.caught.filter((z) => !area.caught.includes(z));
          other.fx.held = other.caught;
        }
      }
      for (const z of area.caught) {
        this.horde.root(z, area.durationSec, CHAINS_SLOW_SEC);
      }
    } else if (cast.skillId === 'divine_judgment') {
      for (const z of this.horde.list) {
        if (isInside(cast, z)) {
          this.horde.stun(z, def.stunSec!);
        }
      }
      const { power } = getSkillStats(cast.skillId, cast.level);
      this.hit((z) => isInside(cast, z), power, '#ffe9a8', ctx);
    }
  }

  private walls(ctx: NightCombatUpdateContext): WallContext {
    return { map: this.map, unlockedZone: ctx.unlockedZone, unlockedZones: ctx.unlockedZones };
  }

  private tick(area: Area, damage: number, ctx: NightCombatUpdateContext): void {
    const { cast } = area;
    switch (cast.skillId) {
      case 'hallowed_chains':
        this.hit((z) => area.caught.includes(z), damage, '#bfe0ff', ctx);
        break;
      case 'lantern_flare':
        this.hit((z) => isInside(cast, z), damage, '#ffb35c', ctx);
        break;
      case 'divine_judgment':
        this.hit((z) => isInside(cast, z), damage, '#ffd873', ctx);
        break;
      case 'lead_tempest':
        this.hitWithTempest(cast, damage, ctx);
        break;
    }
  }

  /** The hail comes from where the Keeper stood: walls stop it, and it pushes away from there. */
  private hitWithTempest(cast: SkillCast, damage: number, ctx: NightCombatUpdateContext): void {
    const origin = { x: cast.originX, y: cast.originY };
    const walls = this.walls(ctx);
    this.hit(
      (z) => isInside(cast, z) && isReachable(cast.skillId, origin, z, walls),
      damage,
      '#dfe6f0',
      ctx,
      (z) => {
        const angleRad = Math.atan2(z.y - origin.y, z.x - origin.x);
        this.horde.push(z, angleRad, SKILLS.lead_tempest.knockbackPx ?? 0);
        z.haltSec = TEMPEST_HALT_SEC;
        this.fx.struck(z.x, z.y, 0xdfe6f0);
      },
    );
  }

  private hit(
    isTarget: (z: ActiveZombie) => boolean,
    damage: number,
    color: string,
    ctx: NightCombatUpdateContext,
    before?: (z: ActiveZombie) => void,
  ): void {
    for (let zi = this.horde.list.length - 1; zi >= 0; zi--) {
      const z = this.horde.list[zi]!;
      if (!isTarget(z)) {
        continue;
      }
      before?.(z);
      this.horde.damageAt(
        zi,
        this.horde.scaleDamageInLight(z, damage),
        color,
        ctx.rareSpadePool,
      );
    }
  }

  clear(): void {
    this.areas = [];
  }
}

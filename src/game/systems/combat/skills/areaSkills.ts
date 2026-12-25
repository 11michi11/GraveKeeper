import { SKILLS, type GraveyardMapData, type SkillId } from '../../../../data';
import {
  countTicksDue,
  getTickDamage,
  isInCircle,
  isReachable,
  type SkillCast,
} from '../../../core/aimedSkills';
import { CHAINS_SLOW_SEC, getPowerMult, getSkillStats } from '../../../core/skills';
import type { Effects } from '../Effects';
import type { ActiveZombie, NightCombatUpdateContext } from '../types';
import type { ZombieHorde } from '../ZombieHorde';

const CHAINS_TICK_SEC = 1;
const BURN_AREA_TICK_SEC = 0.5;
const TEMPEST_TICK_SEC = 0.3;
const TEMPEST_HALT_SEC = 0.15;
const PILLAR_SEC = 0.45;
const GOLDEN_ANGLE_RAD = 2.39996;

/** A circle that keeps working for a while, at a fixed place on the map. */
interface Area {
  readonly cast: SkillCast;
  readonly durationSec: number;
  readonly tickSec: number;
  readonly ticks: number;
  readonly totalDamage: number;
  ageSec: number;
  ticksDone: number;
  /** Zombies held by the chains; other areas look for theirs on every tick. */
  caught: ActiveZombie[];
}

function createArea(
  cast: SkillCast,
  durationSec: number,
  tickSec: number,
  totalDamage: number,
): Area {
  return {
    cast,
    durationSec,
    tickSec,
    ticks: totalDamage > 0 ? Math.floor(durationSec / tickSec + 1e-6) : 0,
    totalDamage,
    ageSec: 0,
    ticksDone: 0,
    caught: [],
  };
}

function isInside(cast: SkillCast, z: ActiveZombie): boolean {
  return isInCircle(cast, SKILLS[cast.skillId].radiusPx, z, z.stats.collisionRadiusPx);
}

/** Aimed circle skills: Hallowed Chains, Lantern Flare, Lead Tempest and Divine Judgment. */
export class AreaSkills {
  private readonly map: GraveyardMapData;
  private readonly effects: Effects;
  private readonly horde: ZombieHorde;

  private areas: Area[] = [];

  constructor(map: GraveyardMapData, effects: Effects, horde: ZombieHorde) {
    this.map = map;
    this.effects = effects;
    this.horde = horde;
  }

  cast(cast: SkillCast, ctx: NightCombatUpdateContext): void {
    const def = SKILLS[cast.skillId];
    const { power, durationSec } = getSkillStats(cast.skillId, cast.level);
    switch (cast.skillId) {
      case 'hallowed_chains': {
        const dps = def.holdDps![cast.level - 1]!;
        const area = createArea(cast, durationSec, CHAINS_TICK_SEC, dps * Math.floor(durationSec));
        area.caught = this.horde.list.filter((z) => isInside(cast, z));
        for (const other of this.areas) {
          other.caught = other.caught.filter((z) => !area.caught.includes(z));
        }
        for (const z of area.caught) {
          this.horde.root(z, durationSec, CHAINS_SLOW_SEC);
        }
        this.areas.push(area);
        break;
      }
      case 'lantern_flare':
        this.areas.push(createArea(cast, durationSec, BURN_AREA_TICK_SEC, power * durationSec));
        break;
      case 'lead_tempest':
        this.areas.push(createArea(cast, durationSec, TEMPEST_TICK_SEC, power));
        break;
      case 'divine_judgment': {
        for (const z of this.horde.list) {
          if (isInside(cast, z)) {
            this.horde.stun(z, def.stunSec!);
          }
        }
        this.hit((z) => isInside(cast, z), power, '#ffe9a8', ctx);
        const groundDamage = def.groundDps! * getPowerMult(cast.level) * durationSec;
        this.areas.push(createArea(cast, durationSec, BURN_AREA_TICK_SEC, groundDamage));
        break;
      }
    }
  }

  step(dt: number, ctx: NightCombatUpdateContext): void {
    for (const z of this.horde.list) {
      z.isWeakened = false;
    }
    for (let i = 0; i < this.areas.length; i++) {
      const area = this.areas[i]!;
      area.ageSec += dt;
      const due = countTicksDue(area.ageSec, area.tickSec, area.ticks);
      while (area.ticksDone < due) {
        this.tick(area, getTickDamage(area.totalDamage, area.ticks, area.ticksDone), ctx);
        area.ticksDone += 1;
      }
    }
    this.areas = this.areas.filter((area) => area.ageSec < area.durationSec - 1e-6);
    for (const { cast } of this.areas) {
      if (cast.skillId !== 'lantern_flare') {
        continue;
      }
      for (const z of this.horde.list) {
        z.isWeakened ||= isInside(cast, z);
      }
    }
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
    const walls = {
      map: this.map,
      unlockedZone: ctx.unlockedZone,
      unlockedZones: ctx.unlockedZones,
    };
    this.hit(
      (z) => isInside(cast, z) && isReachable(cast.skillId, origin, z, walls),
      damage,
      '#dfe6f0',
      ctx,
      (z) => {
        const angleRad = Math.atan2(z.y - origin.y, z.x - origin.x);
        this.horde.push(z, angleRad, SKILLS.lead_tempest.knockbackPx ?? 0);
        z.haltSec = TEMPEST_HALT_SEC;
        this.effects.spark(z.x, z.y - 24, 0xdfe6f0, 3, 110, 0.18);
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

  /** PLACEHOLDER: code-drawn circles, links, streaks and pillar, until effect art is approved. */
  render(animTimeSec: number): void {
    const g = this.effects.graphics;
    for (const area of this.areas) {
      const id: SkillId = area.cast.skillId;
      const { x, y } = area.cast;
      const radius = SKILLS[id].radiusPx;
      const fade = Math.min(1, (area.durationSec - area.ageSec) / 0.4);
      const circle = (fill: number, fillAlpha: number, line: number, lineAlpha: number): void => {
        g.fillStyle(fill, fillAlpha * fade);
        g.fillCircle(x, y, radius);
        g.lineStyle(3, line, lineAlpha * fade);
        g.strokeCircle(x, y, radius);
      };

      if (id === 'hallowed_chains') {
        circle(0x9fc8ff, 0.1, 0xcfe4ff, 0.65);
        for (const z of area.caught) {
          if (z.hp > 0 && z.holdSec > 0) {
            this.drawChains(z.x, z.y, fade);
          }
        }
      } else if (id === 'lantern_flare') {
        const flicker = 0.5 + 0.3 * Math.sin(animTimeSec * 13) + 0.2 * Math.sin(animTimeSec * 29);
        circle(0xe0702a, 0.17 + 0.07 * flicker, 0xffa04a, 0.85);
        this.drawFlames(x, y, radius, animTimeSec, fade);
        this.drawMotes(x, y, radius, area.ageSec, 40, 0xffc064, -26, fade);
      } else if (id === 'lead_tempest') {
        circle(0x8d97a8, 0.07, 0xaab4c4, 0.75);
        this.drawStreaks(x, y, radius, area.ageSec, fade);
      } else {
        circle(0xe8b84a, 0.11, 0xffd873, 0.7);
        this.drawMotes(x, y, radius, area.ageSec, 36, 0xffe9a8, -26, fade);
        if (area.ageSec < PILLAR_SEC) {
          this.drawPillar(x, y, 1 - area.ageSec / PILLAR_SEC);
        }
      }
    }
  }

  /** Two sagging rows of links from the ground to the body. */
  private drawChains(x: number, y: number, alpha: number): void {
    const g = this.effects.graphics;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        const linkX = x + side * (24 - 30 * t);
        const linkY = y + 4 - 30 * t + Math.sin(t * Math.PI) * 6;
        g.lineStyle(2, 0xbcd8f5, 0.9 * alpha);
        g.strokeEllipse(linkX, linkY, i % 2 === 0 ? 8 : 4, i % 2 === 0 ? 5 : 8);
      }
    }
  }

  /** Small lights rising from scattered places, the same on every replay of a time. */
  private drawMotes(
    x: number,
    y: number,
    radius: number,
    ageSec: number,
    count: number,
    color: number,
    risePx: number,
    alpha: number,
  ): void {
    const g = this.effects.graphics;
    for (let i = 0; i < count; i++) {
      const phase = (ageSec * 1.3 + i * 0.618) % 1;
      const angle = i * GOLDEN_ANGLE_RAD;
      const distance = radius * 0.94 * Math.sqrt((i + 0.5) / count);
      g.fillStyle(color, (1 - phase) * 0.8 * alpha);
      g.fillRect(
        x + Math.cos(angle) * distance - 1.5,
        y + Math.sin(angle) * distance + phase * risePx,
        3,
        3 + (1 - phase) * 3,
      );
    }
  }

  /** Low tongues of fire, kept small so that the zombies stay readable. */
  private drawFlames(
    x: number,
    y: number,
    radius: number,
    animTimeSec: number,
    alpha: number,
  ): void {
    const g = this.effects.graphics;
    for (let i = 0; i < 30; i++) {
      const angle = i * GOLDEN_ANGLE_RAD;
      const distance = radius * 0.9 * Math.sqrt((i + 0.5) / 30);
      const footX = x + Math.cos(angle) * distance;
      const footY = y + Math.sin(angle) * distance;
      const height = 9 + 6 * Math.sin(animTimeSec * 11 + i * 1.7);
      g.fillStyle(0xff7a22, 0.6 * alpha);
      g.fillTriangle(footX - 5, footY, footX + 5, footY, footX, footY - height);
      g.fillStyle(0xffd873, 0.75 * alpha);
      g.fillTriangle(footX - 2.5, footY, footX + 2.5, footY, footX, footY - height * 0.55);
    }
  }

  /** Short silver streaks coming down at places that change with every round. */
  private drawStreaks(x: number, y: number, radius: number, ageSec: number, alpha: number): void {
    const g = this.effects.graphics;
    for (let i = 0; i < 26; i++) {
      const time = ageSec / 0.22 + i * 0.618;
      const phase = time % 1;
      const seed = Math.floor(time) * 26 + i;
      const angle = seed * GOLDEN_ANGLE_RAD;
      const distance = radius * 0.95 * Math.sqrt((seed * 0.754877) % 1);
      const hitX = x + Math.cos(angle) * distance;
      const hitY = y + Math.sin(angle) * distance;
      const drop = (1 - phase) * 70;
      g.lineStyle(2, 0xe4ebf5, 0.85 * alpha);
      g.lineBetween(hitX + drop * 0.25, hitY - drop - 16, hitX + drop * 0.25 - 4, hitY - drop);
      if (phase > 0.7) {
        g.lineStyle(1, 0xc7d0de, (1 - phase) * 2 * alpha);
        g.strokeEllipse(hitX, hitY, 14 * phase, 6 * phase);
      }
    }
  }

  private drawPillar(x: number, y: number, alpha: number): void {
    const g = this.effects.graphics;
    for (const [width, color, strength] of [
      [120, 0xf3cf6a, 0.22],
      [64, 0xffe4a0, 0.35],
      [18, 0xfffbe8, 0.75],
    ] as const) {
      const w = width * (0.4 + 0.6 * alpha);
      g.fillStyle(color, strength * alpha);
      g.fillRect(x - w / 2, y - 620, w, 620);
      g.fillEllipse(x, y, w * 1.4, w * 0.5);
    }
  }

  clear(): void {
    this.areas = [];
  }
}

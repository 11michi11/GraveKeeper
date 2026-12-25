import {
  SKILLS,
  type GraveyardMapData,
  type SkillId,
  type Vec2,
  type ZombieArchetypeId,
  type ZoneId,
} from '../../data';
import {
  getZombieHitboxBounds,
  hasProjectileLineOfSight,
  isBulletBlockedByCover,
  KEEPER_MUZZLE_HEIGHT_PX,
} from './combat';

const LINE_STEP_PX = 8;

/** An aimed skill the player has confirmed. Positions are on the ground. */
export interface SkillCast {
  readonly skillId: SkillId;
  readonly level: number;
  /** Where the Keeper stood. */
  readonly originX: number;
  readonly originY: number;
  /** Centre of the circle; for lines the point aimed at. */
  readonly x: number;
  readonly y: number;
  /** From the Keeper's chest to the point aimed at. */
  readonly angleRad: number;
}

/** What the shape of a skill on the map depends on besides the skill. */
export interface WallContext {
  readonly map: GraveyardMapData;
  readonly unlockedZone: ZoneId;
  readonly unlockedZones: ReadonlySet<ZoneId>;
}

/** Keeps a target within the skill's range from the Keeper. */
export function clampToRange(skillId: SkillId, origin: Vec2, target: Vec2): Vec2 {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const distance = Math.hypot(dx, dy);
  const { rangePx } = SKILLS[skillId];
  if (distance <= rangePx) {
    return { x: target.x, y: target.y };
  }
  const scale = rangePx / distance;
  return { x: origin.x + dx * scale, y: origin.y + dy * scale };
}

/** Direction of a line skill; `fallbackRad` when the target is on the chest itself. */
export function getAimAngle(origin: Vec2, target: Vec2, fallbackRad: number): number {
  const dx = target.x - origin.x;
  const dy = target.y - (origin.y - KEEPER_MUZZLE_HEIGHT_PX);
  return Math.hypot(dx, dy) > 8 ? Math.atan2(dy, dx) : fallbackRad;
}

/** A circle hits a zombie when its ground shadow touches the circle. */
export function isInCircle(
  center: Vec2,
  radiusPx: number,
  zombie: Vec2,
  zombieRadiusPx: number,
): boolean {
  return Math.hypot(zombie.x - center.x, zombie.y - center.y) <= radiusPx + zombieRadiusPx;
}

/** Length of a line skill: Martial shots end at the first wall, Spirit beams do not. */
export function getLineLength(
  skillId: SkillId,
  origin: Vec2,
  angleRad: number,
  { map, unlockedZone, unlockedZones }: WallContext,
): number {
  const { rangePx, branch } = SKILLS[skillId];
  if (branch === 'spirit') {
    return rangePx;
  }
  const chestY = origin.y - KEEPER_MUZZLE_HEIGHT_PX;
  for (let d = 0; d <= rangePx; d += LINE_STEP_PX) {
    const x = origin.x + Math.cos(angleRad) * d;
    const y = chestY + Math.sin(angleRad) * d;
    if (isBulletBlockedByCover(map, x, y, unlockedZone, unlockedZones)) {
      return d;
    }
  }
  return rangePx;
}

/** Whether a line from the Keeper's chest touches the zombie's body. */
export function isOnLine(
  origin: Vec2,
  angleRad: number,
  lengthPx: number,
  halfWidthPx: number,
  zombie: Vec2,
  archetypeId: ZombieArchetypeId,
): boolean {
  const body = getZombieHitboxBounds(archetypeId);
  const chestY = origin.y - KEEPER_MUZZLE_HEIGHT_PX;
  for (let d = 0; d <= lengthPx; d += LINE_STEP_PX) {
    const x = origin.x + Math.cos(angleRad) * d;
    const y = chestY + Math.sin(angleRad) * d;
    const gapX = Math.max(0, Math.abs(x - zombie.x) - body.halfWidthPx);
    const gapY = Math.max(
      0,
      zombie.y - body.topOffsetPx - y,
      y - (zombie.y + body.bottomOffsetPx),
    );
    if (Math.hypot(gapX, gapY) <= halfWidthPx) {
      return true;
    }
  }
  return false;
}

/** Whether an area skill reaches a point: walls stop the bullets of Lead Tempest only. */
export function isReachable(
  skillId: SkillId,
  origin: Vec2,
  point: Vec2,
  { map, unlockedZone, unlockedZones }: WallContext,
): boolean {
  return (
    SKILLS[skillId].branch === 'spirit' ||
    hasProjectileLineOfSight(
      map,
      origin.x,
      origin.y,
      point.x,
      point.y,
      unlockedZone,
      unlockedZones,
    )
  );
}

/** Damage of tick `index` when `total` is spread over `ticks` whole-number hits. */
export function getTickDamage(total: number, ticks: number, index: number): number {
  return Math.round((total * (index + 1)) / ticks) - Math.round((total * index) / ticks);
}

/** Ticks of a timed effect that have landed by `ageSec`; tolerant of summed frame times. */
export function countTicksDue(ageSec: number, tickSec: number, ticks: number): number {
  return Math.min(ticks, Math.floor((ageSec + 1e-6) / tickSec));
}

import {
  DEFENSES,
  FIREARMS,
  PLOT_TIERS,
  RARE_ITEMS,
  SPAWN_CONFIG,
  ZOMBIE_ARCHETYPES,
  getZoneById,
  type FirearmId,
  type GraveyardMapData,
  type PlotTier,
  type RareItemId,
  type RareToolId,
  type ZombieArchetypeId,
  type ZoneId,
} from '../../data';
import { isPointBlockedForProjectile, isPointOnFacade } from './collision';

export const KEEPER_HIT_IFRAMES_SEC = 0.6;
export const FLOATING_DAMAGE_DURATION_SEC = 1.0;
/** Room on the floor. Narrower than the picture, so every type fits through one square. */
export const ZOMBIE_COLLISION_RADIUS_PX: Readonly<Record<ZombieArchetypeId, number>> = {
  shambler: 16,
  ghoul: 16,
  blight_spitter: 20,
  dread_brute: 26,
};
export const KEEPER_COLLISION_RADIUS_PX = 16;

export interface EffectiveZombieStats {
  readonly archetypeId: ZombieArchetypeId;
  readonly name: string;
  readonly maxHp: number;
  readonly damage: number;
  readonly speedPx: number;
  readonly attackCooldownSec: number;
  readonly attackRangePx: number | null;
  readonly projectileSpeedPx: number | null;
  readonly knockbackResistance: number;
  readonly collisionRadiusPx: number;
  /** Added to the Relic drop chance (from the spade the grave was dug with). */
  readonly relicDropBonus: number;
}

export interface ZombieHitboxBounds {
  readonly halfWidthPx: number;
  readonly topOffsetPx: number;
  readonly bottomOffsetPx: number;
}

export interface ProjectileShotSpec {
  readonly angleRad: number;
  readonly speedPx: number;
  readonly rangePx: number;
  readonly damage: number;
  readonly pierceCount: number;
  readonly knockbackPx: number;
  readonly burnDps: number;
  readonly burnDurationSec: number;
}

export interface ScreenEdgeIndicator {
  readonly visible: boolean;
  readonly screenX: number;
  readonly screenY: number;
  readonly angleRad: number;
}

const ZOMBIE_HITBOX_BOUNDS: Readonly<Record<ZombieArchetypeId, ZombieHitboxBounds>> = {
  shambler: { halfWidthPx: 22, topOffsetPx: 54, bottomOffsetPx: 18 },
  ghoul: { halfWidthPx: 20, topOffsetPx: 46, bottomOffsetPx: 16 },
  blight_spitter: { halfWidthPx: 30, topOffsetPx: 74, bottomOffsetPx: 18 },
  dread_brute: { halfWidthPx: 38, topOffsetPx: 102, bottomOffsetPx: 20 },
};

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function getZombieHitboxBounds(archetypeId: ZombieArchetypeId): ZombieHitboxBounds {
  return ZOMBIE_HITBOX_BOUNDS[archetypeId];
}

export function isPointInZombieHitbox(
  px: number,
  py: number,
  zombieX: number,
  zombieY: number,
  archetypeId: ZombieArchetypeId,
  paddingPx = 6,
): boolean {
  const bounds = ZOMBIE_HITBOX_BOUNDS[archetypeId];
  return (
    Math.abs(px - zombieX) <= bounds.halfWidthPx + paddingPx &&
    py >= zombieY - bounds.topOffsetPx - paddingPx &&
    py <= zombieY + bounds.bottomOffsetPx + paddingPx
  );
}

/** Height above the Keeper's ground position where the weapon is held: aim line and bullets start here. */
export const KEEPER_MUZZLE_HEIGHT_PX = 45;

/** Vertical tolerance for a bullet whose ground point passes through a zombie's feet. */
const BULLET_GROUND_TOLERANCE_PX = 20;

/**
 * Bullets are drawn at weapon height above the ground. One hits when it visibly touches the body,
 * or when the ground below it passes through the zombie, so level shots never skim over short ones.
 */
export function isBulletHittingZombie(
  bulletX: number,
  bulletY: number,
  zombieX: number,
  zombieY: number,
  archetypeId: ZombieArchetypeId,
  paddingPx = 6,
): boolean {
  return (
    isPointInZombieHitbox(bulletX, bulletY, zombieX, zombieY, archetypeId, paddingPx) ||
    (Math.abs(bulletX - zombieX) <= ZOMBIE_HITBOX_BOUNDS[archetypeId].halfWidthPx + paddingPx &&
      Math.abs(bulletY + KEEPER_MUZZLE_HEIGHT_PX - zombieY) <= BULLET_GROUND_TOLERANCE_PX)
  );
}

/**
 * Solid cover stops a bullet only when both the drawn bullet and the ground below it are inside
 * solid tiles. A wall merely standing behind the target's upper body, or below its feet, does not;
 * crossing a wall always does, as its front face is taller than the bullet's height.
 */
export function isBulletBlockedByCover(
  map: GraveyardMapData,
  bulletX: number,
  bulletY: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
): boolean {
  const groundY = bulletY + KEEPER_MUZZLE_HEIGHT_PX;
  return (
    isPointOnFacade(map, bulletX, bulletY, unlockedZone, unlockedZones) &&
    isPointBlockedForProjectile(map, bulletX, groundY, unlockedZone, unlockedZones)
  );
}

export function applySpeedModifiers(
  effectiveBaseSpeedPx: number,
  slowMultipliers: readonly number[],
  archetypeBaseSpeedPx = effectiveBaseSpeedPx,
): number {
  let speed = effectiveBaseSpeedPx;
  for (const mult of slowMultipliers) {
    speed *= mult;
  }
  const floorPx = Math.round(archetypeBaseSpeedPx * SPAWN_CONFIG.minStatMultiplierFloor);
  return Math.max(floorPx, Math.round(speed));
}

export function computeEffectiveZombieStats(
  archetypeId: ZombieArchetypeId,
  zoneId: ZoneId,
  plotTier: PlotTier,
  rareToolId: RareToolId | null = null,
): EffectiveZombieStats {
  const def = ZOMBIE_ARCHETYPES[archetypeId];
  const zone = getZoneById(zoneId);
  const tier = PLOT_TIERS[plotTier];

  const spade = rareToolId ? RARE_ITEMS[rareToolId] : null;

  const rawHpMult =
    zone.zombieHpMult * (1 - tier.hpWeakeningPct) * (1 - (spade?.graveHpWeakeningPct ?? 0));
  const hpMult = Math.max(SPAWN_CONFIG.minStatMultiplierFloor, rawHpMult);
  const maxHp = Math.max(1, Math.round(def.baseHp * hpMult));

  const rawDmgMult =
    zone.zombieDmgMult * (1 - tier.dmgWeakeningPct) * (1 - (spade?.graveDmgWeakeningPct ?? 0));
  const dmgMult = Math.max(SPAWN_CONFIG.minStatMultiplierFloor, rawDmgMult);
  const damage = Math.max(1, Math.round(def.damage * dmgMult));

  const speedMult = Math.max(
    SPAWN_CONFIG.minStatMultiplierFloor,
    (1 - tier.speedWeakeningPct) * (1 - (spade?.graveSpeedWeakeningPct ?? 0)),
  );
  const speedPx = Math.max(1, Math.round(def.speedPx * speedMult));

  return {
    archetypeId: def.id,
    name: def.name,
    maxHp,
    damage,
    speedPx,
    attackCooldownSec: def.attackCooldownSec,
    attackRangePx: def.attackRangePx ?? null,
    projectileSpeedPx: def.projectileSpeedPx ?? null,
    knockbackResistance: def.knockbackResistance,
    collisionRadiusPx: ZOMBIE_COLLISION_RADIUS_PX[archetypeId],
    relicDropBonus: spade?.relicDropBonus ?? 0,
  };
}

export function computeWeaponShotSpecs(
  firearmId: FirearmId,
  weaponLevel: number,
  aimAngleRad: number,
  equippedRareFirearm: RareItemId | null = null,
  rng: () => number = Math.random,
): readonly ProjectileShotSpec[] {
  const def = FIREARMS[firearmId];
  const levelMult = 1 + Math.max(0, weaponLevel - 1) * def.upgradeDamagePctPerLevel;
  const rareCandidate = equippedRareFirearm !== null ? RARE_ITEMS[equippedRareFirearm] : null;
  const rare =
    rareCandidate !== null &&
    rareCandidate.slot === 'firearm' &&
    rareCandidate.baseFirearmId === firearmId
      ? rareCandidate
      : null;

  const damage = Math.max(1, Math.round(def.baseDamage * levelMult));
  const pierceCount = def.pierceCount + (rare?.extraPierce ?? 0);
  const knockbackPx = (def.knockbackPx * (1 + (rare?.knockbackBonusPct ?? 0))) / def.pellets;
  const burnDps = rare?.burnDps ?? 0;
  const burnDurationSec = rare?.burnDurationSec ?? 0;
  const spreadRad = (def.spreadDeg * Math.PI) / 180;

  if (def.pellets <= 1) {
    const jitter = (rng() - 0.5) * spreadRad;
    return [
      {
        angleRad: aimAngleRad + jitter,
        speedPx: def.projectileSpeedPx,
        rangePx: def.rangePx,
        damage,
        pierceCount,
        knockbackPx,
        burnDps,
        burnDurationSec,
      },
    ];
  }

  const shots: ProjectileShotSpec[] = [];
  const startOffset = -spreadRad / 2;
  const step = spreadRad / (def.pellets - 1);
  for (let i = 0; i < def.pellets; i++) {
    shots.push({
      angleRad: aimAngleRad + startOffset + step * i,
      speedPx: def.projectileSpeedPx,
      rangePx: def.rangePx,
      damage,
      pierceCount,
      knockbackPx,
      burnDps,
      burnDurationSec,
    });
  }
  return shots;
}

export function computeDamageAgainstZombie(
  baseDamage: number,
  archetypeId: ZombieArchetypeId,
  equippedRareFirearm: RareItemId | null = null,
  insideLanternLight = false,
): number {
  let dmg = baseDamage;

  if (
    equippedRareFirearm === 'silver_revolver' &&
    (archetypeId === 'dread_brute' || archetypeId === 'blight_spitter')
  ) {
    dmg *= 1 + (RARE_ITEMS.silver_revolver.bonusVsHeavyPct ?? 0);
  }

  if (insideLanternLight) {
    dmg *= 1 + DEFENSES.lantern_post.damageAmpPct;
    if (equippedRareFirearm === 'sanctified_crossbow') {
      dmg *= 1 + (RARE_ITEMS.sanctified_crossbow.lanternLightBonusPct ?? 0);
    }
  }

  return Math.max(1, Math.round(dmg));
}

export function computeKnockbackImpulse(
  baseKnockbackPx: number,
  knockbackResistance: number,
): number {
  return Math.max(0, baseKnockbackPx * (1 - clamp01(knockbackResistance)));
}

export function hasProjectileLineOfSight(
  map: GraveyardMapData,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  unlockedZone: ZoneId,
  unlockedZones?: ReadonlySet<ZoneId>,
  stepPx = 16,
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const distance = Math.hypot(dx, dy);
  const safeStep = Math.max(1, stepPx);
  const steps = Math.max(1, Math.ceil(distance / safeStep));

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sampleX = x0 + dx * t;
    const sampleY = y0 + dy * t;
    if (isPointBlockedForProjectile(map, sampleX, sampleY, unlockedZone, unlockedZones)) {
      return false;
    }
  }
  return true;
}

export function computeScreenEdgeIndicator(
  targetWorldX: number,
  targetWorldY: number,
  viewLeft: number,
  viewTop: number,
  viewWidth: number,
  viewHeight: number,
  marginPx = 42,
): ScreenEdgeIndicator {
  const insideX = targetWorldX >= viewLeft && targetWorldX <= viewLeft + viewWidth;
  const insideY = targetWorldY >= viewTop && targetWorldY <= viewTop + viewHeight;

  if (insideX && insideY) {
    return {
      visible: false,
      screenX: 0,
      screenY: 0,
      angleRad: 0,
    };
  }

  const centerWorldX = viewLeft + viewWidth / 2;
  const centerWorldY = viewTop + viewHeight / 2;
  const dx = targetWorldX - centerWorldX;
  const dy = targetWorldY - centerWorldY;
  const angleRad = Math.atan2(dy, dx);

  const halfInsetW = Math.max(1, viewWidth / 2 - marginPx);
  const halfInsetH = Math.max(1, viewHeight / 2 - marginPx);
  const tx = dx !== 0 ? halfInsetW / Math.abs(dx) : Number.POSITIVE_INFINITY;
  const ty = dy !== 0 ? halfInsetH / Math.abs(dy) : Number.POSITIVE_INFINITY;
  const t = Math.min(tx, ty);

  return {
    visible: true,
    screenX: viewWidth / 2 + dx * t,
    screenY: viewHeight / 2 + dy * t,
    angleRad,
  };
}

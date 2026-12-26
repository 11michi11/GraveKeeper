import { describe, expect, it } from 'vitest';
import { createGraveyardMap, TILE_SIZE, ZOMBIE_ARCHETYPES, type GraveyardMapData, type RareToolId } from '../src/data';
import {
  ZOMBIE_COLLISION_RADIUS_PX,
  applySpeedModifiers,
  computeDamageAgainstZombie,
  computeEffectiveZombieStats,
  computeKnockbackImpulse,
  computeScreenEdgeIndicator,
  computeWeaponShotSpecs,
  getZombieHitboxBounds,
  hasProjectileLineOfSight,
  isBulletBlockedByCover,
  isBulletHittingZombie,
  isPointInZombieHitbox,
  KEEPER_MUZZLE_HEIGHT_PX,
} from '../src/game/core/combat';

function tileCenter(tx: number, ty: number): { x: number; y: number } {
  return {
    x: tx * TILE_SIZE + TILE_SIZE / 2,
    y: ty * TILE_SIZE + TILE_SIZE / 2,
  };
}

describe('computeEffectiveZombieStats', () => {
  it('computes baseline Zone 1 Tier 1 stats across all 4 archetypes', () => {
    const archetypes = ['shambler', 'ghoul', 'blight_spitter', 'dread_brute'] as const;

    for (const id of archetypes) {
      const def = ZOMBIE_ARCHETYPES[id];
      const stats = computeEffectiveZombieStats(id, 1, 1);

      expect(stats.archetypeId).toBe(id);
      expect(stats.maxHp).toBe(def.baseHp);
      expect(stats.damage).toBe(def.damage);
      expect(stats.speedPx).toBe(def.speedPx);
      expect(stats.attackCooldownSec).toBe(def.attackCooldownSec);
      expect(stats.attackRangePx).toBe(def.attackRangePx ?? null);
      expect(stats.projectileSpeedPx).toBe(def.projectileSpeedPx ?? null);
      expect(stats.knockbackResistance).toBe(def.knockbackResistance);
      expect(stats.collisionRadiusPx).toBe(ZOMBIE_COLLISION_RADIUS_PX[id]);
      // Must fit through an opening of one square, with room to steer.
      expect(stats.collisionRadiusPx * 2).toBeLessThanOrEqual(TILE_SIZE - 12);
    }
  });

  it('scales stats across zones (Z1..Z5) and weakens with plot tiers (1..5)', () => {
    // Zone 5: hpMult 2.1, dmgMult 1.6; Tier 1: no weakening
    const z5t1 = computeEffectiveZombieStats('shambler', 5, 1);
    expect(z5t1.maxHp).toBe(Math.round(36 * 2.1)); // 76
    expect(z5t1.damage).toBe(Math.round(10 * 1.6)); // 16

    // Zone 3: hpMult 1.45, dmgMult 1.25; Tier 3: -30% HP, -20% dmg
    const z3t3 = computeEffectiveZombieStats('dread_brute', 3, 3);
    expect(z3t3.maxHp).toBe(Math.round(115 * 1.45 * 0.7)); // 117
    expect(z3t3.damage).toBe(Math.round(22 * 1.25 * 0.8)); // 22

    // Zone 2: hpMult 1.2, dmgMult 1.1; Tier 2: -15% HP, -10% dmg; Blessed Spade -15% HP
    const z2t2Tool = computeEffectiveZombieStats('ghoul', 2, 2, 'blessed_spade');
    expect(z2t2Tool.maxHp).toBe(Math.round(24 * 1.2 * 0.85 * 0.85)); // 21
    expect(z2t2Tool.damage).toBe(Math.round(8 * 1.1 * 0.9)); // 8
  });

  it('enforces the exact 0.35x stat multiplier floor', () => {
    // Zone 1 (1.0) * Tier 5 (0.40) * Blessed Spade (0.85) = 0.34 -> clamped to 0.35
    const clamped = computeEffectiveZombieStats('dread_brute', 1, 5, 'blessed_spade');
    expect(clamped.maxHp).toBe(Math.round(115 * 0.35)); // 40 (not 39!)
    // Damage: Zone 1 (1.0) * Tier 5 (0.60) = 0.60 (above floor)
    expect(clamped.damage).toBe(Math.round(22 * 0.6)); // 13
    // Speed: Tier 5 reduces by 32% (0.68x, above 0.35x floor)
    expect(clamped.speedPx).toBe(Math.round(82 * (1 - 0.32))); // 56
  });

  it('reduces zombie speedPx across plot tiers', () => {
    expect(computeEffectiveZombieStats('shambler', 1, 1).speedPx).toBe(115);
    expect(computeEffectiveZombieStats('shambler', 1, 2).speedPx).toBe(Math.round(115 * 0.92));
    expect(computeEffectiveZombieStats('shambler', 1, 3).speedPx).toBe(Math.round(115 * 0.84));
    expect(computeEffectiveZombieStats('shambler', 1, 4).speedPx).toBe(Math.round(115 * 0.76));
    expect(computeEffectiveZombieStats('shambler', 1, 5).speedPx).toBe(Math.round(115 * 0.68));
  });
});

describe('rare spade graves', () => {
  it('applies each spade bonus on top of the plot tier', () => {
    const plain = computeEffectiveZombieStats('shambler', 1, 2);
    const stats = (id: RareToolId) => computeEffectiveZombieStats('shambler', 1, 2, id);
    const numbers = ({ maxHp, damage, speedPx, relicDropBonus }: typeof plain) => [
      maxHp,
      damage,
      speedPx,
      relicDropBonus,
    ];
    expect(numbers(plain)).toEqual([31, 9, 106, 0]);
    expect(numbers(stats('blessed_spade'))).toEqual([26, 9, 106, 0]);
    expect(numbers(stats('gilded_shovel'))).toEqual([31, 9, 106, 0]);
    expect(numbers(stats('relic_shovel'))).toEqual([31, 9, 106, 0.1]);
    expect(numbers(stats('pallbearer_spade'))).toEqual([31, 9, 90, 0]);
    expect(numbers(stats('saints_spade'))).toEqual([26, 8, 106, 0]);
  });
});

describe('applySpeedModifiers', () => {
  it('stacks slow multipliers and enforces the 0.35x archetype base speed floor', () => {
    expect(applySpeedModifiers(100, [])).toBe(100);
    expect(applySpeedModifiers(100, [0.8])).toBe(80);
    expect(applySpeedModifiers(100, [0.8, 0.65])).toBe(52);
    // Stacked slows below 0.35x of archetype base speed clamp cleanly to 0.35x
    expect(applySpeedModifiers(100, [0.6, 0.65, 0.5], 115)).toBe(Math.round(115 * 0.35));
    expect(applySpeedModifiers(80, [0.6, 0.65, 0.8], 115)).toBe(Math.round(115 * 0.35));
  });
});

describe('zombie full-silhouette hitbox', () => {
  it('hits head, torso, and feet across archetypes while rejecting points clearly outside', () => {
    const zx = 200;
    const zy = 300;
    const bounds = getZombieHitboxBounds('shambler');
    expect(bounds).toEqual({ halfWidthPx: 22, topOffsetPx: 54, bottomOffsetPx: 18 });

    // Head, torso, feet
    expect(isPointInZombieHitbox(zx, zy - 50, zx, zy, 'shambler')).toBe(true);
    expect(isPointInZombieHitbox(zx, zy - 20, zx, zy, 'shambler')).toBe(true);
    expect(isPointInZombieHitbox(zx, zy + 16, zx, zy, 'shambler')).toBe(true);
    // Inside padding margin
    expect(isPointInZombieHitbox(zx + 27, zy - 20, zx, zy, 'shambler', 6)).toBe(true);

    // Clearly outside
    expect(isPointInZombieHitbox(zx + 35, zy - 20, zx, zy, 'shambler', 6)).toBe(false);
    expect(isPointInZombieHitbox(zx, zy - 68, zx, zy, 'shambler', 6)).toBe(false);
    expect(isPointInZombieHitbox(zx, zy + 30, zx, zy, 'shambler', 6)).toBe(false);

    // Dread brute has taller & wider silhouette
    expect(isPointInZombieHitbox(zx, zy - 100, zx, zy, 'dread_brute')).toBe(true);
    expect(isPointInZombieHitbox(zx + 36, zy - 30, zx, zy, 'dread_brute')).toBe(true);
  });
});

describe('computeWeaponShotSpecs', () => {
  it('computes Revolver single shot, base damage, spread jitter, and level scaling', () => {
    const base = computeWeaponShotSpecs('revolver', 1, 0, null, () => 0.5);
    expect(base).toHaveLength(1);
    expect(base[0]!.damage).toBe(14);
    expect(base[0]!.angleRad).toBeCloseTo(0, 6);
    expect(base[0]!.pierceCount).toBe(0);
    expect(base[0]!.burnDps).toBe(0);

    const lv3 = computeWeaponShotSpecs('revolver', 3, Math.PI / 2, null, () => 1);
    expect(lv3[0]!.damage).toBe(Math.round(14 * 1.3)); // 18
    expect(lv3[0]!.angleRad).toBeCloseTo(Math.PI / 2 + (1 * Math.PI) / 180, 6);
  });

  it('computes Blunderbuss 5-pellet cone and Hellfire rare bonuses', () => {
    const standard = computeWeaponShotSpecs('blunderbuss', 1, 0, null);
    expect(standard).toHaveLength(5);
    const halfSpreadRad = (18 * Math.PI) / 180;
    expect(standard[0]!.angleRad).toBeCloseTo(-halfSpreadRad, 6);
    expect(standard[2]!.angleRad).toBeCloseTo(0, 6);
    expect(standard[4]!.angleRad).toBeCloseTo(halfSpreadRad, 6);
    expect(standard[0]!.burnDps).toBe(0);
    expect(standard[0]!.knockbackPx).toBeCloseTo(84 / 5, 6);

    const hellfire = computeWeaponShotSpecs('blunderbuss', 1, 0, 'hellfire_blunderbuss');
    expect(hellfire).toHaveLength(5);
    expect(hellfire[0]!.burnDps).toBe(6);
    expect(hellfire[0]!.burnDurationSec).toBe(2.0);
    expect(hellfire[0]!.knockbackPx).toBeCloseTo((84 * 1.3) / 5, 6);
  });

  it('computes Crossbow pierce and Sanctified Crossbow +2 pierce bonus', () => {
    const standard = computeWeaponShotSpecs('crossbow', 1, 0, null);
    expect(standard).toHaveLength(1);
    expect(standard[0]!.damage).toBe(34);
    expect(standard[0]!.pierceCount).toBe(2);

    const sanctified = computeWeaponShotSpecs('crossbow', 1, 0, 'sanctified_crossbow');
    expect(sanctified[0]!.pierceCount).toBe(4);
  });
});

describe('computeDamageAgainstZombie', () => {
  it('applies silver_revolver +25% bonus only against Dread Brute and Blight Spitter', () => {
    expect(computeDamageAgainstZombie(20, 'dread_brute', 'silver_revolver')).toBe(25);
    expect(computeDamageAgainstZombie(20, 'blight_spitter', 'silver_revolver')).toBe(25);
    expect(computeDamageAgainstZombie(20, 'shambler', 'silver_revolver')).toBe(20);
    expect(computeDamageAgainstZombie(20, 'ghoul', 'silver_revolver')).toBe(20);
  });

  it('adds 20% in lantern light, and 20% more for sanctified_crossbow', () => {
    expect(computeDamageAgainstZombie(30, 'shambler', null, true)).toBe(36);
    expect(computeDamageAgainstZombie(30, 'shambler', 'sanctified_crossbow', true)).toBe(43);
    expect(computeDamageAgainstZombie(30, 'shambler', 'sanctified_crossbow', false)).toBe(30);
  });
});

describe('computeKnockbackImpulse', () => {
  it('applies knockback resistance accurately (dread_brute 50%)', () => {
    expect(computeKnockbackImpulse(80, 0)).toBeCloseTo(80, 6);
    expect(computeKnockbackImpulse(80, 0.5)).toBeCloseTo(40, 6);
    expect(computeKnockbackImpulse(80, 1)).toBeCloseTo(0, 6);
  });
});

describe('hasProjectileLineOfSight', () => {
  const map = createGraveyardMap();

  it('returns true over open alleys and low plots', () => {
    const start = tileCenter(map.spawnTile.x, map.spawnTile.y);
    const sameRowOpen = tileCenter(map.spawnTile.x + 2, map.spawnTile.y);
    expect(hasProjectileLineOfSight(map, start.x, start.y, sameRowOpen.x, sameRowOpen.y, 1)).toBe(
      true,
    );

    const plot = map.plots[0];
    expect(plot).toBeDefined();
    const plotPt = tileCenter(plot!.x, plot!.y);
    expect(hasProjectileLineOfSight(map, plotPt.x - 16, plotPt.y, plotPt.x + 16, plotPt.y, 1)).toBe(
      true,
    );
  });

  it('returns false when blocked by WALL, CHAPEL_BUILDING, STATION, or locked GATE', () => {
    const wall = map.tiles.find((t) => t.type === 'WALL');
    const station = map.stations[0];
    expect(wall).toBeDefined();
    expect(station).toBeDefined();

    const wallPt = tileCenter(wall!.x, wall!.y);
    expect(
      hasProjectileLineOfSight(map, wallPt.x - TILE_SIZE, wallPt.y, wallPt.x + TILE_SIZE, wallPt.y, 1),
    ).toBe(false);

    const chapelPt = tileCenter(map.chapelBuilding.x, map.chapelBuilding.y);
    expect(
      hasProjectileLineOfSight(
        map,
        chapelPt.x,
        chapelPt.y + TILE_SIZE * 2,
        chapelPt.x,
        chapelPt.y,
        1,
      ),
    ).toBe(false);

    const stationPt = tileCenter(station!.x, station!.y + station!.height - 1);
    expect(
      hasProjectileLineOfSight(
        map,
        stationPt.x - TILE_SIZE,
        stationPt.y,
        stationPt.x + TILE_SIZE,
        stationPt.y,
        1,
      ),
    ).toBe(false);

    const beforeGate = tileCenter(57, 48);
    const afterGate = tileCenter(59, 48);
    expect(hasProjectileLineOfSight(map, beforeGate.x, beforeGate.y, afterGate.x, afterGate.y, 1)).toBe(
      false,
    );
    expect(hasProjectileLineOfSight(map, beforeGate.x, beforeGate.y, afterGate.x, afterGate.y, 2)).toBe(
      true,
    );
  });
});

describe('computeScreenEdgeIndicator', () => {
  const viewLeft = 100;
  const viewTop = 200;
  const viewWidth = 800;
  const viewHeight = 600;
  const margin = 42;

  it('is hidden when target is inside the viewport', () => {
    const result = computeScreenEdgeIndicator(500, 500, viewLeft, viewTop, viewWidth, viewHeight, margin);
    expect(result.visible).toBe(false);
  });

  it('pins cleanly to all 4 edges with exact angles when off-screen', () => {
    // Center is (500, 500)
    const right = computeScreenEdgeIndicator(1500, 500, viewLeft, viewTop, viewWidth, viewHeight, margin);
    expect(right.visible).toBe(true);
    expect(right.screenX).toBeCloseTo(viewWidth - margin, 4);
    expect(right.screenY).toBeCloseTo(viewHeight / 2, 4);
    expect(right.angleRad).toBeCloseTo(0, 6);

    const left = computeScreenEdgeIndicator(-500, 500, viewLeft, viewTop, viewWidth, viewHeight, margin);
    expect(left.visible).toBe(true);
    expect(left.screenX).toBeCloseTo(margin, 4);
    expect(left.screenY).toBeCloseTo(viewHeight / 2, 4);
    expect(Math.abs(left.angleRad)).toBeCloseTo(Math.PI, 6);

    const down = computeScreenEdgeIndicator(500, 1400, viewLeft, viewTop, viewWidth, viewHeight, margin);
    expect(down.visible).toBe(true);
    expect(down.screenX).toBeCloseTo(viewWidth / 2, 4);
    expect(down.screenY).toBeCloseTo(viewHeight - margin, 4);
    expect(down.angleRad).toBeCloseTo(Math.PI / 2, 6);

    const up = computeScreenEdgeIndicator(500, -400, viewLeft, viewTop, viewWidth, viewHeight, margin);
    expect(up.visible).toBe(true);
    expect(up.screenX).toBeCloseTo(viewWidth / 2, 4);
    expect(up.screenY).toBeCloseTo(margin, 4);
    expect(up.angleRad).toBeCloseTo(-Math.PI / 2, 6);
  });
});

describe('chest-height bullets', () => {
  const archetypes = ['shambler', 'ghoul', 'blight_spitter', 'dread_brute'] as const;
  // Rows: open ground (0-1), one horizontal wall (2), open ground (3-4)
  const map = {
    width: 5,
    height: 5,
    tiles: Array.from({ length: 25 }, (_, i) => ({
      x: i % 5,
      y: Math.floor(i / 5),
      type: Math.floor(i / 5) === 2 ? 'WALL' : 'ALLEY',
    })),
  } as unknown as GraveyardMapData;
  const x = 2.5 * TILE_SIZE;
  const wallTop = 2 * TILE_SIZE;
  const wallBottom = 3 * TILE_SIZE;

  it('hits every zombie type with a level shot, also when it stands slightly higher or lower', () => {
    for (const id of archetypes) {
      for (const dy of [-20, 0, 20]) {
        expect(isBulletHittingZombie(x, 300 - KEEPER_MUZZLE_HEIGHT_PX, x, 300 + dy, id), id).toBe(true);
      }
      expect(isBulletHittingZombie(x + 60, 300 - KEEPER_MUZZLE_HEIGHT_PX, x, 300, id), id).toBe(false);
    }
  });

  it('is not stopped by a wall behind the upper body or below the feet', () => {
    const belowWall = wallBottom + 20;
    expect(isBulletBlockedByCover(map, x, belowWall - KEEPER_MUZZLE_HEIGHT_PX, 1)).toBe(false);
    expect(isBulletBlockedByCover(map, x, wallTop - 14, 1)).toBe(false);
  });

  it('never crosses a wall, from any side or bullet phase', () => {
    for (let phase = 0; phase < 14; phase++) {
      for (const dir of [1, -1]) {
        let blocked = false;
        for (let y = dir > 0 ? phase : 5 * TILE_SIZE - phase; y >= 0 && y <= 5 * TILE_SIZE; y += dir * 14) {
          blocked ||= isBulletBlockedByCover(map, x, y, 1);
        }
        expect(blocked, `phase ${phase} dir ${dir}`).toBe(true);
      }
    }
  });
});

import Phaser from 'phaser';
import {
  type GraveyardMapData,
  type InputState,
  type RareItemId,
  SKILLS,
  type ZoneId,
} from '../../data';
import {
  KEEPER_BODY_RADIUS_PX,
  moveKeeperAmongBodies,
  resolveBodies,
  type KeeperBody,
  type WallMover,
} from '../core/bodyCollision';
import { KEEPER_HALF_H, KEEPER_HALF_W, moveWithTileCollision } from '../core/collision';
import { KEEPER_HIT_IFRAMES_SEC, KEEPER_MUZZLE_HEIGHT_PX } from '../core/combat';
import type { GraveRecord } from '../core/graves';
import {
  createNightSpawnerState,
  stepNightSpawner,
  type NightSpawnerState,
} from '../core/spawner';
import type { WorldLightSource } from '../core/lighting';
import { Effects } from './combat/Effects';
import { LootSystem } from './combat/LootSystem';
import { Overlays } from './combat/overlays';
import { Projectiles } from './combat/Projectiles';
import { AreaSkills } from './combat/skills/areaSkills';
import { InstantSkills } from './combat/skills/instantSkills';
import { LineSkills } from './combat/skills/lineSkills';
import { SkillFx } from './combat/skills/SkillFx';
import { NO_WEAR, ZombieHorde } from './combat/ZombieHorde';
import type {
  ActiveZombie,
  GunContext,
  GunTickResult,
  NightCombatTickResult,
  NightCombatUpdateContext,
} from './combat/types';

export type {
  GunContext,
  GunTickResult,
  NightCombatTickResult,
  NightCombatUpdateContext,
  SkillAttack,
} from './combat/types';

/**
 * Self-contained Night Combat simulation and Phaser visual manager.
 * Holds the spawner and the order of a tick; the parts live in `combat/`: zombies, projectiles,
 * instant and aimed skills, loot, effects and the night warnings.
 */
export class NightCombatManager {
  private readonly map: GraveyardMapData;

  private readonly overlays: Overlays;
  private readonly effects: Effects;
  private readonly loot: LootSystem;
  private readonly horde: ZombieHorde;
  private readonly projectiles: Projectiles;
  private readonly skills: InstantSkills;
  private readonly lineSkills: LineSkills;
  private readonly areaSkills: AreaSkills;
  private readonly skillFx: SkillFx;

  private spawnerState: NightSpawnerState = createNightSpawnerState([]);

  private animTimeSec = 0;
  private active = false;
  private destroyed = false;

  /** Damage to the Keeper in this tick; one reused object for everything that can hurt. */
  private readonly keeperHurt = {
    taken: 0,
    iframeSec: 0,
    ctx: null as NightCombatUpdateContext | null,
    hurt(amount: number): void {
      const ctx = this.ctx!;
      if (amount <= 0 || this.iframeSec > 0 || ctx.isRolling) {
        return;
      }
      this.taken += amount;
      this.iframeSec = KEEPER_HIT_IFRAMES_SEC;
      if (ctx.screenShakeEnabled) {
        ctx.camera.shake(120, 0.004);
      }
    },
  };

  private readonly spitBile = (z: ActiveZombie, targetX: number, targetY: number): void =>
    this.projectiles.spawnBile(z, targetX, targetY);

  constructor(scene: Phaser.Scene, map: GraveyardMapData) {
    this.map = map;

    this.overlays = new Overlays(scene, map);
    this.effects = new Effects(scene);
    this.loot = new LootSystem(scene, this.effects);
    this.horde = new ZombieHorde(scene, map, this.effects, this.loot);
    this.projectiles = new Projectiles(scene, map, this.effects, this.horde);
    this.skills = new InstantSkills(map, this.effects, this.horde, this.projectiles);
    this.skillFx = new SkillFx(scene, this.effects);
    this.lineSkills = new LineSkills(map, this.effects, this.horde, this.skillFx);
    this.areaSkills = new AreaSkills(map, this.horde, this.skillFx);
  }

  /** What the running aimed skills light up; empty when there are none. */
  get skillLights(): readonly WorldLightSource[] {
    return this.skillFx.lights;
  }

  beginNight(
    activeUnconsecratedGraves: readonly GraveRecord[],
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
  ): void {
    this.reset();
    this.active = true;
    this.spawnerState = createNightSpawnerState(activeUnconsecratedGraves);
    this.horde.beginNight(unlockedZone, unlockedZones);
  }

  update(ctx: NightCombatUpdateContext): NightCombatTickResult {
    if (this.destroyed || !this.active) {
      return {
        keeperX: ctx.playerX,
        keeperY: ctx.playerY,
        keeperDamageTaken: 0,
        keeperHealedHp: 0,
        relicsCollected: 0,
        rareItemsCollected: [],
        zombiesSlainThisTick: 0,
        spikeWear: NO_WEAR,
        zombiesRemaining: 0,
        keeperIframeSec: 0,
        isFiring: false,
        aimAngleRad: null,
        dawnReady: false,
      };
    }

    const dt = this.tickGunTimers(ctx.dtSec);
    const hurt = this.keeperHurt;
    hurt.iframeSec = Math.max(0, hurt.iframeSec - dt);
    hurt.taken = 0;
    hurt.ctx = ctx;

    let keeperHealedHp = 0;
    let relicsCollected = 0;
    const rareItemsCollected: RareItemId[] = [];
    this.horde.slainThisTick = 0;

    // 1. Refresh BFS Flow-Field at 5 Hz or when Keeper changes tile / unlocked zones change.
    this.horde.refreshFlowFieldIfNeeded(
      dt,
      ctx.playerX,
      ctx.playerY,
      ctx.unlockedZone,
      ctx.unlockedZones,
    );

    // 2. Step staggered cluster grave spawner & spawn erupted zombies.
    const spawnerStep = stepNightSpawner(this.spawnerState, dt, this.horde.list.length);
    this.spawnerState = spawnerStep.state;
    for (const grave of spawnerStep.spawnedGraves) {
      this.horde.spawn(grave, ctx.unlockedZone, ctx.unlockedZones);
    }
    this.overlays.renderTelegraphs(this.spawnerState, this.animTimeSec);

    // 3. Resolve twin-stick aim angle from the Keeper's chest (NO auto-aim).
    const inputAngleRad = this.resolveAimAngle(ctx.input, ctx.playerX, ctx.playerY);
    const aimAngleRad = inputAngleRad ?? (ctx.skillAttack ? ctx.facingAngleRad : null);
    if (ctx.skillAttack !== null && aimAngleRad !== null) {
      this.skills.cast(ctx.skillAttack, aimAngleRad, ctx);
    }
    this.castAimed(ctx);
    this.skills.step(dt, ctx.playerX, ctx.playerY);
    this.areaSkills.step(dt, ctx);
    const isFiring = this.projectiles.tryFire(ctx, inputAngleRad);

    // 4. Update living zombies (flow-field, separation, melee & blight spitter ranged AI).
    const spikeWear = this.horde.applyEffects(dt, ctx);
    this.horde.move(dt, ctx, this.spitBile);

    // Contact is judged on final positions, so what hurts is what is seen touching.
    const keeper = this.createKeeperBody(ctx.playerX, ctx.playerY);
    resolveBodies(
      this.horde.list,
      ctx.isRolling ? null : keeper,
      this.createWallMover(ctx.unlockedZone, ctx.unlockedZones),
    );
    this.horde.contact(keeper, hurt);
    this.horde.syncViews();

    // 5. Step player bullets (sub-stepped <= 14px to prevent body/wall tunneling).
    this.projectiles.updateBullets(
      dt,
      ctx.unlockedZone,
      ctx.unlockedZones,
      ctx.rareSpadePool,
    );

    // 6. Step enemy toxic bile orbs (blocked by walls/buildings/locked gates, passes over plots).
    this.projectiles.updateBile(dt, ctx, hurt);

    // 7. Update loot drops & Dawn auto-magnetization.
    if (this.spawnerState.isComplete && this.horde.list.length === 0) {
      this.loot.startDawnMagnet();
    }
    const lootResult = this.loot.update(dt, ctx.playerX, ctx.playerY);
    relicsCollected += lootResult.relics;
    keeperHealedHp += lootResult.healedHp;
    for (const rareId of lootResult.rareItems) {
      rareItemsCollected.push(rareId);
    }

    // 8. Render projectiles, muzzle flashes, sparks, floating texts & last-zombie chevron.
    this.projectiles.render();
    this.renderVfx(dt);
    this.skills.render(dt, ctx, this.animTimeSec);
    this.skillFx.render(dt);
    this.effects.renderTexts(dt);
    this.overlays.renderLastZombie(
      this.spawnerState,
      this.horde.list,
      ctx.camera,
      this.animTimeSec,
    );

    const unspawnedCount = Math.max(
      0,
      this.spawnerState.totalExpectedZombies - this.spawnerState.spawnedCount,
    );
    const zombiesRemaining = this.horde.list.length + unspawnedCount;
    const dawnReady =
      this.spawnerState.isComplete &&
      this.horde.list.length === 0 &&
      this.loot.count === 0;

    return {
      keeperX: keeper.x,
      keeperY: keeper.y,
      keeperDamageTaken: hurt.taken,
      keeperHealedHp,
      relicsCollected,
      rareItemsCollected,
      zombiesSlainThisTick: this.horde.slainThisTick,
      spikeWear,
      zombiesRemaining,
      keeperIframeSec: hurt.iframeSec,
      isFiring: isFiring || ctx.skillAttack !== null || ctx.aimedCast !== null,
      // The Keeper turns to where an aimed skill goes, wherever the player aims now.
      aimAngleRad: ctx.aimedCast?.angleRad ?? aimAngleRad,
      dawnReady,
    };
  }

  private castAimed(ctx: NightCombatUpdateContext): void {
    const cast = ctx.aimedCast;
    if (cast === null) {
      return;
    }
    if (SKILLS[cast.skillId].targeting === 'pause_line') {
      this.lineSkills.cast(cast, ctx);
    } else {
      this.areaSkills.cast(cast, ctx);
    }
  }

  /** By Day only the gun works: bullets, wall impacts and flashes, with no night rules. */
  updateDay(ctx: GunContext): GunTickResult {
    if (this.destroyed || this.active) {
      return { isFiring: false, aimAngleRad: null };
    }
    const dt = this.tickGunTimers(ctx.dtSec);
    const aimAngleRad = this.resolveAimAngle(ctx.input, ctx.playerX, ctx.playerY);
    const isFiring = this.projectiles.tryFire(ctx, aimAngleRad);
    this.projectiles.updateBullets(dt, ctx.unlockedZone, ctx.unlockedZones, ctx.rareSpadePool);
    this.projectiles.render();
    this.renderVfx(dt);
    return { isFiring, aimAngleRad };
  }

  /** The Keeper's walking step, blocked by zombies (not used while rolling). */
  moveKeeper(
    x: number,
    y: number,
    dx: number,
    dy: number,
    unlockedZone: ZoneId,
    unlockedZones: ReadonlySet<ZoneId>,
  ): { x: number; y: number } {
    return moveKeeperAmongBodies(
      this.createKeeperBody(x, y),
      dx,
      dy,
      this.horde.list,
      this.createWallMover(unlockedZone, unlockedZones),
    );
  }

  private tickGunTimers(dtSec: number): number {
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    this.animTimeSec += dt;
    this.projectiles.tickCooldown(dt);
    return dt;
  }

  private createKeeperBody(x: number, y: number): KeeperBody {
    return { x, y, radius: KEEPER_BODY_RADIUS_PX, halfW: KEEPER_HALF_W, halfH: KEEPER_HALF_H };
  }

  private createWallMover(unlockedZone: ZoneId, unlockedZones: ReadonlySet<ZoneId>): WallMover {
    return (x, y, dx, dy, halfW, halfH) =>
      moveWithTileCollision(this.map, x, y, dx, dy, halfW, halfH, unlockedZone, unlockedZones);
  }

  reset(): void {
    this.horde.clear();
    this.loot.clear();
    this.effects.clear();

    this.projectiles.clear();

    this.spawnerState = createNightSpawnerState([]);
    this.skills.clear();
    this.skillFx.clear();
    this.areaSkills.clear();
    this.keeperHurt.taken = 0;
    this.keeperHurt.iframeSec = 0;
    this.keeperHurt.ctx = null;
    this.active = false;

    if (!this.destroyed) {
      this.overlays.clear();
      this.projectiles.graphics.clear();
      this.effects.graphics.clear();
    }
  }

  destroy(): void {
    if (this.destroyed) {
      return;
    }
    this.reset();
    this.destroyed = true;
    this.overlays.destroy();
    this.projectiles.graphics.destroy();
    this.effects.graphics.destroy();
    this.skillFx.destroy();
  }

  private resolveAimAngle(
    input: InputState,
    playerX: number,
    playerY: number,
  ): number | null {
    if (input.inputMode === 'desktop' && input.aimWorld !== null) {
      const dx = input.aimWorld.x - playerX;
      const dy = input.aimWorld.y - (playerY - KEEPER_MUZZLE_HEIGHT_PX);
      if (Math.hypot(dx, dy) > 2) {
        return Math.atan2(dy, dx);
      }
    }
    if (input.hasAimInput && Math.hypot(input.aim.x, input.aim.y) > 0.05) {
      return Math.atan2(input.aim.y, input.aim.x);
    }
    return null;
  }

  /** First on the shared vfx layer each tick: clears it, then spitter glows, flashes and sparks. */
  private renderVfx(dt: number): void {
    const g = this.effects.graphics;
    g.clear();

    this.horde.renderSpitGlows(g, this.animTimeSec);
    this.effects.render(dt);
  }
}

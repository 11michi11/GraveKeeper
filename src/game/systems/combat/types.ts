import type Phaser from 'phaser';
import type {
  FacingDirection,
  FirearmId,
  InputState,
  RareItemId,
  RareToolId,
  SkillId,
  ZoneId,
} from '../../../data';
import type { SkillCast } from '../../core/aimedSkills';
import type { EffectiveZombieStats } from '../../core/combat';
import type { PlacedDefenseState } from '../../core/graves';

export interface ArchetypeVisualSpec {
  /** Prefix of the texture and animation keys. */
  readonly sheet: 'zombie_shambler' | 'zombie_ghoul' | 'zombie_blight_spitter' | 'zombie_dread_brute';
  readonly scale: number;
  readonly timeScale: number;
  readonly barWidth: number;
  readonly headOffsetY: number;
  readonly shadowWidth: number;
  readonly shadowHeight: number;
}

export interface ActiveZombie {
  id: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  stats: EffectiveZombieStats;
  facing: FacingDirection;
  attackCooldownSec: number;
  spitWindupSec: number;
  hitFlashSec: number;
  knockVx: number;
  knockVy: number;
  isInLanternLight: boolean;
  isOnSpikes: boolean;
  spikeCooldownSec: number;
  burnDps: number;
  burnRemainingSec: number;
  burnTickSec: number;
  /** Hallowed Chains: seconds still rooted, then seconds still slowed. */
  holdSec: number;
  slowSec: number;
  /** Seconds without walking or attacking. */
  stunSec: number;
  /** Seconds without walking (Lead Tempest). */
  haltSec: number;
  /** Inside a Lantern Flare. */
  isWeakened: boolean;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Ellipse;
  hpBarBg: Phaser.GameObjects.Rectangle;
  hpBarFill: Phaser.GameObjects.Rectangle;
  visual: ArchetypeVisualSpec;
}

/** An instant attack skill used this tick. */
export interface SkillAttack {
  readonly skillId: SkillId;
  readonly level: number;
}

/** What firing the equipped gun needs, by Day and by Night. */
export interface GunContext {
  readonly dtSec: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly input: InputState;
  readonly unlockedZone: ZoneId;
  readonly unlockedZones: ReadonlySet<ZoneId>;
  /** Rare spades that a kill may drop. */
  readonly rareSpadePool: readonly RareToolId[];
  readonly equippedFirearmId: FirearmId;
  readonly equippedRareFirearm: RareItemId | null;
  readonly firearmLevel: number;
  /** Evade Roll: nothing hurts the Keeper and the gun stays silent. */
  readonly isRolling: boolean;
}

export interface NightCombatUpdateContext extends GunContext {
  readonly placedDefenses: ReadonlyMap<string, PlacedDefenseState>;
  readonly skillAttack: SkillAttack | null;
  /** An aimed skill confirmed since the last tick. */
  readonly aimedCast: SkillCast | null;
  /** Used for skills when the player is not aiming. */
  readonly facingAngleRad: number;
  /** Remaining Sanctuary Ward strength from 0 to 1. */
  readonly wardStrength: number;
  readonly camera: Phaser.Cameras.Scene2D.Camera;
  readonly screenShakeEnabled: boolean;
}

export interface GunTickResult {
  readonly isFiring: boolean;
  readonly aimAngleRad: number | null;
}

export interface NightCombatTickResult extends GunTickResult {
  /** Differs from the given position only if a wedged zombie had to nudge the Keeper. */
  readonly keeperX: number;
  readonly keeperY: number;
  readonly keeperDamageTaken: number;
  readonly keeperHealedHp: number;
  readonly relicsCollected: number;
  readonly rareItemsCollected: readonly RareItemId[];
  readonly zombiesSlainThisTick: number;
  /** Durability lost by each Iron Spikes this tick. */
  readonly spikeWear: ReadonlyMap<string, number>;
  readonly zombiesRemaining: number;
  readonly keeperIframeSec: number;
  readonly dawnReady: boolean;
}

/** What can hurt the Keeper reports it here; i-frames and rolling are applied by the receiver. */
export interface KeeperHurt {
  hurt(amount: number): void;
}

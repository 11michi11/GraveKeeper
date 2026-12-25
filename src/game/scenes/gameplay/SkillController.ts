import type { GameBridge, SkillSlotHud } from '../../../bridge';
import {
  SKILLS,
  type InputState,
  type SkillId,
  type SkillSlotIndex,
  type Vec2,
} from '../../../data';
import {
  absorbDamage,
  checkSkillCast,
  getSkillStats,
  getWaitSec,
  IDLE_SKILL_RUNTIME,
  isAnySkillActive,
  startSkill,
  stepSkillRuntime,
  WARD_SPEED_MULT,
  type SkillRuntime,
} from '../../core/skills';
import type { SkillAttack } from '../../systems/NightCombatManager';
import type { KeeperView } from './KeeperView';
import { FACING_ANGLES, type RunState } from './runState';

const SKILL_HUD_INTERVAL_SEC = 0.1;
const ROLL_GHOST_INTERVAL_SEC = 0.06;

/** The Keeper's skills at night: what is pressed, what is running and what cools down. */
export class SkillController {
  private runtime: SkillRuntime = IDLE_SKILL_RUNTIME;
  /** Slot pressed since the last frame; it is used in the next one. */
  private pressedSlot: SkillSlotIndex | null = null;
  private hudTimerSec = 0;
  private rollGhostTimerSec = 0;
  /** Reused by movement(), which runs every frame. */
  private readonly moveState = { dash: { remainingSec: 0, vx: 0, vy: 0 }, speedMult: 1 };

  constructor(
    private readonly run: RunState,
    private readonly bridge: GameBridge,
    private readonly view: KeeperView,
    private readonly syncHud: () => void,
    /** A ready aimed skill was pressed: the player picks the target first. */
    private readonly beginTargeting: (skillId: SkillId, level: number) => void,
  ) {}

  press(slot: SkillSlotIndex): void {
    this.pressedSlot = slot;
  }

  /** The slot pressed since the last frame, for frames in which no skill runs. */
  takePress(): SkillSlotIndex | null {
    const slot = this.pressedSlot;
    this.pressedSlot = null;
    return slot;
  }

  isReady(skillId: SkillId): boolean {
    return checkSkillCast(this.runtime, skillId, this.run.keeper.mana) === 'ready';
  }

  /** Spends the Mana and starts the cooldown. */
  pay(skillId: SkillId, level: number, rollAngleRad = 0): void {
    this.runtime = startSkill(this.runtime, skillId, level, rollAngleRad);
    this.run.keeper.mana -= SKILLS[skillId].manaCost;
    this.hudTimerSec = SKILL_HUD_INTERVAL_SEC;
    this.rollGhostTimerSec = 0;
    this.syncHud();
  }

  /** Runs a night frame. Returns the skill cast now if it attacks zombies right away. */
  step(dt: number, input: InputState): SkillAttack | null {
    this.countDown(dt);
    const pressedByKey = input.skillTriggers.indexOf(true);
    const slot = pressedByKey >= 0 ? (pressedByKey as SkillSlotIndex) : this.pressedSlot;
    this.pressedSlot = null;
    return slot !== null ? this.useSlot(slot, input.move) : null;
  }

  /** How running skills change the Keeper's movement. */
  movement(): Readonly<SkillController['moveState']> {
    const { dashRemainingSec, dashVx, dashVy, wardRemainingSec } = this.runtime;
    const { moveState } = this;
    moveState.dash.remainingSec = dashRemainingSec;
    moveState.dash.vx = dashVx;
    moveState.dash.vy = dashVy;
    moveState.speedMult = wardRemainingSec > 0 ? WARD_SPEED_MULT : 1;
    return moveState;
  }

  /** Takes a hit on the shield first. Returns the damage left for HP. */
  absorb(damage: number): number {
    const hit = absorbDamage(this.runtime, damage);
    this.runtime = hit.runtime;
    return hit.hpDamage;
  }

  get shieldHp(): number {
    return this.runtime.shieldHp;
  }

  wardStrength(): number {
    const level = this.run.day.skillLevels.sanctuary_ward;
    return level === undefined
      ? 0
      : this.runtime.shieldHp / getSkillStats('sanctuary_ward', level).power;
  }

  hudSlot(slotIndex: SkillSlotIndex): SkillSlotHud {
    const skillId = this.run.day.skillLoadout[slotIndex];
    const skill = skillId ? SKILLS[skillId] : null;
    const level = skillId ? (this.run.day.skillLevels[skillId] ?? 1) : 1;
    return {
      slotIndex,
      skillId,
      name: skill?.name ?? null,
      cooldownRemainingSec: skillId ? getWaitSec(this.runtime, skillId) : 0,
      cooldownTotalSec: skillId ? getSkillStats(skillId, level).cooldownSec : 0,
      manaCost: skill?.manaCost ?? 0,
      isReady: skillId !== null && this.isReady(skillId),
      isTargeting: false,
    };
  }

  reset(): void {
    this.runtime = IDLE_SKILL_RUNTIME;
    this.pressedSlot = null;
  }

  /** Counts down cooldowns and effects, and refreshes the skill bar a few times per second. */
  private countDown(dt: number): void {
    const wasActive = isAnySkillActive(this.runtime);
    this.runtime = stepSkillRuntime(this.runtime, dt);
    if (!wasActive) {
      return;
    }
    this.hudTimerSec -= dt;
    if (this.hudTimerSec <= 0 || !isAnySkillActive(this.runtime)) {
      this.hudTimerSec = SKILL_HUD_INTERVAL_SEC;
      this.syncHud();
    }
    if (this.runtime.dashRemainingSec > 0) {
      this.rollGhostTimerSec -= dt;
      if (this.rollGhostTimerSec <= 0) {
        this.rollGhostTimerSec = ROLL_GHOST_INTERVAL_SEC;
        this.view.spawnRollGhost();
      }
    }
  }

  /**
   * Uses the skill in a slot: instant ones start now, aimed ones begin targeting.
   * Returns it if it attacks zombies right away.
   */
  private useSlot(slot: SkillSlotIndex, move: Vec2): SkillAttack | null {
    const skillId = this.run.day.skillLoadout[slot];
    if (skillId === null) {
      return null;
    }
    const check = checkSkillCast(this.runtime, skillId, this.run.keeper.mana);
    if (check === 'mana') {
      this.bridge.pushToast('Not enough Mana', 'danger');
    }
    if (check !== 'ready') {
      return null;
    }

    const level = this.run.day.skillLevels[skillId] ?? 1;
    if (SKILLS[skillId].targeting !== 'instant') {
      this.beginTargeting(skillId, level);
      return null;
    }
    const isWalking = Math.hypot(move.x, move.y) > 0.1;
    const rollAngleRad = isWalking
      ? Math.atan2(move.y, move.x)
      : FACING_ANGLES[this.run.keeper.facing];
    this.pay(skillId, level, rollAngleRad);
    return skillId === 'shovel_sweep' || skillId === 'fan_volley' ? { skillId, level } : null;
  }
}

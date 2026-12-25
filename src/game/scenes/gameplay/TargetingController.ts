import type Phaser from 'phaser';
import { SKILLS, type GraveyardMapData, type SkillId, type Vec2 } from '../../../data';
import { TAP_MAX_DRAG_PX } from '../../../input';
import {
  clampToRange,
  getAimAngle,
  getLineLength,
  isReachable,
  type SkillCast,
  type WallContext,
} from '../../core/aimedSkills';
import { KEEPER_MUZZLE_HEIGHT_PX } from '../../core/combat';
import { FACING_ANGLES, type RunState } from './runState';

/** Above the night lighting, below the floating numbers. */
const DEPTH_PREVIEW = 26000;
/** Size of one drawn pixel of the preview, in world pixels. */
const PX = 4;
/** Wall check grid of Lead Tempest, in world pixels. */
const WALL_CELL_PX = 16;
/** Drawn past the view, so a small camera step shows no gap. */
const VIEW_MARGIN_PX = 96;
/** How far a touch target stays from the edge of the view. */
const SCREEN_EDGE_PX = 12;
const TOUCH_START_DISTANCE_PX = 240;
const DIM_ALPHA = 0.35;
const BLOCKED_ALPHA = 0.55;
const FILL_ALPHA = 0.16;
const BRANCH_COLORS = { spirit: 0xf3dc9a, martial: 0xc9d6e4 } as const;

type Span = readonly [left: number, right: number] | null;

export type PointerStage = 'down' | 'move' | 'up';

interface Finger {
  id: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  isDragging: boolean;
}

const snap = (value: number) => Math.round(value / PX) * PX;

/** The aimed skill being targeted: its target point, the pointers that move it and the preview. */
export class TargetingController {
  private aim: { skillId: SkillId; level: number; x: number; y: number } | null = null;
  private finger: Finger | null = null;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private drawnKey = '';
  /** Lead Tempest: which wall cells the bullets reach. The Keeper does not move meanwhile. */
  private readonly reachable = new Map<string, boolean>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: GraveyardMapData,
    private readonly run: RunState,
  ) {
    this.graphics = scene.add.graphics().setDepth(DEPTH_PREVIEW);
  }

  get skillId(): SkillId | null {
    return this.aim?.skillId ?? null;
  }

  get active(): boolean {
    return this.aim !== null;
  }

  /** Starts targeting, or switches to another skill and keeps the point. */
  begin(skillId: SkillId, level: number, point: Vec2): void {
    this.aim = { skillId, level, x: point.x, y: point.y };
    this.reachable.clear();
    this.drawnKey = '';
    this.moveTo(point.x, point.y);
  }

  get point(): Vec2 | null {
    return this.aim && { x: this.aim.x, y: this.aim.y };
  }

  /** Where a touch player starts: ahead of the Keeper in the direction aimed. */
  touchStartPoint(skillId: SkillId, direction: Vec2 | null): Vec2 {
    const angle = direction
      ? Math.atan2(direction.y, direction.x)
      : FACING_ANGLES[this.run.keeper.facing];
    const origin = this.clampOrigin(skillId);
    return {
      x: origin.x + Math.cos(angle) * TOUCH_START_DISTANCE_PX,
      y: origin.y + Math.sin(angle) * TOUCH_START_DISTANCE_PX,
    };
  }

  /** Moves the target, kept in range; `view` also keeps it on the screen. */
  moveTo(x: number, y: number, view?: Phaser.Geom.Rectangle): void {
    const { aim } = this;
    if (!aim) {
      return;
    }
    let target = { x, y };
    if (view && view.width > 0) {
      target = {
        x: Math.min(view.right - SCREEN_EDGE_PX, Math.max(view.x + SCREEN_EDGE_PX, x)),
        y: Math.min(view.bottom - SCREEN_EDGE_PX, Math.max(view.y + SCREEN_EDGE_PX, y)),
      };
    }
    const clamped = clampToRange(aim.skillId, this.clampOrigin(aim.skillId), target);
    aim.x = clamped.x;
    aim.y = clamped.y;
  }

  /** A pointer on the canvas. Returns what a mouse press asks for. */
  handlePointer(
    stage: PointerStage,
    pointer: Phaser.Input.Pointer,
    isTouch: boolean,
  ): 'confirm' | 'cancel' | null {
    const camera = this.scene.cameras.main;
    if (!isTouch) {
      if (stage !== 'down') {
        return null;
      }
      if (pointer.button === 2) {
        return 'cancel';
      }
      if (pointer.button !== 0) {
        return null;
      }
      const world = camera.getWorldPoint(pointer.x, pointer.y);
      this.moveTo(world.x, world.y);
      return 'confirm';
    }

    // Touch: a tap puts the target there, a drag moves it like a touchpad.
    const { finger } = this;
    if (stage === 'down') {
      if (!finger) {
        const { id, x, y } = pointer;
        this.finger = { id, startX: x, startY: y, lastX: x, lastY: y, isDragging: false };
      }
      return null;
    }
    if (!finger || finger.id !== pointer.id || !this.aim) {
      return null;
    }
    if (stage === 'up') {
      if (!finger.isDragging) {
        const world = camera.getWorldPoint(pointer.x, pointer.y);
        this.moveTo(world.x, world.y, camera.worldView);
      }
      this.finger = null;
      return null;
    }
    if (finger.isDragging) {
      this.moveTo(
        this.aim.x + (pointer.x - finger.lastX) / camera.zoom,
        this.aim.y + (pointer.y - finger.lastY) / camera.zoom,
        camera.worldView,
      );
    } else {
      // The drag starts where it is recognised, so the target does not jump.
      finger.isDragging =
        Math.hypot(pointer.x - finger.startX, pointer.y - finger.startY) > TAP_MAX_DRAG_PX;
    }
    finger.lastX = pointer.x;
    finger.lastY = pointer.y;
    return null;
  }

  /** Ends targeting with a cast at the target. */
  confirm(): SkillCast | null {
    const { aim } = this;
    if (!aim) {
      return null;
    }
    const origin = this.origin();
    const cast: SkillCast = {
      skillId: aim.skillId,
      level: aim.level,
      originX: origin.x,
      originY: origin.y,
      x: aim.x,
      y: aim.y,
      angleRad: this.angle(aim),
    };
    this.cancel();
    return cast;
  }

  cancel(): void {
    this.aim = null;
    this.finger = null;
    this.reachable.clear();
    this.drawnKey = '';
    this.graphics.clear();
  }

  /** Redraws the preview if the target, the camera or the screen size changed. */
  draw(): void {
    const { aim } = this;
    if (!aim) {
      return;
    }
    const view = this.scene.cameras.main.worldView;
    const key = [aim.skillId, aim.x, aim.y, view.x, view.y, view.width, view.height].join();
    if (key === this.drawnKey) {
      return;
    }
    this.drawnKey = key;

    const skill = SKILLS[aim.skillId];
    const color = BRANCH_COLORS[skill.branch];
    const isLine = skill.targeting === 'pause_line';
    const spanAt = isLine ? this.lineSpans(aim) : circleSpans(aim, skill.radiusPx);
    const walls = aim.skillId === 'lead_tempest' ? this.wallContext() : null;

    const g = this.graphics;
    g.clear();
    const fill = (from: number, to: number, y: number, shade: number, alpha: number) => {
      if (to > from) {
        g.fillStyle(shade, alpha);
        g.fillRect(from, y, to - from, PX);
      }
    };
    const left = snap(view.x - VIEW_MARGIN_PX);
    const right = snap(view.right + VIEW_MARGIN_PX);
    const top = snap(view.y - VIEW_MARGIN_PX);
    const bottom = snap(view.bottom + VIEW_MARGIN_PX);
    let above: Span = spanAt(top - PX / 2);
    let span: Span = spanAt(top + PX / 2);
    for (let y = top; y < bottom; y += PX) {
      const below = spanAt(y + PX * 1.5);
      if (!span) {
        fill(left, right, y, 0x000000, DIM_ALPHA);
      } else {
        const [a, b] = span;
        fill(left, a, y, 0x000000, DIM_ALPHA);
        fill(b, right, y, 0x000000, DIM_ALPHA);
        if (walls) {
          this.fillBehindWalls(walls, a, b, y, color, fill);
        } else {
          fill(a, b, y, color, FILL_ALPHA);
        }
        // Outline: the ends of the row, and whatever has no neighbour above or below.
        const inner = above && below ? Math.max(a + PX, above[0], below[0]) : b;
        const outer = above && below ? Math.min(b - PX, above[1], below[1]) : b;
        if (inner < outer) {
          fill(a, inner, y, color, 0.95);
          fill(outer, b, y, color, 0.95);
        } else {
          fill(a, b, y, color, 0.95);
        }
      }
      above = span;
      span = below;
    }

    if (!isLine) {
      this.drawCentreMark(aim, color);
      this.drawRangeRing(skill.rangePx, color);
    }
  }

  private origin(): Vec2 {
    return { x: this.run.keeper.x, y: this.run.keeper.y };
  }

  /** Lines are aimed from the chest, circles lie around the Keeper's feet. */
  private clampOrigin(skillId: SkillId): Vec2 {
    const { x, y } = this.run.keeper;
    const isLine = SKILLS[skillId].targeting === 'pause_line';
    return { x, y: isLine ? y - KEEPER_MUZZLE_HEIGHT_PX : y };
  }

  private angle(point: Vec2): number {
    return getAimAngle(this.origin(), point, FACING_ANGLES[this.run.keeper.facing]);
  }

  private wallContext(): WallContext {
    return {
      map: this.map,
      unlockedZone: this.run.day.unlockedZone,
      unlockedZones: this.run.unlockedZones,
    };
  }

  /** The beam from the chest: a rectangle of the skill's width. */
  private lineSpans(aim: { skillId: SkillId; x: number; y: number }): (y: number) => Span {
    const angle = this.angle(aim);
    const length = getLineLength(aim.skillId, this.origin(), angle, this.wallContext());
    const half = SKILLS[aim.skillId].radiusPx;
    const chest = this.clampOrigin(aim.skillId);
    const along = { x: Math.cos(angle) * length, y: Math.sin(angle) * length };
    const side = { x: -Math.sin(angle) * half, y: Math.cos(angle) * half };
    const corners = [
      { x: chest.x + side.x, y: chest.y + side.y },
      { x: chest.x + side.x + along.x, y: chest.y + side.y + along.y },
      { x: chest.x - side.x + along.x, y: chest.y - side.y + along.y },
      { x: chest.x - side.x, y: chest.y - side.y },
    ];
    return (y) => {
      let min = Infinity;
      let max = -Infinity;
      corners.forEach((from, i) => {
        const to = corners[(i + 1) % corners.length]!;
        if (from.y === to.y || y < Math.min(from.y, to.y) || y > Math.max(from.y, to.y)) {
          return;
        }
        const x = from.x + ((y - from.y) / (to.y - from.y)) * (to.x - from.x);
        min = Math.min(min, x);
        max = Math.max(max, x);
      });
      return snap(max) > snap(min) ? [snap(min), snap(max)] : null;
    };
  }

  /** One row of the Lead Tempest circle: tinted where the bullets reach, dark behind walls. */
  private fillBehindWalls(
    walls: WallContext,
    from: number,
    to: number,
    y: number,
    color: number,
    fill: (from: number, to: number, y: number, shade: number, alpha: number) => void,
  ): void {
    const row = Math.floor(y / WALL_CELL_PX);
    for (let x = from; x < to; ) {
      const column = Math.floor(x / WALL_CELL_PX);
      const next = Math.min(to, (column + 1) * WALL_CELL_PX);
      const key = `${column},${row}`;
      let reaches = this.reachable.get(key);
      if (reaches === undefined) {
        const centre = { x: (column + 0.5) * WALL_CELL_PX, y: (row + 0.5) * WALL_CELL_PX };
        reaches = isReachable('lead_tempest', this.origin(), centre, walls);
        this.reachable.set(key, reaches);
      }
      fill(x, next, y, reaches ? color : 0x000000, reaches ? FILL_ALPHA : BLOCKED_ALPHA);
      x = next;
    }
  }

  private drawCentreMark(centre: Vec2, color: number): void {
    const x = snap(centre.x) - PX / 2;
    const y = snap(centre.y) - PX / 2;
    this.graphics.fillStyle(color, 0.95);
    this.graphics.fillRect(x, y, PX, PX);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      this.graphics.fillRect(x + dx * PX * 2, y + dy * PX * 2, PX, PX);
    }
  }

  /** Faint dots showing how far the target can go. */
  private drawRangeRing(rangePx: number, color: number): void {
    const { x, y } = this.run.keeper;
    const dots = Math.round((Math.PI * 2 * rangePx) / 24);
    this.graphics.fillStyle(color, 0.3);
    for (let i = 0; i < dots; i++) {
      const angle = (i / dots) * Math.PI * 2;
      this.graphics.fillRect(
        snap(x + Math.cos(angle) * rangePx),
        snap(y + Math.sin(angle) * rangePx),
        PX,
        PX,
      );
    }
  }
}

function circleSpans(centre: Vec2, radius: number): (y: number) => Span {
  return (y) => {
    const dy = y - centre.y;
    if (Math.abs(dy) >= radius) {
      return null;
    }
    const half = Math.sqrt(radius * radius - dy * dy);
    const left = snap(centre.x - half);
    const right = snap(centre.x + half);
    return right > left ? [left, right] : null;
  };
}

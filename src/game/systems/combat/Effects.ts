import type Phaser from 'phaser';
import { FLOATING_DAMAGE_DURATION_SEC } from '../../core/combat';

const DEPTH_VFX = 14002;
const DEPTH_FLOATING_TEXT = 26050;

const FONT_FAMILY = "'Courier New', Courier, monospace";

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  size: number;
  ageSec: number;
  maxAgeSec: number;
}

interface MuzzleFlash {
  x: number;
  y: number;
  angleRad: number;
  ageSec: number;
  maxAgeSec: number;
}

interface FloatingText {
  textObj: Phaser.GameObjects.Text;
  startY: number;
  ageSec: number;
  durationSec: number;
}

/** Short-lived feedback: hit sparks, muzzle flashes and floating numbers. */
export class Effects {
  private readonly scene: Phaser.Scene;
  /** Shared with the spitter glows and the skill visuals; whoever draws first clears it. */
  readonly graphics: Phaser.GameObjects.Graphics;

  private sparks: SparkParticle[] = [];
  private muzzleFlashes: MuzzleFlash[] = [];
  private floatingTexts: FloatingText[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.graphics = scene.add.graphics();
    this.graphics.setDepth(DEPTH_VFX);
  }

  spark(
    x: number,
    y: number,
    color: number,
    count: number,
    speedPx: number,
    maxAgeSec: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = speedPx * (0.45 + Math.random() * 0.75);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        color,
        size: 2 + Math.random() * 2,
        ageSec: 0,
        maxAgeSec: maxAgeSec * (0.7 + Math.random() * 0.5),
      });
    }
  }

  flash(x: number, y: number, angleRad: number): void {
    this.muzzleFlashes.push({ x, y, angleRad, ageSec: 0, maxAgeSec: 0.075 });
  }

  text(
    x: number,
    y: number,
    label: string,
    color: string,
    fontSize: number,
  ): void {
    const textObj = this.scene.add.text(x, y, label, {
      fontFamily: FONT_FAMILY,
      fontSize: `${fontSize}px`,
      fontStyle: 'bold',
      color,
      stroke: '#0d0e12',
      strokeThickness: 3,
    });
    textObj.setOrigin(0.5, 0.5);
    textObj.setDepth(DEPTH_FLOATING_TEXT);

    this.floatingTexts.push({
      textObj,
      startY: y,
      ageSec: 0,
      durationSec: FLOATING_DAMAGE_DURATION_SEC,
    });
  }

  /** Draws flashes and sparks on top of whatever is already on the layer. */
  render(dt: number): void {
    const g = this.graphics;

    // Muzzle flashes.
    for (let i = this.muzzleFlashes.length - 1; i >= 0; i--) {
      const f = this.muzzleFlashes[i]!;
      f.ageSec += dt;
      if (f.ageSec >= f.maxAgeSec) {
        this.muzzleFlashes.splice(i, 1);
        continue;
      }
      const alpha = 1 - f.ageSec / f.maxAgeSec;
      const r = 10 + (1 - alpha) * 8;
      g.fillStyle(0xffc94d, alpha * 0.75);
      g.fillCircle(f.x, f.y, r);
      g.fillStyle(0xfffbe0, alpha);
      g.fillCircle(f.x, f.y, r * 0.52);

      g.lineStyle(3, 0xffe699, alpha * 0.9);
      g.beginPath();
      g.moveTo(f.x, f.y);
      g.lineTo(f.x + Math.cos(f.angleRad) * (r + 12), f.y + Math.sin(f.angleRad) * (r + 12));
      g.strokePath();
    }

    // Hit / wall / death sparks.
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i]!;
      sp.ageSec += dt;
      if (sp.ageSec >= sp.maxAgeSec) {
        this.sparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.88;
      sp.vy *= 0.88;
      const alpha = 1 - sp.ageSec / sp.maxAgeSec;
      g.fillStyle(sp.color, alpha);
      g.fillRect(sp.x - sp.size * 0.5, sp.y - sp.size * 0.5, sp.size, sp.size);
    }
  }

  renderTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i]!;
      ft.ageSec += dt;
      if (ft.ageSec >= ft.durationSec) {
        ft.textObj.destroy();
        this.floatingTexts.splice(i, 1);
        continue;
      }
      const progress = ft.ageSec / ft.durationSec;
      ft.textObj.setY(ft.startY - progress * 34);
      ft.textObj.setAlpha(1 - progress * progress);
    }
  }

  clear(): void {
    for (const ft of this.floatingTexts) {
      ft.textObj.destroy();
    }
    this.floatingTexts = [];
    this.sparks = [];
    this.muzzleFlashes = [];
  }
}

/**
 * All looks of the six aimed skills: falling objects, impacts, ground marks and lights. The rules
 * stay in `areaSkills` and `lineSkills` and only say what happens; nothing here changes the game.
 * Time comes from the simulation step, so a frozen field stands still.
 */
import Phaser from 'phaser';
import { SKILLS, type SkillId } from '../../../../data';
import type { SkillCast } from '../../../core/aimedSkills';
import { getFallPattern } from '../../../core/fallPattern';
import type { WorldLightSource } from '../../../core/lighting';
import { MARK_CENTER, MARK_RADIUS, TEMPEST_HOLES } from '../../../core/skillMarks';
import type { Effects } from '../Effects';
import type { ActiveZombie } from '../types';
import * as shape from './fxShapes';
import { hash } from './fxShapes';

/** Above floor and spikes, below every character. */
const DEPTH_MARKS = 12;
const DEPTH_GROUND = 13;
/** Above the characters and the mist of locked zones (20025), below the night darkness. */
const DEPTH_SKY = 20030;
/** Above the night darkness: hot cores only. */
const DEPTH_GLOW = 25002;

const HIT_SEC = 0.32;
/** Sideways drift of a falling object per pixel of height. */
const SLANT = 0.2;
const SLANT_X = -SLANT / Math.hypot(1, SLANT);
const SLANT_Y = -1 / Math.hypot(1, SLANT);
const FADE_SEC = 0.5;
const PILLAR_FADE_SEC = 0.6;
const BOLT_SEC = 0.35;
const SHOT_FLIGHT_SEC = 0.08;
const SHOT_SEC = 0.9;
const SMOKE_STEP_PX = 30;
const FLAMES = 56;
const BULLETS = 210;
const HOLE_SCALE = 0.75;
/** Keeps the pale rays gold: their thin edges are a little pink in the picture. */
const GOLD_TINT = 0xffe39a;
const CRATER_SCALE = 0.8;

type Rgb = readonly [number, number, number];
type Light = { -readonly [K in keyof WorldLightSource]: WorldLightSource[K] };

const LIGHT_COLORS = {
  chains: [140, 180, 255],
  flare: [255, 150, 62],
  cold: [186, 204, 236],
  gold: [255, 226, 150],
  muzzle: [255, 176, 92],
} as const satisfies Record<string, Rgb>;

interface Drop {
  readonly x: number;
  readonly y: number;
  readonly landSec: number;
  readonly fallSec: number;
  readonly height: number;
  readonly seed: number;
  /** The lighter spears after the pillar. */
  readonly scale: number;
  landed: boolean;
}

interface Flame {
  readonly x: number;
  readonly y: number;
  readonly height: number;
  readonly igniteSec: number;
}

/** The looks of one circle skill. */
export interface AreaFx {
  readonly skillId: SkillId;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** When the circle starts to work, and when it is over; both from the cast. */
  readonly landSec: number;
  readonly endSec: number;
  ageSec: number;
  drops: Drop[];
  flames: Flame[];
  /** Hallowed Chains: the zombies held, as the rules have them. */
  held: readonly ActiveZombie[];
  readonly marks: Phaser.GameObjects.Container;
  groundDrawn: boolean;
  readonly lights: Light[];
}

interface LineFx {
  readonly isBeam: boolean;
  readonly x: number;
  readonly y: number;
  readonly angleRad: number;
  readonly lengthPx: number;
  readonly widthPx: number;
  readonly hitsWall: boolean;
  ageSec: number;
  readonly lights: Light[];
}

function light(color: Rgb, x: number, y: number): Light {
  return {
    id: 'skill',
    kind: 'skill',
    worldX: x,
    worldY: y,
    radiusWorld: 0,
    warmColor: color,
    intensity: 0,
    flickerAmp: 0,
    flickerSpeed: 0,
    phaseOffset: 0,
  };
}

function shine(source: Light, radius: number, intensity: number): void {
  source.radiusWorld = radius;
  source.intensity = Math.max(0, intensity);
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export class SkillFx {
  /** Lights of the running skills; the same array for the whole run. */
  readonly lights: WorldLightSource[] = [];

  private readonly scene: Phaser.Scene;
  private readonly effects: Effects;
  private readonly ground: Phaser.GameObjects.Graphics;
  private readonly sky: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;

  private areas: AreaFx[] = [];
  private lines: LineFx[] = [];
  private drawn = false;

  constructor(scene: Phaser.Scene, effects: Effects) {
    this.scene = scene;
    this.effects = effects;
    this.ground = scene.add.graphics().setDepth(DEPTH_GROUND);
    this.sky = scene.add.graphics().setDepth(DEPTH_SKY);
    // The long pattern takes a while to compute: now, not in the middle of a fight.
    getFallPattern(BULLETS, 1);
    this.glow = scene.add.graphics().setDepth(DEPTH_GLOW).setBlendMode(Phaser.BlendModes.ADD);
    const holes = scene.textures.get('fx_mark_tempest');
    TEMPEST_HOLES.forEach(([x, y, width, height], i) => holes.add(i, 0, x, y, width, height));
  }

  /**
   * A circle skill was cast: it works from `landSec` for `durationSec`. `canLand` keeps objects off
   * places the skill cannot reach.
   */
  area(
    cast: SkillCast,
    landSec: number,
    durationSec: number,
    canLand: (x: number, y: number) => boolean,
  ): AreaFx {
    const { skillId, x, y } = cast;
    const radius = SKILLS[skillId].radiusPx;
    const fx: AreaFx = {
      skillId,
      x,
      y,
      radius,
      landSec,
      endSec: landSec + durationSec,
      ageSec: 0,
      drops: [],
      flames: [],
      held: [],
      marks: this.scene.add.container(x, y).setDepth(DEPTH_MARKS),
      groundDrawn: false,
      lights: [],
    };
    const rain = (
      count: number,
      from: number,
      to: number,
      spread: number,
      fallSec: number,
      scale = 1,
    ) => {
      getFallPattern(count, to - from).forEach((landing, i) => {
        const seed = fx.drops.length + 1;
        const dropX = x + landing.x * radius * spread;
        const dropY = y + landing.y * radius * spread;
        if (canLand(dropX, dropY)) {
          fx.drops.push({
            x: dropX,
            y: dropY,
            landSec: from + landing.timeSec,
            fallSec: fallSec * (0.9 + 0.3 * hash(i, 51)),
            // Bullets are small: a lower start keeps more of the rain on the screen.
            height: skillId === 'lead_tempest' ? 220 + 120 * hash(i, 52) : 260 + 160 * hash(i, 52),
            seed,
            scale,
            landed: false,
          });
        }
      });
    };

    if (skillId === 'hallowed_chains') {
      // All within the short fall; the last lands exactly when the chains take hold.
      const span = 0.09;
      const last = getFallPattern(8, span).at(-1)!.timeSec;
      rain(8, landSec - last, landSec - last + span, 0.78, 0.22);
      fx.lights.push(light(LIGHT_COLORS.chains, x, y));
    } else if (skillId === 'lantern_flare') {
      rain(7, landSec - 0.1, landSec, 0.72, 0.24);
      for (const spot of getFallPattern(FLAMES, 1)) {
        const out = Math.hypot(spot.x, spot.y);
        // Dense in the middle, thin at the rim.
        const pull = Math.sqrt(out) * 0.96;
        const fx0 = x + spot.x * radius * pull;
        const fy = y + spot.y * radius * pull;
        const n = fx.flames.length;
        fx.flames.push({
          x: fx0,
          y: fy,
          height: (10 + 18 * hash(n, 53) * hash(n, 54) + 8 * hash(n, 55)) * (1.15 - 0.55 * pull),
          igniteSec: landSec - 0.05 + 0.3 * out * hash(n, 56),
        });
      }
      // A blaze of taller flames where the lanterns broke, in the middle.
      for (let n = 0; n < 16; n++) {
        const angle = hash(n, 57) * Math.PI * 2;
        const out = radius * 0.34 * Math.sqrt(hash(n, 58));
        fx.flames.push({
          x: x + Math.cos(angle) * out,
          y: y + Math.sin(angle) * out * 0.8,
          height: 14 + 20 * hash(n, 59),
          igniteSec: landSec - 0.05 + 0.2 * hash(n, 60),
        });
      }
      // Far flames first, so the near ones stand in front.
      fx.flames.sort((a, b) => a.y - b.y);
      fx.lights.push(light(LIGHT_COLORS.flare, x, y));
    } else if (skillId === 'lead_tempest') {
      rain(BULLETS, 0.05, fx.endSec, 0.96, 0.29);
      fx.lights.push(light(LIGHT_COLORS.cold, x, y));
    } else {
      rain(14, 0.07, landSec, 0.85, 0.26);
      rain(20, landSec + 0.15, fx.endSec - 0.05, 0.9, 0.28, 0.75);
      fx.lights.push(light(LIGHT_COLORS.gold, x, y), light(LIGHT_COLORS.gold, x, y));
    }
    this.areas.push(fx);
    return fx;
  }

  /** A zombie took a hit of the tempest. */
  struck(x: number, y: number, color: number): void {
    this.effects.spark(x, y - 24, color, 3, 110, 0.18);
  }

  bolt(x: number, y: number, angleRad: number, lengthPx: number, widthPx: number): void {
    const lights = [0.18, 0.5, 0.82].map((t) =>
      light(
        LIGHT_COLORS.gold,
        x + Math.cos(angleRad) * lengthPx * t,
        y + Math.sin(angleRad) * lengthPx * t,
      ),
    );
    this.lines.push({ isBeam: true, x, y, angleRad, lengthPx, widthPx, hitsWall: false, ageSec: 0, lights });
  }

  shot(x: number, y: number, angleRad: number, lengthPx: number, hitsWall: boolean): void {
    this.effects.flash(x + Math.cos(angleRad) * 26, y + Math.sin(angleRad) * 26, angleRad);
    const lights = [light(LIGHT_COLORS.muzzle, x + Math.cos(angleRad) * 30, y + Math.sin(angleRad) * 30)];
    this.lines.push({ isBeam: false, x, y, angleRad, lengthPx, widthPx: 0, hitsWall, ageSec: 0, lights });
  }

  render(dt: number): void {
    if (this.areas.length === 0 && this.lines.length === 0 && !this.drawn) {
      return;
    }
    this.ground.clear();
    this.sky.clear();
    this.glow.clear();
    this.lights.length = 0;

    for (let i = this.areas.length - 1; i >= 0; i--) {
      const fx = this.areas[i]!;
      fx.ageSec += dt;
      // The last impacts and the pillar may outlast the rule.
      if (fx.ageSec >= fx.endSec - 1e-6) {
        fx.marks.destroy();
        this.areas.splice(i, 1);
      }
    }
    for (const fx of this.areas) {
      this.drawArea(fx);
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const line = this.lines[i]!;
      line.ageSec += dt;
      if (line.ageSec >= (line.isBeam ? BOLT_SEC : SHOT_SEC)) {
        this.lines.splice(i, 1);
      } else if (line.isBeam) {
        this.drawBolt(line);
      } else {
        this.drawShot(line);
      }
    }
    this.drawn = this.areas.length > 0 || this.lines.length > 0;
  }

  private addLight(source: Light): void {
    if (source.intensity > 0.02 && source.radiusWorld > 1) {
      this.lights.push(source);
    }
  }

  /** Lays a ground mark over the middle of the circle. */
  private mark(fx: AreaFx, key: string, scale: number): Phaser.GameObjects.Image {
    const image = this.scene.make
      .image({ key }, false)
      .setDisplayOrigin(MARK_CENTER, MARK_CENTER)
      .setScale(scale);
    fx.marks.add(image);
    return image;
  }

  private drawArea(fx: AreaFx): void {
    const { skillId, ageSec, radius } = fx;
    const fade = clamp01((fx.endSec - ageSec) / FADE_SEC);
    const rise = clamp01(ageSec / Math.max(fx.landSec, 0.15));
    const isLanded = ageSec >= fx.landSec - 1e-6;
    fx.marks.setAlpha(fade);

    if (isLanded && !fx.groundDrawn) {
      fx.groundDrawn = true;
      if (skillId === 'hallowed_chains') {
        this.mark(fx, 'fx_mark_chains', radius / MARK_RADIUS.mark_chains);
      } else if (skillId === 'lantern_flare') {
        const scale = radius / MARK_RADIUS.mark_flare;
        this.mark(fx, 'fx_mark_flare', scale);
        // The picture is empty in the middle, where the lanterns broke.
        this.mark(fx, 'fx_mark_flare', scale * 0.5).setAngle(130);
      } else if (skillId === 'divine_judgment') {
        this.mark(fx, 'fx_crater', CRATER_SCALE);
        this.mark(fx, 'fx_mark_judgment', radius / MARK_RADIUS.mark_judgment).setTint(GOLD_TINT);
      }
    }

    if (skillId === 'hallowed_chains') {
      this.drawHeld(fx, fade);
      shine(fx.lights[0]!, radius * 1.25 * (0.5 + 0.5 * rise), (isLanded ? 0.8 : 0.45 * rise) * fade);
    } else if (skillId === 'lantern_flare') {
      this.drawFire(fx);
      const flicker = 0.92 + 0.05 * Math.sin(ageSec * 13) + 0.03 * Math.sin(ageSec * 29);
      shine(fx.lights[0]!, radius * 1.35 * flicker * (0.5 + 0.5 * rise), (isLanded ? 1 : 0.5 * rise) * fade);
    } else if (skillId === 'lead_tempest') {
      shine(fx.lights[0]!, radius * 1.15, (0.35 + 0.35 * hash(Math.floor(ageSec * 14), 61)) * rise * fade);
    } else {
      shine(fx.lights[0]!, radius * 1.25 * (0.5 + 0.5 * rise), (isLanded ? 0.75 : 0.4 * rise) * fade);
      this.drawPillar(fx);
    }
    for (const source of fx.lights) {
      this.addLight(source);
    }
    this.drawDrops(fx, fade);
  }

  /** Objects on their way down, the impacts, and what they leave behind. */
  private drawDrops(fx: AreaFx, fade: number): void {
    const { ageSec, skillId } = fx;
    const g = this.sky;
    for (const drop of fx.drops) {
      const since = ageSec - drop.landSec;
      if (since < -drop.fallSec) {
        continue;
      }
      if (since < -1e-6) {
        const p = 1 + since / drop.fallSec;
        const up = drop.height * (1 - p * p);
        const x = drop.x - up * SLANT;
        const y = drop.y - up;
        shape.ground_shadow(this.ground, drop.x, drop.y, (4 + 9 * p) * drop.scale, 0.2 + 0.3 * p);
        if (skillId === 'hallowed_chains') {
          shape.chain_fall(g, x, y, 8, -up * 0.05, false, 1);
          shape.chain_fall(this.glow, x, y, 3, -up * 0.02, false, 0.25);
        } else if (skillId === 'lantern_flare') {
          shape.lantern_fall(g, x, y, ageSec + drop.seed);
          shape.flame(this.glow, x, y - 8, 14, ageSec, drop.seed, 0.6);
          shape.spear_hit(this.glow, x, y - 14, 0.55, drop.seed);
        } else if (skillId === 'lead_tempest') {
          shape.bullet_fall(g, x, y, SLANT_X, SLANT_Y, 36 + 30 * hash(drop.seed, 62));
          shape.bullet_fall(this.glow, x, y, SLANT_X, SLANT_Y, 16);
        } else {
          shape.spear_fall(g, x, y, SLANT_X, SLANT_Y, drop.scale);
          shape.spear_fall(this.glow, x, y, SLANT_X, SLANT_Y, drop.scale * 0.6);
        }
        continue;
      }
      if (!drop.landed) {
        drop.landed = true;
        if (skillId === 'lead_tempest') {
          const hole = Math.floor(hash(drop.seed, 84) * TEMPEST_HOLES.length);
          fx.marks.add(
            this.scene.make
              .image({ key: 'fx_mark_tempest', frame: hole, x: drop.x - fx.x, y: drop.y - fx.y }, false)
              .setScale(HOLE_SCALE),
          );
        }
      }
      if (skillId === 'hallowed_chains') {
        // Stays stuck, its loose end swaying, until the hold ends.
        const sway = Math.sin(ageSec * 3.4 + drop.seed * 2) * 4 + 5 * Math.sin(since * 30) * Math.exp(-since * 9);
        shape.chain_fall(this.ground, drop.x, drop.y, 4 + (drop.seed % 3), sway, true, fade);
      }
      if (since < HIT_SEC) {
        const k = since / HIT_SEC;
        if (skillId === 'hallowed_chains') {
          shape.chain_hit(g, drop.x, drop.y, k, drop.seed);
          shape.spear_hit(this.glow, drop.x, drop.y, k, drop.seed);
        } else if (skillId === 'lantern_flare') {
          shape.lantern_hit(g, drop.x, drop.y, k, drop.seed);
          shape.lantern_hit(this.glow, drop.x, drop.y, k, drop.seed);
        } else if (skillId === 'lead_tempest') {
          shape.bullet_hit(g, drop.x, drop.y, k, drop.seed);
        } else {
          shape.spear_hit(g, drop.x, drop.y, k, drop.seed);
          shape.spear_hit(this.glow, drop.x, drop.y, k, drop.seed + 3);
        }
      }
    }
  }

  private drawHeld(fx: AreaFx, fade: number): void {
    for (const z of fx.held) {
      if (z.hp > 0 && z.holdSec > 0) {
        shape.chain_loop(this.ground, this.sky, z.x, z.y, fade, fx.ageSec + z.id);
      }
    }
  }

  private drawFire(fx: AreaFx): void {
    const { ageSec, endSec, radius, x, y } = fx;
    for (let i = 0; i < fx.flames.length; i++) {
      const f = fx.flames[i]!;
      // Each flame grows from its ignition and dies at its own moment before the end.
      const life = Math.min(clamp01((ageSec - f.igniteSec) / 0.25), clamp01((endSec - ageSec - 0.5 * hash(i, 63)) / 0.6));
      if (life > 0) {
        shape.flame(this.ground, f.x, f.y, f.height * life, ageSec, i, Math.min(1, life * 2));
        if (i % 3 === 0) {
          shape.flame(this.glow, f.x, f.y, f.height * life * 0.55, ageSec, i, 0.5 * life);
        }
      }
    }
    if (ageSec < fx.landSec) {
      return;
    }
    const fade = clamp01((endSec - ageSec) / FADE_SEC);
    for (let i = 0; i < 36; i++) {
      const phase = (ageSec * (0.7 + 0.5 * hash(i, 64)) + hash(i, 65)) % 1;
      const angle = hash(i, 66) * Math.PI * 2;
      const distance = radius * 0.9 * hash(i, 67);
      this.glow.fillStyle(phase < 0.4 ? 0xffd873 : 0xff7a22, (1 - phase) * fade);
      this.glow.fillRect(
        x + Math.cos(angle) * distance + Math.sin(phase * 7 + i) * 5,
        y + Math.sin(angle) * distance - phase * 60,
        2,
        phase < 0.5 ? 4 : 2,
      );
    }
  }

  private drawPillar(fx: AreaFx): void {
    const { x, y, radius, ageSec } = fx;
    const since = ageSec - fx.landSec;
    if (since < -1e-6) {
      return;
    }
    if (since < PILLAR_FADE_SEC) {
      const left = 1 - since / PILLAR_FADE_SEC;
      const width = 0.25 + 0.75 * left * left;
      const top = y - 720;
      shape.beam(this.sky, x, y + 6, x, top, [[150 * width, 0xd9a84e, 0.4 * left], [96 * width, 0xf3cf6a, 0.65 * left]], ageSec, 0.4);
      shape.beam(this.glow, x, y + 4, x, top, [[64 * width, 0xffd873, 0.55 * left], [26 * width, 0xfffbe8, left]], ageSec, 0.4);
      // A round foot, so that the light stands on the ground instead of ending in a straight cut.
      shape.pillar_foot(this.sky, this.glow, x, y, width, left);
      // Ground shock wave: splinters of light racing outwards, each at its own speed.
      const k = clamp01(since / 0.4);
      for (let i = 0; i < 34; i++) {
        const angle = (i / 34) * Math.PI * 2 + (hash(i, 68) - 0.5) * 0.4;
        const r = radius * (0.12 + (0.55 + 0.5 * hash(i, 69)) * Math.sqrt(k));
        const tail = r - (16 + 34 * hash(i, 81)) * (1 - k) - 4;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const half = 2 + 3 * hash(i, 82);
        for (const layer of [this.sky, this.glow]) {
          layer.fillStyle(i % 4 === 0 ? 0xfffbe8 : 0xf3cf6a, 1 - k);
          layer.fillTriangle(
            x + cos * tail,
            y + sin * tail,
            x + cos * r - sin * half,
            y + sin * r + cos * half,
            x + cos * r + sin * half,
            y + sin * r - cos * half,
          );
        }
      }
      // Gold shards thrown from the strike.
      for (let i = 0; i < 26; i++) {
        const angle = hash(i, 70) * Math.PI * 2;
        const d = radius * (0.2 + 0.6 * hash(i, 71)) * Math.sqrt(since / PILLAR_FADE_SEC);
        const lift = Math.sin((since / PILLAR_FADE_SEC) * Math.PI) * (30 + 60 * hash(i, 72));
        this.glow.fillStyle(0xffe29a, left);
        this.glow.fillRect(x + Math.cos(angle) * d, y + Math.sin(angle) * d * 0.7 - lift, 4, i % 2 ? 6 : 4);
      }
      shine(fx.lights[1]!, radius * 1.7, left);
    } else {
      shine(fx.lights[1]!, 0, 0);
    }
    // Light rising from the consecrated ground.
    const fade = clamp01((fx.endSec - ageSec) / FADE_SEC);
    for (let i = 0; i < 32; i++) {
      const phase = (ageSec * (0.5 + 0.4 * hash(i, 73)) + hash(i, 74)) % 1;
      const angle = hash(i, 75) * Math.PI * 2;
      const distance = radius * 0.92 * Math.sqrt(hash(i, 76));
      this.glow.fillStyle(0xffe29a, (1 - phase) * 0.9 * fade);
      this.glow.fillRect(
        x + Math.cos(angle) * distance,
        y + Math.sin(angle) * distance - phase * 44,
        2,
        4 + (1 - phase) * 6,
      );
    }
  }

  private drawBolt(line: LineFx): void {
    const { x, y, angleRad, lengthPx, widthPx, ageSec } = line;
    const left = 1 - ageSec / BOLT_SEC;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const width = widthPx * (0.55 + 0.45 * left);
    const endX = x + cos * lengthPx;
    const endY = y + sin * lengthPx;
    shape.beam(this.sky, x, y, endX, endY, [[width, 0xd9a84e, 0.35 * left], [width * 0.6, 0xf3cf6a, 0.6 * left]], ageSec);
    shape.beam(this.glow, x, y, endX, endY, [[width * 0.38, 0xffd873, 0.7 * left], [width * 0.14, 0xfffbe8, left]], ageSec);
    for (let i = 0; i < 54; i++) {
      const d = hash(i, 77) * lengthPx;
      const side = (hash(i, 78) - 0.5) * (widthPx * 0.8 + 90 * ageSec);
      const sx = x + cos * (d + 40 * ageSec) - sin * side;
      const sy = y + sin * (d + 40 * ageSec) + cos * side - 30 * ageSec;
      this.glow.fillStyle(0xffe9a8, left);
      this.glow.fillRect(sx, sy, i % 4 === 0 ? 4 : 2, i % 4 === 0 ? 4 : 2);
    }
    for (const source of line.lights) {
      shine(source, 170, 0.85 * left);
      this.addLight(source);
    }
  }

  private drawShot(line: LineFx): void {
    const { x, y, angleRad, lengthPx, ageSec } = line;
    const cos = Math.cos(angleRad);
    const sin = Math.sin(angleRad);
    const flown = lengthPx * clamp01(ageSec / SHOT_FLIGHT_SEC);
    // The smoke lingers, drifts and thins out.
    for (let d = 20, i = 0; d < flown; d += SMOKE_STEP_PX, i++) {
      const since = ageSec - (d / lengthPx) * SHOT_FLIGHT_SEC;
      const left = 1 - since / (SHOT_SEC - SHOT_FLIGHT_SEC);
      if (left > 0) {
        const drift = (hash(i, 79) - 0.5) * (8 + 34 * since);
        shape.smoke_puff(this.sky, x + cos * d - sin * drift, y + sin * d + cos * drift - since * 16, 7 + 16 * since, 0.7 * left, i + 80);
      }
    }
    // The air still glows along the path for a moment.
    const hot = 1 - ageSec / 0.3;
    if (hot > 0) {
      shape.beam(this.glow, x, y, x + cos * flown, y + sin * flown, [[10, 0xc4521a, 0.45 * hot], [3, 0xffd8a0, 0.8 * hot]], 0, 0);
    }
    if (ageSec < SHOT_FLIGHT_SEC + 0.03) {
      shape.gravebreaker_bullet(this.sky, x + cos * flown, y + sin * flown, angleRad);
      shape.gravebreaker_bullet(this.glow, x + cos * flown, y + sin * flown, angleRad);
    }
    const since = ageSec - SHOT_FLIGHT_SEC;
    if (line.hitsWall && since >= 0 && since < 0.45) {
      const endX = x + cos * lengthPx;
      const endY = y + sin * lengthPx;
      shape.stone_burst(this.sky, endX, endY, angleRad + Math.PI, since / 0.45);
    }
    const flash = 1 - ageSec / 0.16;
    shine(line.lights[0]!, 190, flash);
    this.addLight(line.lights[0]!);
  }

  clear(): void {
    for (const fx of this.areas) {
      fx.marks.destroy();
    }
    this.areas = [];
    this.lines = [];
    this.lights.length = 0;
    this.drawn = false;
    this.ground.clear();
    this.sky.clear();
    this.glow.clear();
  }

  destroy(): void {
    this.clear();
    this.ground.destroy();
    this.sky.destroy();
    this.glow.destroy();
  }
}

import type Phaser from 'phaser';
import type { FacingDirection, Vec2, ZombieArchetypeId } from '../../../data';
import type { ActiveZombie, ArchetypeVisualSpec } from './types';

const ZOMBIE_ORIGIN_Y = 152 / 160;
const ZOMBIE_FOOT_OFFSET_Y = 6;

const ARCHETYPE_VISUALS: Record<ZombieArchetypeId, ArchetypeVisualSpec> = {
  shambler: {
    sheet: 'zombie_shambler',
    scale: 0.48,
    timeScale: 1.0,
    barWidth: 30,
    headOffsetY: 70,
    shadowWidth: 28,
    shadowHeight: 11,
  },
  ghoul: {
    sheet: 'zombie_ghoul',
    scale: 0.48,
    timeScale: 1.45,
    barWidth: 28,
    headOffsetY: 58,
    shadowWidth: 30,
    shadowHeight: 10,
  },
  blight_spitter: {
    sheet: 'zombie_blight_spitter',
    scale: 0.6,
    timeScale: 0.95,
    barWidth: 44,
    headOffsetY: 88,
    shadowWidth: 44,
    shadowHeight: 15,
  },
  dread_brute: {
    sheet: 'zombie_dread_brute',
    scale: 0.8,
    timeScale: 0.78,
    barWidth: 56,
    headOffsetY: 120,
    shadowWidth: 60,
    shadowHeight: 20,
  },
};

/** Where the Blight Spitter's mouth is drawn, seen from its position. */
const SPITTER_MOUTH: Record<FacingDirection, Vec2> = {
  down: { x: 0, y: -56 },
  left: { x: -16, y: -59 },
  right: { x: 16, y: -59 },
  up: { x: 0, y: -62 },
};

export function getSpitterMouth({ x, y, facing }: Pick<ActiveZombie, 'x' | 'y' | 'facing'>): Vec2 {
  const offset = SPITTER_MOUTH[facing];
  return { x: x + offset.x, y: y + offset.y };
}

export type ZombieView = Pick<
  ActiveZombie,
  'sprite' | 'shadow' | 'hpBarBg' | 'hpBarFill' | 'visual'
>;

export function createZombieView(
  scene: Phaser.Scene,
  archetypeId: ZombieArchetypeId,
  x: number,
  y: number,
): ZombieView {
  const visual = ARCHETYPE_VISUALS[archetypeId];

  const shadow = scene.add.ellipse(
    x,
    y + ZOMBIE_FOOT_OFFSET_Y,
    visual.shadowWidth,
    visual.shadowHeight,
    0x000000,
    0.42,
  );
  shadow.setDepth(Math.round(y) - 1);

  const sprite = scene.add.sprite(
    x,
    y + ZOMBIE_FOOT_OFFSET_Y,
    `${visual.sheet}_sheet`,
    0,
  );
  sprite.setOrigin(0.5, ZOMBIE_ORIGIN_Y);
  sprite.setScale(visual.scale);
  sprite.anims.timeScale = visual.timeScale;
  sprite.setDepth(Math.round(y));
  sprite.play(`${visual.sheet}_walk_down`);

  const barY = y - visual.headOffsetY;
  const hpBarBg = scene.add.rectangle(x, barY, visual.barWidth + 2, 5, 0x0b0c10, 0.92);
  hpBarBg.setDepth(Math.round(y) + 2);
  hpBarBg.setStrokeStyle(1, 0x262933, 0.9);

  const hpBarFill = scene.add.rectangle(
    x - visual.barWidth * 0.5,
    barY,
    visual.barWidth,
    3,
    0xd9434b,
    1,
  );
  hpBarFill.setOrigin(0, 0.5);
  hpBarFill.setDepth(Math.round(y) + 3);

  return { sprite, shadow, hpBarBg, hpBarFill, visual };
}

/** Moves sprite, shadow and HP bar to where the zombie now is. */
export function syncZombieView(z: ActiveZombie): void {
  const depth = Math.round(z.y);
  z.shadow.setPosition(z.x, z.y + ZOMBIE_FOOT_OFFSET_Y);
  z.shadow.setDepth(depth - 1);

  z.sprite.setPosition(z.x, z.y + ZOMBIE_FOOT_OFFSET_Y);
  z.sprite.setDepth(depth);

  const animKey = `${z.visual.sheet}_walk_${z.facing}`;
  if (z.sprite.anims.currentAnim?.key !== animKey) {
    z.sprite.play(animKey, true);
  }
  // Held and stunned zombies stand frozen mid-step.
  const isFrozen = z.holdSec > 0 || z.stunSec > 0;
  if (isFrozen && !z.sprite.anims.isPaused) {
    z.sprite.anims.pause();
  } else if (!isFrozen && z.sprite.anims.isPaused) {
    z.sprite.anims.resume();
  }

  const barY = z.y - z.visual.headOffsetY;
  const hpRatio = Math.max(0, Math.min(1, z.hp / z.stats.maxHp));
  z.hpBarBg.setPosition(z.x, barY);
  z.hpBarBg.setDepth(depth + 2);
  z.hpBarFill.setPosition(z.x - z.visual.barWidth * 0.5, barY);
  z.hpBarFill.setDisplaySize(Math.max(1, z.visual.barWidth * hpRatio), 3);
  z.hpBarFill.setVisible(hpRatio > 0);
  z.hpBarFill.setDepth(depth + 3);
}

export function destroyZombieView(z: ActiveZombie): void {
  z.sprite.destroy();
  z.shadow.destroy();
  z.hpBarBg.destroy();
  z.hpBarFill.destroy();
}

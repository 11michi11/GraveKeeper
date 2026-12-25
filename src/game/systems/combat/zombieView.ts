import type Phaser from 'phaser';
import type { ZombieArchetypeId } from '../../../data';
import type { ActiveZombie, ArchetypeVisualSpec } from './types';

const ZOMBIE_ORIGIN_Y = 152 / 160;
const ZOMBIE_FOOT_OFFSET_Y = 6;

/**
 * TEMPORARY PLACEHOLDER (Option A): All 4 archetypes reuse `zombie_shambler_sheet`
 * with distinct scale, tint, and animation cadence until dedicated Nano Banana sheets
 * are delivered on Dec 25.
 */
/**
 * TEMPORARY PLACEHOLDER (Option A): All 4 archetypes reuse `zombie_shambler_sheet`
 * with distinct scale, tint, and animation cadence until dedicated Nano Banana sheets
 * are delivered on Dec 25.
 */
const ARCHETYPE_VISUALS: Record<ZombieArchetypeId, ArchetypeVisualSpec> = {
  shambler: {
    scale: 0.48,
    tint: 0xffffff,
    timeScale: 1.0,
    barWidth: 30,
    headOffsetY: 70,
    shadowWidth: 28,
    shadowHeight: 11,
  },
  ghoul: {
    scale: 0.41,
    tint: 0x9fe6b8,
    timeScale: 1.45,
    barWidth: 28,
    headOffsetY: 60,
    shadowWidth: 24,
    shadowHeight: 10,
  },
  blight_spitter: {
    scale: 0.46,
    tint: 0xb8f26b,
    timeScale: 0.95,
    barWidth: 30,
    headOffsetY: 68,
    shadowWidth: 28,
    shadowHeight: 11,
  },
  dread_brute: {
    scale: 0.62,
    tint: 0xd98a8a,
    timeScale: 0.78,
    barWidth: 38,
    headOffsetY: 88,
    shadowWidth: 38,
    shadowHeight: 15,
  },
};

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
    'zombie_shambler_sheet',
    0,
  );
  sprite.setOrigin(0.5, ZOMBIE_ORIGIN_Y);
  sprite.setScale(visual.scale);
  sprite.setTint(visual.tint);
  sprite.anims.timeScale = visual.timeScale;
  sprite.setDepth(Math.round(y));
  sprite.play('zombie_shambler_walk_down');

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

  const animKey = `zombie_shambler_walk_${z.facing}`;
  if (z.sprite.anims.currentAnim?.key !== animKey) {
    z.sprite.play(animKey, true);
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

import type Phaser from 'phaser';
import type { RareItemId, RareToolId } from '../../../data';
import {
  HEALING_SOUL_HP,
  LOOT_MAGNET_SPEED_PX,
  LOOT_PICKUP_RADIUS_PX,
  getDroppableRareItems,
  rollZombieLootDrops,
  type LootDropKind,
} from '../../core/loot';
import type { Effects } from './Effects';
import type { ActiveZombie } from './types';

const DAWN_MAGNET_SAFETY_CAP_SEC = 1.4;
const DEPTH_LOOT = 9000;

interface LootPickup {
  kind: LootDropKind;
  rareItemId?: RareItemId;
  x: number;
  y: number;
  bobPhase: number;
  container: Phaser.GameObjects.Graphics;
}

/** Loot on the ground, and the magnet that pulls it to the Keeper at Dawn. */
export class LootSystem {
  private readonly scene: Phaser.Scene;
  private readonly effects: Effects;

  private drops: LootPickup[] = [];
  private dawnMagnetActive = false;
  private dawnMagnetElapsedSec = 0;

  constructor(scene: Phaser.Scene, effects: Effects) {
    this.scene = scene;
    this.effects = effects;
  }

  get count(): number {
    return this.drops.length;
  }

  startDawnMagnet(): void {
    this.dawnMagnetActive = true;
  }

  /** Rolls what a killed zombie leaves behind. */
  dropFrom(z: ActiveZombie, rareSpadePool: readonly RareToolId[]): void {
    const drops = rollZombieLootDrops(
      z.stats.archetypeId,
      getDroppableRareItems(rareSpadePool, this.drops),
      Math.random,
      z.stats.relicDropBonus,
    );
    for (let i = 0; i < drops.length; i++) {
      const spec = drops[i]!;
      const spreadAngle = i * 2.1 + Math.random() * Math.PI * 2;
      const offsetDist = drops.length > 1 ? 16 : 0;
      this.spawnPickup(
        spec.kind,
        z.x + Math.cos(spreadAngle) * offsetDist,
        z.y + Math.sin(spreadAngle) * offsetDist,
        spec.rareItemId,
      );
    }
  }

  spawnPickup(
    kind: LootDropKind,
    x: number,
    y: number,
    rareItemId?: RareItemId,
  ): void {
    const g = this.scene.add.graphics();
    g.setDepth(DEPTH_LOOT);
    g.setPosition(x, y);

    if (kind === 'relic') {
      g.fillStyle(0xf5b942, 0.28);
      g.fillCircle(0, 0, 14);
      g.fillStyle(0xffe17d, 1);
      g.lineStyle(1.5, 0x3b2406, 1);
      g.beginPath();
      g.moveTo(0, -9);
      g.lineTo(7, 0);
      g.lineTo(0, 9);
      g.lineTo(-7, 0);
      g.closePath();
      g.fillPath();
      g.strokePath();
    } else if (kind === 'healing_soul') {
      g.fillStyle(0x63e6a0, 0.28);
      g.fillCircle(0, 0, 14);
      g.fillStyle(0x9bf5c2, 1);
      g.lineStyle(1.5, 0x11452b, 1);
      g.fillCircle(0, -1, 7);
      g.strokeCircle(0, -1, 7);
      g.fillStyle(0xe8fff2, 0.9);
      g.fillCircle(-2, -3, 2.5);
    } else {
      g.fillStyle(0xb983ff, 0.34);
      g.fillCircle(0, 0, 17);
      g.lineStyle(2, 0xffe48a, 0.95);
      g.strokeCircle(0, 0, 11);
      g.fillStyle(0xdfc2ff, 1);
      g.beginPath();
      g.moveTo(0, -10);
      g.lineTo(3, -3);
      g.lineTo(10, 0);
      g.lineTo(3, 3);
      g.lineTo(0, 10);
      g.lineTo(-3, 3);
      g.lineTo(-10, 0);
      g.lineTo(-3, -3);
      g.closePath();
      g.fillPath();
    }

    this.drops.push({
      kind,
      rareItemId,
      x,
      y,
      bobPhase: Math.random() * Math.PI * 2,
      container: g,
    });
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
  ): { relics: number; healedHp: number; rareItems: RareItemId[] } {
    let relics = 0;
    let healedHp = 0;
    const rareItems: RareItemId[] = [];

    if (this.dawnMagnetActive) {
      this.dawnMagnetElapsedSec += dt;
    }
    const forceCollectAll =
      this.dawnMagnetActive && this.dawnMagnetElapsedSec >= DAWN_MAGNET_SAFETY_CAP_SEC;

    for (let i = this.drops.length - 1; i >= 0; i--) {
      const drop = this.drops[i]!;
      drop.bobPhase += dt * 4.2;

      const dx = playerX - drop.x;
      const dy = playerY - drop.y;
      const dist = Math.hypot(dx, dy);

      if (this.dawnMagnetActive && dist > 1) {
        const step = Math.min(dist, LOOT_MAGNET_SPEED_PX * dt);
        drop.x += (dx / dist) * step;
        drop.y += (dy / dist) * step;
      }

      if (forceCollectAll || dist <= LOOT_PICKUP_RADIUS_PX) {
        if (drop.kind === 'relic') {
          relics += 1;
        } else if (drop.kind === 'healing_soul') {
          healedHp += HEALING_SOUL_HP;
          this.effects.text(playerX, playerY - 46, `+${HEALING_SOUL_HP}`, '#7ff2ab', 16);
        } else if (drop.kind === 'rare_item' && drop.rareItemId) {
          rareItems.push(drop.rareItemId);
        }
        drop.container.destroy();
        this.drops.splice(i, 1);
        continue;
      }

      const bobOffset = Math.sin(drop.bobPhase) * 4;
      drop.container.setPosition(drop.x, drop.y + bobOffset);
      const pulseScale = 0.94 + Math.sin(drop.bobPhase * 1.3) * 0.08;
      drop.container.setScale(pulseScale);
    }

    return { relics, healedHp, rareItems };
  }

  clear(): void {
    for (const drop of this.drops) {
      drop.container.destroy();
    }
    this.drops = [];
    this.dawnMagnetActive = false;
    this.dawnMagnetElapsedSec = 0;
  }
}

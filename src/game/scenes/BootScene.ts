import Phaser from 'phaser';
import type { GameBridge } from '../../bridge';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    const bridge = this.registry.get('bridge') as GameBridge | undefined;
    bridge?.setLoadProgress(0.1, false);
    this.cameras.main.setBackgroundColor('#161e19');
    this.scene.start('PreloadScene');
  }
}

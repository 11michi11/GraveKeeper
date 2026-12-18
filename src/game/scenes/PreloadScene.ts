import Phaser from 'phaser';
import type { GameBridge } from '../../bridge';
import { generateHiResTerrainTextures } from '../assets/generateTerrainTextures';

const SPRITE_MANIFEST: ReadonlyArray<[string, string]> = [
  ['chapel_building', '/assets/sprites/chapel_building.png'],
  ['station_blacksmith', '/assets/sprites/station_blacksmith.png'],
  ['station_weapons_master', '/assets/sprites/station_weapons_master.png'],
  ['station_chapel_altar', '/assets/sprites/station_chapel_altar.png'],
  ['station_sacrificial_altar', '/assets/sprites/station_sacrificial_altar.png'],
  ['station_chapel_bell', '/assets/sprites/station_chapel_bell.png'],
  ['sprite_keeper', '/assets/sprites/sprite_keeper.png'],
  ['prop_oak_tree', '/assets/sprites/prop_oak_tree.png'],
  ['prop_cypress_tree', '/assets/sprites/prop_cypress_tree.png'],
  ['prop_boulder', '/assets/sprites/prop_boulder.png'],
  ['defense_lantern', '/assets/sprites/defense_lantern.png'],
];

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload(): void {
    const bridge = this.registry.get('bridge') as GameBridge | undefined;

    this.load.on('progress', (value: number) => {
      bridge?.setLoadProgress(0.1 + value * 0.75, false);
    });

    for (const [key, url] of SPRITE_MANIFEST) {
      this.load.image(key, url);
    }
  }

  create(): void {
    const bridge = this.registry.get('bridge') as GameBridge | undefined;
    generateHiResTerrainTextures(this);
    bridge?.setLoadProgress(1, true);
    this.scene.start('GameplayScene');
  }
}

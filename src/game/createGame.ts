import Phaser from 'phaser';
import type { GameBridge } from '../bridge';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { GameplayScene } from './scenes/GameplayScene';

export function createGame(parent: HTMLElement, bridge: GameBridge): Phaser.Game {
  const cappedDpr = Math.min(window.devicePixelRatio || 1, 2);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#161e19',
    antialias: true,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      width: '100%',
      height: '100%',
      zoom: 1,
    },
    physics: {
      default: 'arcade',
      arcade: {
        gravity: { x: 0, y: 0 },
        debug: false,
      },
    },
    input: {
      activePointers: 4,
    },
    scene: [BootScene, PreloadScene, GameplayScene],
  });

  game.registry.set('bridge', bridge);
  game.registry.set('cappedDpr', cappedDpr);
  return game;
}

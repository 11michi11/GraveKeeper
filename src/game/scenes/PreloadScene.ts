import Phaser from 'phaser';
import type { GameBridge } from '../../bridge';
import { HI_RES_TILE_PX, type FacingDirection } from '../../data';
import { resolveAssetUrl } from '../assetUrl';

/**
 * Single-frame tile, courtyard ornament/cosmetic, 1x1 monument, walkable decal,
 * multi-tile locked gate, and plot/grave PNGs under public/assets/tiles/ (34 total).
 * Every key resolves via resolveAssetUrl('assets/tiles/<key>.png') (ART_DIRECTION_SPEC.md Section 6.2).
 */
const SINGLE_TILE_KEYS: readonly string[] = [
  // Ground Tiles (7)
  'tile_turf_0',
  'tile_turf_1',
  'tile_path_0',
  'tile_path_1',
  'tile_dirt_0',
  'tile_dirt_1',
  'tile_chapel_floor',

  // Chapel Courtyard Ornaments & Cosmetics (3)
  'chapel_medallion',
  'decal_courtyard_drain',
  'decal_courtyard_leaves',

  // 1x1 Small Structures (8)
  'struct_statue',
  'struct_obelisk',
  'struct_shrine',
  'struct_brazier',
  'struct_broken_pillar',
  'struct_skull_cairn',
  'struct_sarcophagus',
  'struct_obsidian_obelisk',

  // Walkable Floor Decals (8)
  'decal_skull',
  'decal_bones',
  'decal_fern',
  'decal_weeds',
  'decal_leaves',
  'decal_crack',
  'decal_pebbles',
  'decal_moss',

  // Multi-Tile Orientation-Aware Locked Gates (3)
  'gate_locked_h2',
  'gate_locked_h3',
  'gate_locked_v3',

  // Plots & Grave Tiers (5)
  'tile_plot_empty',
  'tile_grave_t1',
  'tile_grave_t2',
  'tile_grave_t3',
  'tile_grave_consecrated',
];

/**
 * 128x128 px per-frame tile spritesheets under public/assets/tiles/ (14 total):
 * - 9x 47-tile 8-neighbor Blob Auto-Tile structural wall sheets (1024x768 px, 8x6 grid)
 * - 1x 16-frame cardinal Chapel Courtyard sandstone walkway sheet (512x512 px, 4x4 grid)
 * - 1x 47-tile 8-neighbor organic cobblestone path-to-dirt transition sheet (1024x768 px, 8x6 grid)
 * - 2x 4-frame cardinal Courtyard <-> Zone gateway threshold & edge curb sheets (512x128 px, 4x1 strip)
 * - 1x 7-frame wall-matched gateway pillars sheet (896x128 px, 7x1 strip)
 */
const TILE_SPRITESHEET_KEYS: readonly string[] = [
  // 47-Tile Wall Auto-Tile Sheets (9)
  'wall_hedge',
  'wall_stone_wall',
  'wall_iron_fence',
  'wall_garden_wall',
  'wall_crypt_wall',
  'wall_ossuary_wall',
  'wall_ossuary_wall_plain',
  'wall_iron_grate',
  'wall_catacomb_wall',

  // 16-Frame Courtyard Walkway Sheet (1)
  'tile_chapel_walkway',

  // 47-Frame Organic Path-to-Dirt Transition Sheet (1)
  'tile_path_blob',

  // 4-Frame Courtyard <-> Zone Gateway Threshold & Edge Curb Sheets (2)
  'tile_courtyard_threshold',
  'tile_courtyard_edge',

  // 7-Frame Wall-Matched Gateway Pillars Sheet (1)
  'gate_pillars',
];

/**
 * Static landmarks, daytime stations, environmental props, defenses, loot and bile (15 total), resolved against Vite's configured base path via resolveAssetUrl.
 */
const SPRITE_MANIFEST: ReadonlyArray<readonly [key: string, url: string]> = [
  ['chapel_building', 'assets/sprites/chapel_building.png'],
  ['station_blacksmith', 'assets/sprites/station_blacksmith.png'],
  ['station_weapons_master', 'assets/sprites/station_weapons_master.png'],
  ['station_chapel_altar', 'assets/sprites/station_chapel_altar.png'],
  ['station_sacrificial_altar', 'assets/sprites/station_sacrificial_altar.png'],
  ['station_chapel_bell', 'assets/sprites/station_chapel_bell.png'],
  ['prop_oak_tree', 'assets/sprites/prop_oak_tree.png'],
  ['prop_cypress_tree', 'assets/sprites/prop_cypress_tree.png'],
  ['prop_boulder', 'assets/sprites/prop_boulder.png'],
  ['defense_lantern', 'assets/sprites/defense_lantern.png'],
  ['defense_spikes', 'assets/sprites/defense_spikes.png'],
  ['icon_relic', 'assets/ui/icon_relic.png'],
  ['icon_healing_soul', 'assets/ui/icon_healing_soul.png'],
  ['icon_rare_item', 'assets/ui/icon_rare_item.png'],
  ['icon_bile', 'assets/ui/icon_bile.png'],
];

interface CharacterSheetSpec {
  readonly textureKey: string;
  readonly url: string;
  readonly animPrefix: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly walkFrameRate: number;
}

/**
 * 4x4 animated character & enemy spritesheets (512x640 -> 128x160 per cell),
 * resolved against Vite's configured base path via resolveAssetUrl.
 * Row order: 0 = down, 1 = left, 2 = right, 3 = up.
 */
const CHARACTER_SHEET_MANIFEST: readonly CharacterSheetSpec[] = [
  {
    textureKey: 'keeper_sheet',
    url: 'assets/sprites/keeper_spritesheet.png',
    animPrefix: 'keeper',
    frameWidth: 128,
    frameHeight: 160,
    walkFrameRate: 9,
  },
  {
    textureKey: 'zombie_shambler_sheet',
    url: 'assets/sprites/zombie_shambler_spritesheet.png',
    animPrefix: 'zombie_shambler',
    frameWidth: 128,
    frameHeight: 160,
    walkFrameRate: 7,
  },
  {
    textureKey: 'zombie_ghoul_sheet',
    url: 'assets/sprites/zombie_ghoul_spritesheet.png',
    animPrefix: 'zombie_ghoul',
    frameWidth: 128,
    frameHeight: 160,
    walkFrameRate: 7,
  },
  {
    textureKey: 'zombie_blight_spitter_sheet',
    url: 'assets/sprites/zombie_blight_spitter_spritesheet.png',
    animPrefix: 'zombie_blight_spitter',
    frameWidth: 128,
    frameHeight: 160,
    walkFrameRate: 7,
  },
  {
    textureKey: 'zombie_dread_brute_sheet',
    url: 'assets/sprites/zombie_dread_brute_spritesheet.png',
    animPrefix: 'zombie_dread_brute',
    frameWidth: 128,
    frameHeight: 160,
    walkFrameRate: 7,
  },
];

const SHEET_DIRECTIONS: readonly FacingDirection[] = ['down', 'left', 'right', 'up'];
const FRAMES_PER_ROW = 4;

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('PreloadScene');
  }

  preload(): void {
    const bridge = this.registry.get('bridge') as GameBridge | undefined;

    this.load.on('progress', (value: number) => {
      bridge?.setLoadProgress(0.1 + value * 0.85, false);
    });

    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      console.warn(`[PreloadScene] Failed to load asset "${file.key}" from ${String(file.url)}`);
    });

    for (const key of SINGLE_TILE_KEYS) {
      this.load.image(key, resolveAssetUrl(`assets/tiles/${key}.png`));
    }

    for (const key of TILE_SPRITESHEET_KEYS) {
      this.load.spritesheet(key, resolveAssetUrl(`assets/tiles/${key}.png`), {
        frameWidth: HI_RES_TILE_PX,
        frameHeight: HI_RES_TILE_PX,
      });
    }

    for (const [key, url] of SPRITE_MANIFEST) {
      this.load.image(key, resolveAssetUrl(url));
    }

    for (const sheet of CHARACTER_SHEET_MANIFEST) {
      this.load.spritesheet(sheet.textureKey, resolveAssetUrl(sheet.url), {
        frameWidth: sheet.frameWidth,
        frameHeight: sheet.frameHeight,
      });
    }
  }

  create(): void {
    const bridge = this.registry.get('bridge') as GameBridge | undefined;

    for (const sheet of CHARACTER_SHEET_MANIFEST) {
      this.registerCharacterAnimations(sheet);
    }

    bridge?.setLoadProgress(1, true);
    this.scene.start('GameplayScene');
  }

  private registerCharacterAnimations(sheet: CharacterSheetSpec): void {
    SHEET_DIRECTIONS.forEach((dir, row) => {
      const startFrame = row * FRAMES_PER_ROW;
      const idleKey = `${sheet.animPrefix}_idle_${dir}`;
      const walkKey = `${sheet.animPrefix}_walk_${dir}`;

      if (!this.anims.exists(idleKey)) {
        this.anims.create({
          key: idleKey,
          frames: [{ key: sheet.textureKey, frame: startFrame }],
          frameRate: 1,
          repeat: -1,
        });
      }

      if (!this.anims.exists(walkKey)) {
        this.anims.create({
          key: walkKey,
          frames: this.anims.generateFrameNumbers(sheet.textureKey, {
            start: startFrame,
            end: startFrame + FRAMES_PER_ROW - 1,
          }),
          frameRate: sheet.walkFrameRate,
          repeat: -1,
        });
      }
    });
  }
}

import { describe, expect, it } from 'vitest';
import { normalizeBasePath, resolveAssetUrl } from '../src/game/assetUrl';

describe('normalizeBasePath', () => {
  it('defaults to root slash for undefined, empty, whitespace, or slash-only inputs', () => {
    expect(normalizeBasePath(undefined)).toBe('/');
    expect(normalizeBasePath('')).toBe('/');
    expect(normalizeBasePath('   ')).toBe('/');
    expect(normalizeBasePath('/')).toBe('/');
    expect(normalizeBasePath('///')).toBe('/');
  });

  it('wraps single-segment paths in a single leading and trailing slash', () => {
    expect(normalizeBasePath('GraveKeeper')).toBe('/GraveKeeper/');
    expect(normalizeBasePath('/GraveKeeper')).toBe('/GraveKeeper/');
    expect(normalizeBasePath('/GraveKeeper/')).toBe('/GraveKeeper/');
    expect(normalizeBasePath('///GraveKeeper///')).toBe('/GraveKeeper/');
    expect(normalizeBasePath('  /GraveKeeper/  ')).toBe('/GraveKeeper/');
  });

  it('preserves nested path segments with single leading and trailing slashes', () => {
    expect(normalizeBasePath('org/repo')).toBe('/org/repo/');
    expect(normalizeBasePath('/org/repo/')).toBe('/org/repo/');
  });
});

describe('resolveAssetUrl', () => {
  it('resolves relative asset paths against root base', () => {
    expect(resolveAssetUrl('assets/tiles/tile_dirt_0.png', '/')).toBe(
      '/assets/tiles/tile_dirt_0.png',
    );
    expect(resolveAssetUrl('/assets/tiles/tile_dirt_0.png', '/')).toBe(
      '/assets/tiles/tile_dirt_0.png',
    );
    expect(resolveAssetUrl('///assets/sprites/keeper_spritesheet.png', '/')).toBe(
      '/assets/sprites/keeper_spritesheet.png',
    );
  });

  it('resolves relative asset paths against normalized and unnormalized subpath bases', () => {
    expect(resolveAssetUrl('assets/tiles/tile_dirt_0.png', '/GraveKeeper/')).toBe(
      '/GraveKeeper/assets/tiles/tile_dirt_0.png',
    );
    expect(resolveAssetUrl('/assets/tiles/tile_dirt_0.png', '/GraveKeeper/')).toBe(
      '/GraveKeeper/assets/tiles/tile_dirt_0.png',
    );
    expect(resolveAssetUrl('assets/sprites/chapel_building.png', '/GraveKeeper')).toBe(
      '/GraveKeeper/assets/sprites/chapel_building.png',
    );
    expect(resolveAssetUrl('/assets/sprites/chapel_building.png', 'GraveKeeper')).toBe(
      '/GraveKeeper/assets/sprites/chapel_building.png',
    );
  });
});

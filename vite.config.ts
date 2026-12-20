/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { normalizeBasePath } from './src/game/assetUrl';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const base = normalizeBasePath(env.VITE_BASE_PATH);

  return {
    base,
    plugins: [
      preact(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'pwa-icon-192.png',
          'pwa-icon-512.png',
          'pwa-icon-maskable-512.png',
        ],
        manifest: {
          id: base,
          start_url: base,
          scope: base,
          name: 'GraveKeeper',
          short_name: 'GraveKeeper',
          description: 'Gothic top-down twin-stick graveyard survival game.',
          theme_color: '#0e0f14',
          background_color: '#0e0f14',
          display: 'fullscreen',
          display_override: ['fullscreen', 'standalone'],
          orientation: 'landscape',
          icons: [
            {
              src: 'pwa-icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    test: {
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  };
});

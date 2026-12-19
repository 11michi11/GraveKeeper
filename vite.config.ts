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
        manifest: {
          name: 'GraveKeeper',
          short_name: 'GraveKeeper',
          description: 'Gothic top-down twin-stick graveyard survival game.',
          theme_color: '#0e0f14',
          background_color: '#0e0f14',
          display: 'fullscreen',
          orientation: 'landscape',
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

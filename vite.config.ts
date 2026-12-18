/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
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
});

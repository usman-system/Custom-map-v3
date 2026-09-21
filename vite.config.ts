import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        maximumFileSizeToCacheInBytes: 4000000 // Increases limit to 4MB
      },
      manifest: {
        name: 'OSP Command Center',
        short_name: 'OSP Command',
        theme_color: '#1e293b',
        background_color: '#ffffff',
        display: 'standalone'
      }
    })
  ]
});

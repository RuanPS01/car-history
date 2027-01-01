import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// VITE_BASE_PATH é definido na pipeline de deploy do GitHub Pages
// (ex.: /car-history/). Em dev local o padrão é '/'.
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/apple-touch-icon.png', 'icons/favicon.svg'],
      manifest: {
        name: 'Car History',
        short_name: 'Car History',
        description: 'Histórico de manutenção e documentos do carro, guardado pela placa',
        lang: 'pt-BR',
        display: 'standalone',
        background_color: '#f3f5f7',
        theme_color: '#0033a0',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // Com o app instalado no Android, "Compartilhar" no WhatsApp ou na
        // galeria oferece o Car History: a nota que a oficina manda em PDF
        // entra sem precisar salvar o arquivo antes. Quem recebe o POST é o
        // service worker (public/share-target.js), porque não há servidor.
        share_target: {
          action: 'compartilhar',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            files: [{ name: 'arquivos', accept: ['image/*', 'application/pdf'] }],
          },
        },
      },
      workbox: {
        // Só o app shell entra no precache. Os dados têm cache próprio
        // (IndexedDB do Firestore ou do modo local).
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webmanifest}'],
        globIgnores: ['share-target.js'],
        importScripts: ['share-target.js'],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: [
        "favicon.svg",
        "pwa-192.png",
        "pwa-512.png",
      ],
      workbox: {
        clientsClaim: true,
        skipWaiting: true,
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        // Large, on-demand feature bundles should not be downloaded during the
        // initial PWA install. Their hashed URLs are cached after first use.
        globIgnores: [
          "**/excelExport-*.js",
          "**/jspdf.es.min-*.js",
          "**/jspdf.plugin.autotable-*.js",
          "**/html2canvas-*.js",
          "**/CartesianChart-*.js",
        ],
        runtimeCaching: [
          {
            urlPattern: /\/assets\/(?:excelExport|jspdf\.es\.min|jspdf\.plugin\.autotable|html2canvas|CartesianChart)-[^/]+\.js$/,
            handler: "CacheFirst",
            options: {
              cacheName: "aps-on-demand-feature-assets",
              expiration: {
                maxEntries: 24,
                maxAgeSeconds: 30 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      manifest: {
        id: "/",
        screenshots: [
          {
            src: "/mobile-shot.png",
            sizes: "540x720",
            type: "image/png",
          },
          {
            src: "/desktop-shot.png",
            sizes: "1280x720",
            type: "image/png",
            form_factor: "wide",
          },
        ],
        name: "A Perfume Story",
        short_name: "APS",
        description: "Management & Inventory System",
        theme_color: "#7A3609",
        background_color: "#F7F5F1",
        display: "standalone",
        orientation: "portrait",
        scope: "/",
        start_url: "/",
        icons: [
          {
            src: "/pwa-192.png",
            sizes: "192x192",
            type: "image/png",
          },
          {
            src: "/pwa-512.png",
            sizes: "512x512",
            type: "image/png",
          },
        ],
      },
    }),
  ],
});

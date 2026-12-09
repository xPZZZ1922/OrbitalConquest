import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5173,
  },
  build: {
    rollupOptions: {
      output: {
        // Babylon's engine/GUI code is large but changes far less often than our own game code —
        // splitting it into its own chunk lets browsers cache it across app rebuilds/deploys.
        manualChunks: {
          babylon: ["@babylonjs/core", "@babylonjs/gui"],
        },
      },
    },
  },
});

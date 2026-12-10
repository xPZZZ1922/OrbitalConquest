import { defineConfig } from "vite";

export default defineConfig({
  // Relative addresses: the build can be served from any folder.
  base: "./",
  server: {
    port: 5173,
  },
});

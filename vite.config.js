import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  server: {
    proxy: { "/api": { target: "http://127.0.0.1:3001", changeOrigin: false } },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/setup.js",
    exclude: ["server/**", "node_modules/**"],
  },
});

import { defineConfig } from "vite";
export default defineConfig({
  base: "./",
  server: { proxy: { "/api": "http://127.0.0.1:3001" } },
  test: {
    environment: "jsdom",
    setupFiles: "./src/setup.js",
    exclude: ["server/**", "node_modules/**"],
  },
});

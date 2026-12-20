import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      maxParallelFileOps: 32,
      output: {
        manualChunks: {
          charts: ["recharts"],
          maps: ["leaflet", "react-leaflet"],
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api":
        loadEnv("development", ".", "").WINTERGRID_BACKEND_URL ||
        "http://127.0.0.1:8004",
    },
  },
});

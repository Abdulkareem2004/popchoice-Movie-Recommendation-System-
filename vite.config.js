import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      "/api/sambanova": {
        target: "https://api.sambanova.ai/v1",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/sambanova/, ""),
      },
    },
  },
});

import { defineConfig } from "vite";
const target = "http://127.0.0.1:" + (process.env.PORT ?? 3001);
export default defineConfig({
  cacheDir: process.env.DEV_PORT
    ? "node_modules/.vite-" + process.env.DEV_PORT
    : undefined,
  server: {
    port: Number(process.env.DEV_PORT ?? 5173),
    fs: {
      deny: [
        "**/.data/**",
        "**/.test-data/**",
        "**/.env*",
        "**/.git/**",
        "**/*.{crt,pem}",
      ],
    },
    host: "127.0.0.1",
    strictPort: true,
    proxy: {
      "/api": { target, changeOrigin: false },
      "/socket.io": { target, ws: true },
    },
  },
});

import { defineConfig, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";

const address = (port: number) => "http://127.0.0.1:" + port;
const channel = existsSync(
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
)
  ? "chrome"
  : existsSync("C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe")
    ? "msedge"
    : undefined;

export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  use: { locale: "ru-RU", trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], channel, baseURL: address(5311) },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 5"], channel, baseURL: address(5312) },
    },
  ],
  webServer: [5311, 5312].map((port, index) => ({
    command: "node node_modules/tsx/dist/cli.mjs server/start.ts --dev",
    url: address(port),
    env: {
      DATA_DIR: `.test-data/${randomUUID()}`,
      DATABASE_URL: "",
      ADMIN_LOGIN: "e2eadmin",
      ADMIN_PASSWORD: "Demo-Admin-2026",
      PORT: String(3311 + index),
      DEV_PORT: String(port),
    },
    reuseExistingServer: false,
  })),
});

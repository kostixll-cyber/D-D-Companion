import config from "../playwright.config";
const baseURL = process.env.EMBER_TEST_URL;
if (!baseURL || !/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL))
  throw Error("Run node --import tsx preview/e2e.mjs");
export default {
  ...config,
  outputDir: "../.test-data/e2e-" + new URL(baseURL).port,
  testDir: "../e2e",
  webServer: undefined,
  timeout: 42000,
  expect: { timeout: 8500 },
  projects: config.projects!.map((p) => ({ ...p, use: { ...p.use, baseURL } })),
};

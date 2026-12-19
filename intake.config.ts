import { defineConfig } from "@playwright/test";
if (!process.env.INTAKE_TEST_DIR)
  throw Error("Run npm run verify:intake to build a fresh export.");
export default defineConfig({
  testDir: "./browser-tests",
  testMatch: "intake.spec.ts",
  workers: 1,
  outputDir: "test-results/intake",
  webServer: {
    command: "npm start -- --hostname 127.0.0.1 --port 3113",
    cwd: process.env.INTAKE_TEST_DIR,
    url: "http://127.0.0.1:3113",
    env: { INTAKE_DIRECTORY: "./data" },
  },
  use: { launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
});

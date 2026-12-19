import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./browser-tests",
  testIgnore: "intake.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:3101",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3101",
    url: "http://127.0.0.1:3101",
  },
});

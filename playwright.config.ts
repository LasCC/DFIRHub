import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:4361";

export default defineConfig({
  testDir: "./scripts/e2e",
  outputDir: "./node_modules/.cache/dfirhub-e2e",
  use: { baseURL, reducedMotion: "reduce" },
  webServer: {
    command: "bun run preview --host 127.0.0.1 --port 4361 --ignore-lock",
    url: baseURL,
  },
});

import { defineConfig } from "@playwright/test";

/** Uses the built-in rules, so results are repeatable and no key is needed. Run `npm run build` first. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  workers: 4,
  use: { baseURL: "http://localhost:3100", channel: "chrome", permissions: ["clipboard-read", "clipboard-write"] },
  projects: [
    { name: "1440", use: { viewport: { width: 1440, height: 900 } } },
    { name: "768", use: { viewport: { width: 768, height: 1024 } } },
    { name: "390", use: { viewport: { width: 390, height: 844 }, hasTouch: true } },
  ],
  webServer: { command: "npx next start -p 3100", url: "http://localhost:3100", env: { BRIEFREADY_ENGINE: "rules", RATE_LIMIT: "1000" }, reuseExistingServer: false },
});

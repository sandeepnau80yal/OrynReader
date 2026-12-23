import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:42839";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.js",
  use: { baseURL, channel: "chrome" },
  webServer: {
    command: "node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 42839 --strictPort",
    url: baseURL,
    env: { VITE_API_URL: "/api", VITE_GOOGLE_CLIENT_ID: "local-browser-tests" },
  },
});

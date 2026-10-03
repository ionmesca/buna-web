import { defineConfig, devices } from "@playwright/test"

// Draft (P0.1). B1 adds the backend lanes and global setup; the Lead merges project changes.
// Journeys run against a LOCAL backend only (AGENTS.md › Safety). Port 5173 is the origin the
// local backend allows (BUNA_WEB_ORIGINS), so the dev server must own it: no silent fallback.
const PORT = 5173

export default defineConfig({
	testDir: "e2e",
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: 0,
	reporter: [["list"]],
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: "retain-on-failure",
	},
	projects: [
		{
			name: "desktop-chromium",
			use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
		},
		{
			name: "iphone-webkit",
			use: { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } },
		},
	],
	webServer: {
		command: `bun run dev --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: false,
		timeout: 60_000,
	},
})

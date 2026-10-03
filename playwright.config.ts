import { defineConfig, devices } from "@playwright/test"

// Draft by B1 (the Lead merges project changes). Journeys run against a LOCAL backend only
// (AGENTS.md › Safety), in one of two lanes chosen by E2E_LANE (scripts/e2e-backend.sh):
//
//   seeded (default)  backend 127.0.0.1:3210, web :5173. Global setup resets it, claims the owner,
//                     seeds "Ana's Kitchen" and saves the signed-in state. Desktop, then iPhone.
//   pristine          backend 127.0.0.1:3310 (a brand-new one per spec), web :5174. Specs live in
//                     e2e/pristine/ and take the `pristine` fixture. Never seeded.
//
// The package.json scripts take the machine-wide lock first:
//   scripts/e2e-backend.sh with-lock playwright test                     (seeded journeys)
//   E2E_LANE=pristine scripts/e2e-backend.sh with-lock playwright test   (pristine journeys)
// Each web server owns its port (no silent fallback): the backend only allows that origin.
const lane = process.env.E2E_LANE === "pristine" ? "pristine" : "seeded"
const LANE = {
	seeded: { port: 5173, cloud: "http://127.0.0.1:3210", site: "http://127.0.0.1:3211" },
	pristine: { port: 5174, cloud: "http://127.0.0.1:3310", site: "http://127.0.0.1:3311" },
}[lane]
// Holds a session, so it lives under node_modules (never committed). Written by global setup.
const OWNER_STATE = "node_modules/.cache/buna-e2e/owner.json"

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }
const iphone = { ...devices["iPhone 13"], viewport: { width: 390, height: 844 } }

export default defineConfig({
	testDir: "e2e",
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: 0,
	reporter: [["list"]],
	globalSetup: "./e2e/global-setup.ts",
	use: {
		baseURL: `http://localhost:${LANE.port}`,
		trace: "retain-on-failure",
	},
	projects:
		lane === "pristine"
			? [{ name: "pristine-desktop", testMatch: "pristine/**/*.spec.ts", use: desktop }]
			: [
					{
						name: "desktop-chromium",
						testIgnore: ["pristine/**", "shots.spec.ts"],
						use: { ...desktop, storageState: OWNER_STATE },
					},
					{
						name: "iphone-webkit",
						testIgnore: ["pristine/**", "shots.spec.ts"],
						use: { ...iphone, storageState: OWNER_STATE },
						// Desktop first, then the phone: the two never run at once.
						dependencies: ["desktop-chromium"],
					},
					{
						name: "shots",
						testMatch: "shots.spec.ts",
						use: { ...desktop, storageState: OWNER_STATE },
					},
				],
	webServer: {
		command: `bun run dev --port ${LANE.port} --strictPort`,
		url: `http://localhost:${LANE.port}`,
		reuseExistingServer: false,
		timeout: 60_000,
		env: {
			VITE_CONVEX_URL: LANE.cloud,
			VITE_CONVEX_SITE_URL: LANE.site,
			VITE_E2E: "1",
			VITE_BUNA_VOICE: "on",
		},
	},
})

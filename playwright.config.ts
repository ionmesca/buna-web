import { defineConfig, devices } from "@playwright/test"

// Draft by B1 (the Lead merges project changes). Journeys run against a LOCAL backend only
// (AGENTS.md › Safety), in one of two lanes chosen by E2E_LANE (scripts/e2e-backend.sh):
//
//   seeded (default)  backend 127.0.0.1:3210, web :5173. Global setup resets it, claims the owner,
//                     seeds "Ana's Kitchen" and saves the signed-in state. Desktop, then iPhone.
//   pristine          backend 127.0.0.1:3310 (a brand-new one per test), web :5174. Specs live in
//                     e2e/pristine/ and take the `pristine` fixture. Never seeded. Desktop, then
//                     iPhone; `*.backend.spec.ts` open no page, so they run on desktop only.
//
// Run them through package.json, which takes the machine-wide lock first:
//   bun run test:e2e              seeded journeys
//   bun run test:e2e:pristine     pristine journeys
//   bun run shots -- <domain>     screenshots (E2E_SHOTS=1: the shots project alone, seeded lane)
// Each web server owns its port (no silent fallback): the backend only allows that origin.
// One clock for the whole run. The seed and the specs write meals on UTC days (utcDate), the Plan
// reads them on the browser's local day, and plan.spec counts days on this process's local clock.
// Left to the machine, a run in the evening in California (already tomorrow in UTC) showed the
// seeded "tomorrow" as the day after. So the browser and every test process run on UTC.
const TIME_ZONE = "UTC"
process.env.TZ = TIME_ZONE
const lane = process.env.E2E_LANE === "pristine" ? "pristine" : "seeded"
const shots = process.env.E2E_SHOTS === "1"
if (shots && lane === "pristine") throw new Error("Shots run on the seeded lane (E2E_LANE=seeded)")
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
		timezoneId: TIME_ZONE,
		trace: "retain-on-failure",
	},
	projects:
		lane === "pristine"
			? [
					{ name: "pristine-desktop", testMatch: "pristine/**/*.spec.ts", use: desktop },
					{
						name: "pristine-iphone",
						testMatch: "pristine/**/*.spec.ts",
						testIgnore: "pristine/**/*.backend.spec.ts",
						use: iphone,
						// Desktop first, then the phone: one pristine backend at a time.
						dependencies: ["pristine-desktop"],
					},
				]
			: shots
				? [
						{
							name: "shots",
							testMatch: "shots.spec.ts",
							use: { ...desktop, storageState: OWNER_STATE },
						},
					]
				: [
						{
							name: "desktop-chromium",
							testIgnore: ["pristine/**", "shots.spec.ts"],
							use: { ...desktop, storageState: OWNER_STATE },
						},
						{
							name: "iphone-webkit",
							testIgnore: ["pristine/**", "shots.spec.ts"],
							// One worker already keeps the two from running at once. No dependency on desktop:
							// a dependency runs in full, so a one-file run would also run every desktop spec.
							use: { ...iphone, storageState: OWNER_STATE },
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

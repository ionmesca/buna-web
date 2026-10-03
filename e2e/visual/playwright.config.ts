import { join } from "node:path"
import { defineConfig, devices } from "@playwright/test"

// Visual regression for the design system (P0.2). Separate from the journey config at the repo
// root: that one serves the app on 5173 against a local backend; this one builds Storybook fresh
// and serves the static build, so baselines always show the code under test.
//
//   bun run test:visual                      compare against the committed baselines
//   bun run test:visual --update-snapshots   record (intentional change only; review the diff)
//   BUNA_SHOTS_DIR=<dir> bun run test:visual also write every shot to <dir> for review
const PORT = 6107

export default defineConfig({
	testDir: ".",
	testMatch: /\.visual\.ts$/,
	snapshotPathTemplate: "{testDir}/__screenshots__/{platform}/{arg}{ext}",
	fullyParallel: false,
	workers: 1,
	forbidOnly: !!process.env.CI,
	retries: 0,
	timeout: 300_000,
	reporter: [["list"]],
	expect: { toHaveScreenshot: { animations: "disabled", caret: "hide", scale: "css" } },
	use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${PORT}` },
	webServer: {
		command: `bunx storybook build --quiet -o storybook-static && PORT=${PORT} bun e2e/visual/serve.ts`,
		cwd: join(import.meta.dirname, "..", ".."),
		url: `http://127.0.0.1:${PORT}/index.json`,
		reuseExistingServer: false,
		timeout: 240_000,
		stdout: "ignore",
	},
})

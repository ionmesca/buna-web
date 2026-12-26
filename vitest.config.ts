import { rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { playwright } from "@vitest/browser-playwright"
import { configDefaults, defineConfig, mergeConfig } from "vitest/config"
import viteConfig from "./vite.config.ts"

// Browser projects re-bundle their dependencies on every start. Vite keys its cache on the
// lockfile, so a merge that adds an import (not a package) would otherwise be discovered mid-run,
// re-bundled, and loaded twice ("two copies of React"), failing whichever file loads first. The scan
// can't see what vitest-browser-react imports itself, so that one is named.
const freshDeps = { force: true, include: ["react-dom/client"] }
// Each run re-bundles into its own cache, removed on exit. A shared node_modules/.vite let two runs in
// one worktree (a gate beside an agent's check) rebuild it under each other ("Invalid or unexpected token").
const runCache = join(tmpdir(), `buna-vitest-${process.pid}`)
process.on("exit", () => rmSync(runCache, { recursive: true, force: true }))

// The machine's own Reduce Motion setting reaches headless Chromium on macOS, which stopped every
// entrance animation on a self-hosted Mac. Tests start from no preference, like Linux CI; a test that
// wants reduced motion emulates it.
const chromium = {
	enabled: true,
	headless: true,
	provider: playwright({ contextOptions: { reducedMotion: "no-preference" } }),
	instances: [{ browser: "chromium" as const }],
}

// Three projects (docs/decisions/2026-10-03-p01-test-projects.md):
// unit     pure logic and node scripts, no DOM            bun run test <file>
// browser  *.browser.test.tsx in real Chromium            bun run test:browser
// storybook every story as a test, with axe               bun run test:stories
// contract tests/contract/*.contract.ts on the LOCAL backend  bun run test:contract (never in check)
export default mergeConfig(
	viteConfig,
	defineConfig({
		test: {
			projects: [
				{
					extends: true,
					test: {
						name: "unit",
						environment: "node",
						// Some unit tests spawn shells or scan the repo; on a busy self-hosted Mac they ran
						// past the 5 s default (one took 9 s) while passing in under a second elsewhere.
						testTimeout: 20_000,
						include: [
							"src/**/*.test.{ts,tsx}",
							"scripts/**/*.test.ts",
							"tests/**/*.test.{ts,tsx}",
							"self-host/**/*.test.ts",
						],
						// tests/contract needs the local backend: its own project (P0.3), never `check`.
						exclude: [...configDefaults.exclude, "**/*.browser.test.*", "tests/contract/**"],
					},
				},
				{
					extends: true,
					cacheDir: join(runCache, "browser"),
					optimizeDeps: freshDeps,
					test: {
						name: "browser",
						include: ["src/**/*.browser.test.{ts,tsx}"],
						setupFiles: ["src/test/browser-setup.ts"],
						browser: chromium,
						// How long a check may wait for a move to end or a part to load. A pass is as quick as
						// before; on a busy self-hosted Mac the 1 s default ran out with moves still under way.
						expect: { poll: { timeout: 5_000 } },
					},
				},
				{
					extends: true,
					test: {
						name: "contract",
						environment: "node",
						include: ["tests/contract/**/*.contract.ts"],
						// One local backend, shared state: run the files one at a time.
						fileParallelism: false,
						testTimeout: 30_000,
					},
				},
				{
					extends: true,
					plugins: [storybookTest({ configDir: ".storybook" })],
					cacheDir: join(runCache, "storybook"),
					optimizeDeps: freshDeps,
					test: {
						name: "storybook",
						browser: chromium,
					},
				},
			],
		},
	}),
)

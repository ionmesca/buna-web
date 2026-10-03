import { storybookTest } from "@storybook/addon-vitest/vitest-plugin"
import { playwright } from "@vitest/browser-playwright"
import { configDefaults, defineConfig, mergeConfig } from "vitest/config"
import viteConfig from "./vite.config.ts"

const chromium = {
	enabled: true,
	headless: true,
	provider: playwright(),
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
						include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts", "tests/**/*.test.{ts,tsx}"],
						// tests/contract needs the local backend: its own project (P0.3), never `check`.
						exclude: [...configDefaults.exclude, "**/*.browser.test.*", "tests/contract/**"],
					},
				},
				{
					extends: true,
					test: {
						name: "browser",
						include: ["src/**/*.browser.test.{ts,tsx}"],
						browser: chromium,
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
					test: {
						name: "storybook",
						browser: chromium,
					},
				},
			],
		},
	}),
)

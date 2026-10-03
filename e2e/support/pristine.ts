/**
 * The pristine lane's fixture: every test gets a brand-new backend (127.0.0.1:3310/3311, nothing in
 * it, not even an owner), checked safe before the test runs and deleted after. Specs in
 * `e2e/pristine/` import `test` from here instead of `@playwright/test`.
 */
import { test as base } from "@playwright/test"
import { assertLaneSafe, backendScriptRun } from "./backend.ts"

export const test = base.extend<{ pristine: "pristine" }>({
	// biome-ignore lint/correctness/noEmptyPattern: Playwright reads a fixture's dependencies from this pattern.
	pristine: async ({}, use) => {
		try {
			// Inside the try: a backend that started but failed later (a push, the env, the safety
			// check) is stopped and deleted too. pristine-up also tears down its own failures.
			backendScriptRun(["pristine-up"])
			assertLaneSafe("pristine")
			await use("pristine")
		} finally {
			backendScriptRun(["pristine-down"])
		}
	},
})

export { expect } from "@playwright/test"

/**
 * Playwright global setup (B1). Refuses to run unless the lane's backend is loopback, every provider
 * key on it is fake, paid providers are unset, the model base URL is the fake server and scheduled
 * agent work is off (`scripts/e2e-backend.sh assert-safe`, which never prints a value).
 *
 * Seeded lane (default): reset the local backend to a fresh instance (skip with E2E_RESET=0 while
 * iterating), mint and claim the owner, seed "Ana's Kitchen", then sign in through the web app and
 * save the browser state for specs (`node_modules/.cache/buna-e2e/owner.json`: it holds a
 * session, so it lives where git never looks). Sign-in either succeeds or the run stops: specs never
 * get an anonymous state by accident. Only `E2E_SIGNED_OUT=1` (before the sign-in screen exists,
 * S1) skips it on purpose, and then specs start signed out.
 * Pristine lane: nothing to prepare; each spec gets its own backend from `e2e/support/pristine.ts`.
 */
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, type FullConfig } from "@playwright/test"
import { runSeed } from "./seed/index.ts"
import {
	anonymous,
	assertLaneSafe,
	backendScriptRun,
	claimOwner,
	LANES,
	type Lane,
	mintOwnerClaim,
	signIn,
	TEST_OWNER,
} from "./support/backend.ts"

export const OWNER_STATE = join(
	dirname(fileURLToPath(import.meta.url)),
	"..",
	"node_modules",
	".cache",
	"buna-e2e",
	"owner.json",
)

export function currentLane(): Lane {
	const lane = process.env.E2E_LANE ?? "seeded"
	if (lane !== "seeded" && lane !== "pristine")
		throw new Error(`E2E_LANE must be seeded or pristine`)
	return lane
}

const SIGN_IN_FORM_TIMEOUT = 15_000

async function signInThroughTheApp(baseURL: string) {
	const browser = await chromium.launch()
	try {
		const page = await browser.newPage({ baseURL })
		await page.goto("/sign-in")
		const email = page.getByLabel(/email/i)
		await email.waitFor({ state: "visible", timeout: SIGN_IN_FORM_TIMEOUT }).catch(() => {
			throw new Error(
				`global-setup: no sign-in form at /sign-in after ${SIGN_IN_FORM_TIMEOUT / 1000} s. ` +
					"Before the sign-in screen exists (S1), run with E2E_SIGNED_OUT=1 so specs start signed out on purpose.",
			)
		})
		await email.fill(TEST_OWNER.email)
		await page.getByLabel(/^password/i).fill(TEST_OWNER.password)
		await page.getByRole("button", { name: /sign in/i }).click()
		await page.waitForURL((url) => !url.pathname.startsWith("/sign-in"), { timeout: 20_000 })
		// The web auth client (Better Auth cross-domain) keeps its cookies in localStorage under
		// `<prefix>_cookie`; a signed-in browser has a session token there (signed out: "{}").
		const state = await page.context().storageState({ path: OWNER_STATE })
		const holdsSession =
			state.cookies.some((cookie) => cookie.name.includes("session_token")) ||
			state.origins.some((origin) =>
				origin.localStorage.some(
					(item) => item.name.endsWith("_cookie") && item.value.includes("session_token"),
				),
			)
		if (!holdsSession) throw new Error("global-setup: signed in, but the browser holds no session")
	} finally {
		await browser.close()
	}
}

export default async function globalSetup(_config: FullConfig) {
	const lane = currentLane()
	if (lane === "pristine") {
		// Each spec brings its own backend; only the fake model must be up for the lane to be safe.
		backendScriptRun(["status"])
		return
	}

	if (process.env.E2E_RESET !== "0") backendScriptRun(["reset"])
	assertLaneSafe("seeded")

	const status = await anonymous("seeded").query<{ claimed: boolean }>("selfHost:instanceStatus")
	if (!status.claimed) {
		const claimed = await claimOwner("seeded", mintOwnerClaim("seeded"))
		if (!claimed.ok) throw new Error(`owner claim failed on the seeded lane: ${claimed.code}`)
		const session = await signIn("seeded")
		await runSeed(session)
	}

	mkdirSync(dirname(OWNER_STATE), { recursive: true })
	if (process.env.E2E_SIGNED_OUT === "1") {
		writeFileSync(OWNER_STATE, JSON.stringify({ cookies: [], origins: [] }))
		console.warn("global-setup: E2E_SIGNED_OUT=1, so specs start signed out")
		return
	}
	await signInThroughTheApp(`http://localhost:${LANES.seeded.webPort}`)
}

/**
 * The pristine lane in a real browser, once per pristine project (desktop Chromium, then iPhone
 * WebKit): on a brand-new backend, the web app on the pristine origin loads, the backend answers it
 * as an unclaimed instance, and Better Auth trusts that origin (a credentialed request from it is
 * answered with CORS headers; any other origin's would fail in the browser). The claim and
 * onboarding journeys (S1, S2) stand on exactly this, on both frames.
 */
import { LANES } from "../support/backend.ts"
import { expect, test } from "../support/pristine.ts"

test("a fresh instance answers the web origin as unclaimed and trusts it for sign-in", async ({
	page,
	pristine,
}) => {
	await page.goto("/")
	const answers = await page.evaluate(
		async ({ cloud, site }) => {
			const status = await fetch(`${cloud}/api/query`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ path: "selfHost:instanceStatus", args: {}, format: "json" }),
			}).then((response) => response.json())
			const session = await fetch(`${site}/api/auth/get-session`, { credentials: "include" }).then(
				(response) => response.status,
				() => "blocked by CORS",
			)
			return { status: status.value, session }
		},
		{ cloud: LANES[pristine].cloud, site: LANES[pristine].site },
	)
	expect(answers).toEqual({
		status: { claimed: false, isInstanceOwner: false, edition: "self_host" },
		session: 200,
	})
})

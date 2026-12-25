// The billing links against a scripted fetch (no network): which route and body each request
// sends with the bearer, the provider's address passed on only when it is the provider's, and each
// refusal read as what the page can say.
import { expect, test } from "vitest"
import { billingUrlOk, createBillingLinks } from "./billing-links"

const SITE = "https://site.example"
const APP = "https://app.example"

function setup(answer: Response | Error, token: string | null = "token_1") {
	const calls: Array<{ url: string; auth: string | null; body: unknown }> = []
	const links = createBillingLinks({
		siteUrl: `${SITE}/`,
		getToken: async () => token,
		appOrigin: APP,
		fetch: async (input, init) => {
			calls.push({
				url: String(input),
				auth: new Headers(init?.headers).get("authorization"),
				body: JSON.parse(String(init?.body)),
			})
			if (answer instanceof Error) throw answer
			return answer
		},
	})
	return { links, calls }
}

const json = (status: number, body: unknown) =>
	new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })

test("Cloud Plus asks the checkout route for a month, with the bearer", async () => {
	const { links, calls } = setup(json(200, { url: "https://buy.polar.sh/checkout_1" }))
	expect(await links.open({ kind: "plus" })).toEqual({
		ok: true,
		url: "https://buy.polar.sh/checkout_1",
	})
	expect(calls).toEqual([
		{
			url: `${SITE}/api/v1/billing/checkout`,
			auth: "Bearer token_1",
			body: { interval: "month" },
		},
	])
})

test("a pack names its size; the subscription page goes to the portal route", async () => {
	const pack = setup(json(200, { url: "https://sandbox.polar.sh/checkout/2" }))
	await pack.links.open({ kind: "pack", pack: "large" })
	expect(pack.calls[0]).toMatchObject({ body: { pack: "large" } })
	const portal = setup(json(200, { url: "https://polar.sh/buna/portal" }))
	await portal.links.open({ kind: "portal" })
	expect(portal.calls[0]).toMatchObject({ url: `${SITE}/api/v1/billing/portal`, body: {} })
})

test.each([
	[401, "signed_out"],
	[403, "not_available"],
	[409, "not_available"],
	[502, "unavailable"],
])("a %i answer is %s", async (status, trouble) => {
	const { links } = setup(json(status, { error: "No", reason: "x" }))
	expect(await links.open({ kind: "plus" })).toEqual({ ok: false, trouble })
})

test("no session sends nothing; a dropped connection is unavailable", async () => {
	const signedOut = setup(json(200, { url: "https://buy.polar.sh/x" }), null)
	expect(await signedOut.links.open({ kind: "plus" })).toEqual({ ok: false, trouble: "signed_out" })
	expect(signedOut.calls).toEqual([])
	const dropped = setup(new TypeError("Failed to fetch"))
	expect(await dropped.links.open({ kind: "plus" })).toEqual({ ok: false, trouble: "unavailable" })
})

test("only the provider or this app may receive the person", async () => {
	const { links } = setup(json(200, { url: "https://evil.example/polar.sh" }))
	expect(await links.open({ kind: "plus" })).toEqual({ ok: false, trouble: "unavailable" })
	expect(billingUrlOk("http://buy.polar.sh/x", APP)).toBe(false)
	expect(billingUrlOk("https://notpolar.sh/x", APP)).toBe(false)
	expect(billingUrlOk(`${APP}/settings/plan?checkout=success`, APP)).toBe(true)
})

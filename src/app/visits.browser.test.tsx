// What the app tells the page that counts visits, and when it asks: never an id, a query or what was
// typed, and the question only on the sign-in page. The page itself is played by the test.
import { createMemoryHistory } from "@tanstack/react-router"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import type { Runner } from "@/actions"
import type { BillingLinks } from "@/backend"
import { createAppRouter } from "@/router"
import { countVisits } from "./visits"

const PAGE = `${location.origin}/visits.html`

beforeEach(() => {
	Object.defineProperty(document, "referrer", { value: "", configurable: true })
})
afterEach(() => {
	document.body.replaceChildren()
})

function counting(address: string) {
	const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }))
	// Only where the router is matters here, so the screens' own guards and code stay out of it.
	const at = (to: string) => {
		const [path = "/", query] = to.split("?")
		const matches = router.matchRoutes(path, {})
		const location = {
			pathname: path,
			search: Object.fromEntries(new URLSearchParams(query)),
		}
		state = { status: "idle", matches, location, resolvedLocation: location }
		for (const run of arrivals) run()
	}
	let state: unknown
	const arrivals: Array<() => void> = []
	at(address)
	const place = {
		get state() {
			return state
		},
		subscribe: (_: string, run: () => void) => arrivals.push(run),
	}
	const runner = {} as Runner
	const billing: BillingLinks = { open: async () => ({ ok: true, url: "https://polar.sh/x" }) }
	countVisits({ page: PAGE, router: place as never, runner, billing })
	const frame = document.querySelector("iframe")
	const source = frame?.contentWindow as Window
	const told = vi.spyOn(source, "postMessage").mockImplementation(() => {})
	return {
		at,
		runner,
		billing,
		heard: () => told.mock.calls.map(([said]) => said),
		says: (visits: string, origin = location.origin) =>
			window.dispatchEvent(new MessageEvent("message", { data: { visits }, origin, source })),
	}
}

const question = () => document.querySelector("section[aria-label='Counting visits']")
const answers = () => [...(question()?.querySelectorAll("button") ?? [])]

test("screens go by their pattern, and steps and sections by their name", async () => {
	const { at, says, heard } = counting("/recipes/k57secret?from=anna")
	says("yes")
	at("/shopping/a-share-token")
	at("/settings/plan?checkout=success")
	at("/onboarding/welcome")
	expect(heard()).toEqual([
		{ saw: "/recipes/$recipeId" },
		{ saw: "/shopping/$shareToken" },
		{ saw: "/settings/plan" },
		{ bought: "plus" },
		{ saw: "/onboarding/welcome" },
	])
})

test("an action goes by its name, and only a known agent is named", async () => {
	const { runner, billing, says, heard } = counting("/plan")
	says("yes")
	runner.onDone?.("add_shopping_item", { name: "Anna's pills" })
	runner.onDone?.("allow_app", { redirectUri: "https://claude.ai/api/callback", clientId: "x" })
	runner.onDone?.("allow_app", { redirectUri: "https://evil-claude.ai/", clientId: "x" })
	await billing.open({ kind: "portal" })
	await billing.open({ kind: "plus" })
	expect(heard().slice(1)).toEqual([
		{ did: "add_shopping_item" },
		{ did: "allow_app", agent: "claude" },
		{ did: "allow_app" },
		{ did: "open_checkout" },
	])
})

test("nothing is told after a no, and nothing heard from elsewhere", async () => {
	const { at, says, heard } = counting("/sign-in")
	says("yes", "https://evil.test")
	expect(heard()).toEqual([])
	says("no")
	at("/plan")
	expect(heard()).toEqual([])
	expect(question()).toBeNull()
})

test("asks on the sign-in page, and the answer takes the question away", async () => {
	const { says, heard } = counting("/sign-in")
	says("ask")
	await vi.waitFor(() => expect(answers().map((b) => b.textContent)).toEqual(["No", "Yes"]))
	answers()[1]?.click()
	await vi.waitFor(() => expect(question()).toBeNull())
	expect(heard().at(-1)).toEqual({ answer: "yes" })
})

test("the question leaves with the sign-in page, and never shows inside the app", async () => {
	const { at, says } = counting("/sign-in")
	says("ask")
	await vi.waitFor(() => expect(question()).toBeTruthy())
	at("/plan")
	await vi.waitFor(() => expect(question()).toBeNull())
})

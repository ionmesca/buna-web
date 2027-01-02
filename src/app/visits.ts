// Counting visits, where the host asks for it (VITE_BUNA_VISITS, docs/decisions/2027-01-02-counting-visits.md).
// The counting happens in a hidden page of the host's own site, so no analytics code runs in the app and
// nothing of a household can reach it: this file tells that page which screen is open, by its route's
// pattern and never its address, and the name of an action that worked, never its input.
import type { AnyRouter } from "@tanstack/react-router"
import type { Runner } from "@/actions"
import type { BillingLinks } from "@/backend"
import { agentAt } from "@/lib/agent-sites"

/** What the app tells the page. */
export type Told =
	| { saw: string; from?: string }
	| { did: string; agent?: string }
	| { bought: "plus" | "pack" }
	| { answer: "yes" | "no" }

export interface VisitsDeps {
	/** The hidden page's address. */
	page: string
	router: AnyRouter
	runner: Runner
	billing?: BillingLinks
}

/** Steps and sections have names worth counting by; every other part of an address stays a pattern. */
const NAMED = ["step", "section"]

export function screenOf({ state }: AnyRouter): string {
	const match = state.matches.at(-1)
	const pattern = String(match?.fullPath ?? "/").replace(/(.)\/$/, "$1")
	const params: Record<string, string> = match?.params ?? {}
	return pattern.replace(/\$(\w+)/g, (whole, name) =>
		NAMED.includes(name) ? (params[name] ?? whole) : whole,
	)
}

function hostOf(address: unknown) {
	try {
		return new URL(String(address)).hostname
	} catch {
		return undefined
	}
}

/** Which agent Buna knows was let in, judged as the approval page judges it (connecting-app.ts). */
function agentIn(input: unknown) {
	const { redirectUri, clientId } = (input ?? {}) as Record<string, unknown>
	return (agentAt(hostOf(redirectUri)) ?? agentAt(hostOf(clientId), true))?.mark
}

export function countVisits({ page, router, runner, billing }: VisitsDeps): void {
	const { origin } = new URL(page)
	const frame = document.createElement("iframe")
	frame.src = page
	frame.hidden = true
	frame.title = "Counting visits"
	/** Undefined until the page has answered: what is told meanwhile waits for it, up to a point. */
	let answer: string | undefined
	let waiting: Told[] = []

	const tell = (told: Told) => {
		if (answer === undefined) waiting = [...waiting, told].slice(0, 50)
		else if (answer !== "no") frame.contentWindow?.postMessage(told, origin)
	}

	const signingIn = () => router.state.location.pathname === "/sign-in"
	let question: Promise<() => void> | undefined
	/** Asks on the sign-in page, once a visit, and takes the question away with the page. */
	const ask = () => {
		if (!signingIn()) return void question?.then((close) => close())
		if (question || answer !== "ask") return
		question = import("@/shell/VisitsQuestion").then(
			({ askToCount }) => {
				if (!signingIn()) return () => {}
				return askToCount({
					about: `${origin}/privacy#visits`,
					onAnswer(said) {
						tell({ answer: said })
						answer = said
					},
				})
			},
			() => () => {},
		)
	}

	const arrived = () => {
		tell({ saw: screenOf(router), ...(document.referrer ? { from: document.referrer } : {}) })
		const { pathname, search } = router.state.location
		const { checkout } = search as { checkout?: unknown }
		if (pathname === "/settings/plan" && checkout === "success") tell({ bought: "plus" })
		if (pathname === "/settings/plan" && checkout === "pack_success") tell({ bought: "pack" })
		ask()
	}

	window.addEventListener("message", ({ source, origin: from, data }) => {
		if (source !== frame.contentWindow || from !== origin || answer !== undefined) return
		answer = String((data as { visits?: unknown } | null)?.visits)
		for (const told of waiting) tell(told)
		waiting = []
		ask()
	})
	runner.onDone = (name, input) => {
		const agent = name === "allow_app" ? agentIn(input) : undefined
		tell({ did: name, ...(agent ? { agent } : {}) })
	}
	if (billing) {
		const open = billing.open.bind(billing)
		billing.open = async (request, signal) => {
			const link = await open(request, signal)
			if (link.ok && request.kind !== "portal") tell({ did: "open_checkout" })
			return link
		}
	}
	router.subscribe("onResolved", arrived)
	// Idle is also what it is before its first page.
	if (router.state.resolvedLocation && router.state.status === "idle") arrived()
	document.body.append(frame)
}

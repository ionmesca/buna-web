// The billing links seam (ADR 0004): where a plan owner goes to pay or to manage what they pay for.
// One POST to `{site}/api/v1/billing/checkout` (Cloud Plus, or a credit pack) or `/portal`, with the
// bearer; the answer is `{ url }` on the payment provider. The route, not a Convex function, starts
// checkout because it can read the buyer's address, which sets the currency and tax they see.
// Nothing is bought here: the page leaves for that address, and the provider's webhook changes the
// plan. The backend picks where the person comes back to (/settings/plan?checkout=...).

export type BillingLinkRequest =
	| { kind: "plus" }
	| { kind: "pack"; pack: "small" | "large" }
	| { kind: "portal" }

export type BillingLinkTrouble = "signed_out" | "not_available" | "unavailable"

export type BillingLink = { ok: true; url: string } | { ok: false; trouble: BillingLinkTrouble }

export interface BillingLinks {
	open(request: BillingLinkRequest, signal?: AbortSignal): Promise<BillingLink>
}

/** Only the payment provider, or this app itself (the demo), may receive the person. */
export function billingUrlOk(raw: string, appOrigin: string): boolean {
	try {
		const url = new URL(raw)
		if (url.origin === appOrigin) return true
		return (
			url.protocol === "https:" &&
			(url.hostname === "polar.sh" || url.hostname.endsWith(".polar.sh"))
		)
	} catch {
		return false
	}
}

function bodyFor(request: BillingLinkRequest): Record<string, string> {
	if (request.kind === "plus") return { interval: "month" }
	if (request.kind === "pack") return { pack: request.pack }
	return {}
}

function troubleOf(status: number): BillingLinkTrouble {
	if (status === 401) return "signed_out"
	if (status === 403 || status === 409) return "not_available"
	return "unavailable"
}

export function createBillingLinks(options: {
	siteUrl: string
	getToken: () => Promise<string | null>
	appOrigin?: string
	fetch?: typeof fetch
}): BillingLinks {
	const base = options.siteUrl.replace(/\/+$/, "")
	const send = options.fetch ?? ((input, init) => fetch(input, init))
	return {
		async open(request, signal) {
			const token = await options.getToken()
			if (!token) return { ok: false, trouble: "signed_out" }
			const path = request.kind === "portal" ? "portal" : "checkout"
			let response: Response
			try {
				response = await send(`${base}/api/v1/billing/${path}`, {
					method: "POST",
					headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
					body: JSON.stringify(bodyFor(request)),
					signal,
				})
			} catch {
				return { ok: false, trouble: "unavailable" }
			}
			if (!response.ok) return { ok: false, trouble: troubleOf(response.status) }
			const answer: unknown = await response.json().catch(() => null)
			const url =
				answer && typeof answer === "object" ? (answer as { url?: unknown }).url : undefined
			const origin = options.appOrigin ?? globalThis.location?.origin ?? ""
			if (typeof url !== "string" || !billingUrlOk(url, origin))
				return { ok: false, trouble: "unavailable" }
			return { ok: true, url }
		},
	}
}

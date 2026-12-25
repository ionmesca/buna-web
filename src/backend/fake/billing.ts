// The fake billing links (ADR 0004): no payment provider. Checkout comes straight back to the plan
// page the way the backend sends a buyer back, and in the demo it lands on Cloud Plus (the `plus`
// scene), so the whole round trip can be walked with no money and no network. `failNext` scripts a
// refusal for tests.
import type { BillingLink, BillingLinks, BillingLinkTrouble } from "../billing-links"

export interface FakeBillingLinks extends BillingLinks {
	failNext(trouble: BillingLinkTrouble): void
}

export function createFakeBillingLinks(options: {
	origin: string
	demo?: boolean
}): FakeBillingLinks {
	const failures: BillingLinkTrouble[] = []
	const back = (search: string) =>
		`${options.origin}/settings/plan${search}${options.demo && search ? "&demo=plus" : ""}`
	return {
		failNext(trouble) {
			failures.push(trouble)
		},
		async open(request): Promise<BillingLink> {
			const trouble = failures.shift()
			if (trouble) return { ok: false, trouble }
			if (request.kind === "portal") return { ok: true, url: back("") }
			const outcome = request.kind === "plus" ? "success" : "pack_success"
			return { ok: true, url: back(`?checkout=${outcome}`) }
		},
	}
}

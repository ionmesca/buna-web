// The fake billing links (ADR 0004): no payment provider. Checkout comes straight back to the plan
// page the way the backend sends a buyer back; in the demo Cloud Plus lands there a moment later
// (./demo.ts), so the whole round trip can be walked with no money and no network. `failNext`
// scripts a refusal for tests.
import type { BillingLink, BillingLinks, BillingLinkTrouble } from "../billing-links"

export interface FakeBillingLinks extends BillingLinks {
	failNext(trouble: BillingLinkTrouble): void
}

export function createFakeBillingLinks(options: { origin: string }): FakeBillingLinks {
	const failures: BillingLinkTrouble[] = []
	const back = (search: string) => `${options.origin}/settings/plan${search}`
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

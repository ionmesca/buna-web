// Leaving for the payment provider: the step before Cloud Plus checkout (the final, tax-inclusive
// price, the household line and the renewal date, said before anyone hands over a card) and the
// hook that asks the backend for the provider's address and goes there. Nothing is bought on this
// page; the provider's webhook changes the plan, and the backend sends the person back to Plan.
import { useEffect, useState } from "react"
import type { BillingLinkRequest } from "@/backend"
import { ERROR_COPY } from "@/backend/errors"
import { Button } from "@/design-system/primitives/button"
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/design-system/primitives/dialog"
import { useBillingLinks } from "../data"
import { type Money, preCheckout } from "../plan"

/** Opens checkout or the subscription page; stays pending while the page leaves. */
export function useOpenBilling() {
	const links = useBillingLinks()
	const [state, setState] = useState<"idle" | "pending" | "failed">("idle")
	// Back from the provider, a browser may restore this page as it was left: pending. Start over.
	useEffect(() => {
		const restored = (event: PageTransitionEvent) => {
			if (event.persisted) setState("idle")
		}
		window.addEventListener("pageshow", restored)
		return () => window.removeEventListener("pageshow", restored)
	}, [])
	const open = async (request: BillingLinkRequest) => {
		if (!links || state === "pending") return
		setState("pending")
		try {
			const link = await links.open(request)
			if (link.ok) window.location.assign(link.url)
			else setState("failed")
		} catch {
			setState("failed")
		}
	}
	return {
		available: links !== null,
		open,
		reset: () => setState("idle"),
		pending: state === "pending",
		failure: state === "failed" ? ERROR_COPY.generic : null,
	}
}

export function PreCheckoutDialog({
	open,
	onOpenChange,
	money,
	now,
}: {
	open: boolean
	onOpenChange(open: boolean): void
	money: Money
	now: number
}) {
	const billing = useOpenBilling()
	const copy = preCheckout(money, now)
	const change = (next: boolean) => {
		if (next) billing.reset()
		onOpenChange(next)
	}
	return (
		<Dialog open={open} onOpenChange={change}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{copy.title}</DialogTitle>
					<DialogDescription render={<ul />} className="flex flex-col gap-xs">
						<li className="tabular text-body text-label-primary">{copy.price}</li>
						{copy.lines.map((line) => (
							<li key={line}>{line}</li>
						))}
					</DialogDescription>
				</DialogHeader>
				{billing.failure ? (
					<p role="alert" className="text-subtitle text-error-ink">
						{billing.failure}
					</p>
				) : null}
				<DialogFooter>
					<Button variant="quiet" onClick={() => change(false)} disabled={billing.pending}>
						{copy.cancel}
					</Button>
					<Button
						variant="affirmative"
						onClick={() => void billing.open({ kind: "plus" })}
						disabled={billing.pending}
					>
						{copy.confirm}
					</Button>
				</DialogFooter>
				<p className="text-center text-footnote text-label-secondary">{copy.poweredBy}</p>
			</DialogContent>
		</Dialog>
	)
}

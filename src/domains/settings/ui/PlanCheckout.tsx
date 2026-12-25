// Leaving for the payment provider: the step before Cloud Plus checkout (the final, tax-inclusive
// price, the household line and the renewal date, said before anyone hands over a card) and the
// hook that asks the backend for the provider's address and goes there. Nothing is bought on this
// page; the provider's webhook changes the plan, and the backend sends the person back to Plan.
import { useState } from "react"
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
	const open = async (request: BillingLinkRequest) => {
		if (!links || state === "pending") return
		setState("pending")
		const link = await links.open(request)
		if (link.ok) window.location.assign(link.url)
		else setState("failed")
	}
	return {
		available: links !== null,
		open,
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
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle className="flex items-baseline justify-between gap-md">
						<span>{copy.title}</span>
						<span className="tabular text-body text-label-primary">{copy.price}</span>
					</DialogTitle>
					<DialogDescription render={<ul />} className="flex flex-col gap-xs">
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
					<Button variant="quiet" onClick={() => onOpenChange(false)} disabled={billing.pending}>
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

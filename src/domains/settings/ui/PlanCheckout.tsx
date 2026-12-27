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
import { type Money, PLUS_GIVES, preCheckout } from "../plan"
import { ToppedCake, useCakeAhead, useRoomForCake } from "./ToppedCake"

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

/** What the plan gives a month, as three figures side by side: the number leads, its word under it. */
function Gives() {
	return (
		<ul className="my-sm flex justify-between gap-md border-divider border-y-(length:--hairline) py-md">
			{PLUS_GIVES.map(({ amount, what }) => (
				<li key={what} className="flex flex-col">
					<span className="tabular text-heading text-label-primary">{amount}</span>
					<span className="text-footnote text-label-secondary">{what}</span>
				</li>
			))}
		</ul>
	)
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
	const [broken, setBroken] = useState(false)
	const room = useRoomForCake()
	useCakeAhead()
	const change = (next: boolean) => {
		if (next) billing.reset()
		onOpenChange(next)
	}
	return (
		<Dialog open={open} onOpenChange={change}>
			<DialogContent>
				<DialogHeader
					picture={broken || !room ? undefined : <ToppedCake onBroken={() => setBroken(true)} />}
				>
					<div className="flex items-baseline justify-between gap-md">
						<DialogTitle className="text-title">{copy.title}</DialogTitle>
						<span className="tabular text-title text-label-primary">{copy.price}</span>
					</div>
					<div className="flex items-baseline justify-between gap-xl">
						<DialogDescription className="min-w-0 flex-1">{copy.covers}</DialogDescription>
						<span className="max-w-[55%] text-right text-subtitle text-label-secondary">
							{copy.per}
						</span>
					</div>
				</DialogHeader>
				<Gives />
				{billing.failure ? (
					<p role="alert" className="text-subtitle text-error-ink">
						{billing.failure}
					</p>
				) : null}
				<DialogFooter className="desktop:flex-col desktop:items-stretch">
					<Button
						variant="affirmative"
						size="block"
						className="desktop:w-full"
						onClick={() => void billing.open({ kind: "plus" })}
						disabled={billing.pending}
					>
						{copy.confirm}
					</Button>
					<div className="pt-xs text-center text-footnote text-label-secondary">
						{copy.terms.map((term) => (
							<p key={term}>{term}</p>
						))}
					</div>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	)
}

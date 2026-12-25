// The Plan page opened from a limit (/settings/plan?limit=): what ran out, when it comes back, and
// for the plan owner what would help now (Cloud Plus through the step before checkout, or a pack
// straight to checkout), with "Not now" always beside them. Everyone else reads the same words
// with no buttons: the allowance is shared, the money is the owner's. Packs are sold only here.
import { useState } from "react"
import { Button, buttonVariants } from "@/design-system/primitives/button"
import { type Limit, limitNotice } from "../limits"
import type { Money, PlanStatus } from "../plan"
import { PreCheckoutDialog, useOpenBilling } from "./PlanCheckout"
import { ActionLink } from "./parts"

export function PlanLimit({
	limit,
	status,
	money,
}: {
	limit: Limit
	status: PlanStatus
	money: Money
}) {
	const notice = limitNotice(limit, status, money)
	const billing = useOpenBilling()
	const [asking, setAsking] = useState(false)
	if (!notice) return null
	const options = status.canCheckout && billing.available ? notice.options : []
	return (
		<section
			aria-labelledby="plan-limit-title"
			className="flex flex-col items-start gap-md rounded-card bg-card p-lg shadow-[var(--shadow-hairline),var(--shadow-top-light)]"
		>
			<div className="flex flex-col gap-xs">
				<h3 id="plan-limit-title" className="text-row-title text-label-primary">
					{notice.title}
				</h3>
				<p className="text-subtitle text-label-secondary text-pretty">{notice.body}</p>
			</div>
			{/* A pack's label is long: on a phone the choices stack, each as wide as the card. */}
			<div className="flex w-full flex-col items-stretch gap-sm desktop:flex-row desktop:flex-wrap desktop:items-center">
				{options.map((option) => (
					<Button
						key={option.label}
						size="sm"
						className="whitespace-normal py-xs"
						disabled={billing.pending}
						onClick={() =>
							option.kind === "plus"
								? setAsking(true)
								: void billing.open({ kind: "pack", pack: option.pack })
						}
					>
						{option.label}
					</Button>
				))}
				<ActionLink
					href="/settings/plan"
					action="open_settings_section"
					input={{ section: "plan" }}
					className={buttonVariants({ size: "sm", variant: "quiet" })}
				>
					Not now
				</ActionLink>
			</div>
			{billing.failure ? (
				<p role="alert" className="text-footnote text-error-ink">
					{billing.failure}
				</p>
			) : null}
			{options.length > 0 && notice.footnote ? (
				<p className="text-footnote text-label-secondary">{notice.footnote}</p>
			) : null}
			<PreCheckoutDialog open={asking} onOpenChange={setAsking} money={money} now={Date.now()} />
		</section>
	)
}

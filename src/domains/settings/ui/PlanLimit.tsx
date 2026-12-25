// The Plan page opened from a limit (/settings/plan?limit=): what ran out, when it comes back, and
// for the plan owner what would help now (Cloud Plus through the step before checkout, or a pack
// straight to checkout), with "Not now" always beside them. Everyone else reads the same words
// with no buttons: the allowance is shared, the money is the owner's. Packs are sold only here.
import { useState } from "react"
import { Callout, calloutAction, calloutDismiss } from "@/design-system/components/Callout"
import { type Limit, limitNotice } from "../limits"
import { keepPackBalance } from "../pack-balance"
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
		<>
			<Callout
				titleId="plan-limit-title"
				title={notice.title}
				actions={
					<>
						{options.map((option) => (
							<button
								type="button"
								key={option.label}
								className={calloutAction()}
								disabled={billing.pending}
								onClick={() => {
									if (option.kind === "plus") return setAsking(true)
									keepPackBalance(status)
									void billing.open({ kind: "pack", pack: option.pack })
								}}
							>
								{option.label}
							</button>
						))}
						<ActionLink
							href="/settings/plan"
							action="open_settings_section"
							input={{ section: "plan" }}
							className={calloutDismiss}
						>
							Not now
						</ActionLink>
					</>
				}
				footnote={
					billing.failure || (options.length > 0 && notice.footnote) ? (
						<>
							{billing.failure ? (
								<p role="alert" className="text-error-ink">
									{billing.failure}
								</p>
							) : null}
							{options.length > 0 && notice.footnote ? <p>{notice.footnote}</p> : null}
						</>
					) : undefined
				}
			>
				{notice.body}
			</Callout>
			<PreCheckoutDialog open={asking} onOpenChange={setAsking} money={money} now={Date.now()} />
		</>
	)
}

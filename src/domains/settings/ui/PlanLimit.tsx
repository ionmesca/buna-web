// The Plan page opened from a limit (/settings/plan?limit=): what ran out, when it comes back, and
// for the plan owner what would help now (Cloud Plus through the step before checkout, or a pack
// straight to checkout), with "Not now" always beside them. Everyone else reads the same words
// with no buttons: the allowance is shared, the money is the owner's. Packs are sold only here.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Callout, calloutDismiss } from "@/design-system/components/Callout"
import { type Limit, limitNotice } from "../limits"
import { keepPackBalance } from "../pack-balance"
import type { Money, PlanStatus } from "../plan"
import { PreCheckoutDialog, useOpenBilling } from "./PlanCheckout"
import { PlanOffer } from "./PlanOffer"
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
	const notNow = (
		<ActionLink
			href="/settings/plan"
			action="open_settings_section"
			input={{ section: "plan" }}
			className={cn(calloutDismiss, options.length > 0 && "-mr-md")}
		>
			Not now
		</ActionLink>
	)
	return (
		<>
			<Callout
				titleId="plan-limit-title"
				title={notice.title}
				lead
				actions={
					options.length > 0 ? (
						<div className="flex w-full flex-col gap-sm">
							{options.map((option) => (
								<PlanOffer
									key={option.what}
									option={option}
									disabled={billing.pending}
									onChoose={() => {
										if (option.kind === "plus") return setAsking(true)
										keepPackBalance(status)
										void billing.open({ kind: "pack", pack: option.pack })
									}}
								/>
							))}
							{billing.failure ? (
								<p role="alert" className="text-footnote text-error-ink">
									{billing.failure}
								</p>
							) : null}
							<div className="flex min-h-(--touch-target) items-center justify-between gap-md desktop:min-h-8">
								<p className="text-footnote text-label-secondary text-pretty">{notice.footnote}</p>
								{notNow}
							</div>
						</div>
					) : (
						notNow
					)
				}
			>
				{options.length > 0 ? notice.body : notice.alone}
			</Callout>
			{options.some((option) => option.kind === "plus") ? (
				<PreCheckoutDialog open={asking} onOpenChange={setAsking} money={money} now={Date.now()} />
			) : null}
		</>
	)
}

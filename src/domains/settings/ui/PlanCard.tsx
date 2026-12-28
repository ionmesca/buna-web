// The household's plan as one card: its cake stand (PlanCake), its name, price and renewal, and the
// plan owner's one control: Get Cloud Plus (through the step before checkout) or Manage subscription.
// Back from checkout the card says so itself: it waits until the provider has told us, then the plan,
// the cake and the words change together, live, in the places they already have.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { calloutAction } from "@/design-system/components/Callout"
import { Button } from "@/design-system/primitives/button"
import { monthEaten } from "../limits"
import {
	CHECKOUT_LANDING,
	CHECKOUT_RETURN,
	hasLanded,
	type Money,
	type PlanStatus,
	planFacts,
} from "../plan"
import { CAKE_ROOM, PlanCake } from "./PlanCake"
import { PreCheckoutDialog, useOpenBilling } from "./PlanCheckout"
import { ActionLink, ROW_BUTTON } from "./parts"

interface PlanCardProps {
	status: PlanStatus
	money: Money
	/** Back from buying Cloud Plus. */
	bought: boolean
	/** Came back from buying it, also when it is gone again: the cake keeps its pieces to fade out. */
	built: boolean
	/** The limit notice above already offers Cloud Plus, so the row doesn't say it twice. */
	offered: boolean
}

function PlanControl({ status, money, bought, offered }: Omit<PlanCardProps, "built">) {
	const billing = useOpenBilling()
	const [asking, setAsking] = useState(false)
	if (!billing.available) return null
	// Just paid: the plan reads Free until the provider tells the backend. Never offer it twice.
	if (status.plan === "cloud_free" && status.canCheckout && !bought)
		return offered ? null : (
			<>
				<Button size="sm" className={ROW_BUTTON} onClick={() => setAsking(true)}>
					Get Cloud Plus
				</Button>
				<PreCheckoutDialog open={asking} onOpenChange={setAsking} money={money} now={Date.now()} />
			</>
		)
	if (!status.canManage) return null
	return (
		<div className="flex flex-col items-start gap-xs">
			<Button
				size="sm"
				className={ROW_BUTTON}
				onClick={() => void billing.open({ kind: "portal" })}
				disabled={billing.pending}
			>
				Manage subscription
			</Button>
			{billing.failure ? (
				<span role="alert" className="text-footnote text-error-ink">
					{billing.failure}
				</span>
			) : null}
		</div>
	)
}

/** Back from checkout: setting up, then done. The room is the longer text's, so the swap is still. */
function BoughtNote({ status }: { status: PlanStatus }) {
	const landed = hasLanded("success", status)
	const copy = (landed ? CHECKOUT_RETURN : CHECKOUT_LANDING).success
	return (
		<div
			role="status"
			className={cn(
				"flex flex-col items-start gap-md rounded-b-card border-divider border-t-(length:--hairline) p-lg transition-[background-color] duration-(--dur-color) ease-out",
				landed ? "bg-success-surface" : "bg-transparent",
			)}
		>
			<div className="flex min-h-[5.375rem] flex-col gap-xs desktop:min-h-0">
				<h2 className={cn("text-row-title", landed ? "text-success-ink" : "text-label-primary")}>
					{copy.title}
				</h2>
				<p className="text-subtitle text-label-primary text-pretty">{copy.body}</p>
			</div>
			<ActionLink
				href="/plan"
				action="go_plan"
				className={cn(calloutAction(landed ? "success" : "plain"), "w-full desktop:w-auto")}
			>
				Back to Buna
			</ActionLink>
		</div>
	)
}

export function PlanCard(props: PlanCardProps) {
	const { status, money, bought, built } = props
	const facts = planFacts(status, money, Date.now())
	const plus = status.plan === "cloud_plus"
	const [pictured, setPictured] = useState(true)
	return (
		<section
			aria-label="Plan"
			className={cn("flex flex-col", pictured && (plus || bought) && CAKE_ROOM)}
		>
			<div className="card-surface flex flex-col">
				<div className={cn("@container relative", pictured && "min-h-40", bought && "min-h-48")}>
					{pictured ? (
						<PlanCake
							plus={plus}
							eaten={monthEaten(status)}
							build={built}
							onBroken={() => setPictured(false)}
						/>
					) : null}
					<div className="relative flex flex-col items-start gap-md p-lg">
						<div className="flex flex-col gap-xs">
							<h2 className="text-heading text-label-primary">{facts.name}</h2>
							<div className="text-subtitle text-label-secondary">
								{facts.lines.map((line) => (
									<p key={line}>{line}</p>
								))}
							</div>
						</div>
						<PlanControl {...props} />
					</div>
				</div>
				{bought ? <BoughtNote status={status} /> : null}
			</div>
			<p className="px-xs pt-sm text-footnote text-label-secondary text-pretty">
				One plan covers everyone in your household.
			</p>
		</section>
	)
}

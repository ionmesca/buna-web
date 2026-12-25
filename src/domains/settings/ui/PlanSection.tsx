// Settings › Plan (native BillingScreen; July upgrade-surfaces decision): a console, not a shop.
// The plan with its price and renewal, this month's meters, what is left as two buckets, and the
// plan owner's one control: Get Cloud Plus (through the step before checkout) or Manage
// subscription. Everyone in the household sees the meters, because the allowance is shared; only
// the owner sees the control. No pack is sold here: packs are offered where something ran out.
// Back from checkout, the note waits with the person until the provider has told us, then says it
// worked: the note, the plan row and the meters change together, live.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Callout, calloutAction } from "@/design-system/components/Callout"
import { Button } from "@/design-system/primitives/button"
import { usePlan } from "../data"
import { capReached, type Limit } from "../limits"
import { keptPackBalance } from "../pack-balance"
import {
	BALANCE_FOOTNOTE,
	balanceBuckets,
	CHECKOUT_LANDING,
	CHECKOUT_RETURN,
	type CheckoutOutcome,
	hasLanded,
	moneyFor,
	type PlanStatus,
	planFacts,
	type UsageRow,
	usageRows,
} from "../plan"
import { PreCheckoutDialog, useOpenBilling } from "./PlanCheckout"
import { PlanLimit } from "./PlanLimit"
import { ActionLink, ControlRow, Group, Row } from "./parts"
import { Loaded } from "./states"

const money = () => moneyFor(Intl.DateTimeFormat().resolvedOptions().timeZone)

/** `offered`: the limit notice above already offers Cloud Plus, so the row doesn't say it twice. */
function PlanControl({
	status,
	paid,
	offered,
}: {
	status: PlanStatus
	paid: boolean
	offered: boolean
}) {
	const billing = useOpenBilling()
	const [asking, setAsking] = useState(false)
	if (!billing.available) return null
	// Just paid: the plan reads Free until the provider tells the backend. Never offer it twice.
	if (status.plan === "cloud_free" && status.canCheckout && !paid)
		return offered ? null : (
			<>
				<Button size="sm" onClick={() => setAsking(true)}>
					Get Cloud Plus
				</Button>
				<PreCheckoutDialog
					open={asking}
					onOpenChange={setAsking}
					money={money()}
					now={Date.now()}
				/>
			</>
		)
	if (!status.canManage) return null
	return (
		<div className="flex flex-col items-start gap-xs desktop:items-end">
			<Button
				size="sm"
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

function Meter({ row }: { row: Extract<UsageRow, { kind: "meter" }> }) {
	return (
		<div className="flex flex-col gap-sm px-lg py-md">
			<div className="flex items-baseline justify-between gap-md">
				<span className="text-body text-label-primary">{row.label}</span>
				<span
					className={cn(
						"tabular text-subtitle",
						row.near ? "text-warning-ink" : "text-label-secondary",
					)}
				>
					{row.value}
				</span>
			</div>
			{/* The words above say it all; the bar is decoration. Honey, never red: a month, not a fault. */}
			<div aria-hidden="true" className="h-1.5 overflow-hidden rounded-capsule bg-muted">
				<div
					className={cn(
						"h-full rounded-capsule transition-[translate,background-color] duration-(--dur-spring-progress) ease-(--ease-progress) motion-reduce:transition-none",
						row.near ? "bg-status-warning" : "bg-label-secondary/50",
					)}
					// Slid, not resized: a plan that grows lets the bar fall back without a layout.
					style={{ translate: `${row.percent - 100}% 0` }}
				/>
			</div>
		</div>
	)
}

function Console({
	status,
	paid,
	offered,
}: {
	status: PlanStatus
	paid: boolean
	offered: boolean
}) {
	const facts = planFacts(status, money(), Date.now())
	const buckets = balanceBuckets(status)
	return (
		<>
			<Group label="Plan" footer="One plan covers everyone in your household.">
				<ControlRow
					title={facts.name}
					detail={
						<>
							<span className="block">{facts.price}</span>
							{facts.renewal ? <span className="block">{facts.renewal}</span> : null}
						</>
					}
					control={<PlanControl status={status} paid={paid} offered={offered} />}
				/>
			</Group>
			<Group label="This month">
				{usageRows(status).map((row) =>
					row.kind === "meter" ? (
						<Meter key={row.id} row={row} />
					) : (
						<Row key={row.id} title={row.label} value={row.value} />
					),
				)}
			</Group>
			{buckets.length > 0 ? (
				<Group label="What's left" footer={BALANCE_FOOTNOTE}>
					{buckets.map((bucket) => (
						<Row
							key={bucket.id}
							title={bucket.label}
							detail={bucket.note}
							value={
								<span className="flex flex-col items-end text-label-primary">
									{bucket.amounts.map((amount) => (
										<span key={amount}>{amount}</span>
									))}
								</span>
							}
						/>
					))}
				</Group>
			) : null}
		</>
	)
}

function CheckoutReturn({ outcome, status }: { outcome: CheckoutOutcome; status: PlanStatus }) {
	const landed = hasLanded(outcome, status, keptPackBalance())
	const copy = (landed ? CHECKOUT_RETURN : CHECKOUT_LANDING)[outcome]
	const tone = landed ? "success" : "plain"
	return (
		<Callout
			tone={tone}
			role="status"
			title={copy.title}
			picture={landed && outcome === "success" ? "pavlova" : undefined}
			actions={
				<ActionLink href="/plan" action="go_plan" className={calloutAction(tone)}>
					Back to Buna
				</ActionLink>
			}
		>
			{copy.body}
		</Callout>
	)
}

export function PlanSection({ checkout, limit }: { checkout?: CheckoutOutcome; limit?: Limit }) {
	const plan = usePlan()
	return (
		<Loaded value={plan} rows={4}>
			{(status) =>
				status ? (
					<>
						{checkout ? (
							<CheckoutReturn outcome={checkout} status={status} />
						) : limit ? (
							<PlanLimit limit={limit} status={status} money={money()} />
						) : null}
						<Console
							status={status}
							paid={checkout === "success"}
							offered={!checkout && limit !== undefined && capReached(limit, status) !== null}
						/>
					</>
				) : null
			}
		</Loaded>
	)
}

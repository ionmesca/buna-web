// Settings › Plan (native BillingScreen; July upgrade-surfaces decision): a console, not a shop.
// The plan on its card, then this month's meters with any pack credits under them, then the library
// against what the plan holds. Everyone in the
// household sees the meters, because the allowance is shared; only the plan's owner sees a control.
// The pack isn't sold here: it is offered where messages ran out.
import { useState } from "react"
import { useScreenContext } from "@/context"
import { cn } from "@/design-system/cn"
import { Callout, calloutAction } from "@/design-system/components/Callout"
import { SETTINGS_CONTEXT_KEY } from "../actions/confirm-copy"
import { usePlan } from "../data"
import { capReached, type Limit } from "../limits"
import { keptPackBalance } from "../pack-balance"
import {
	CHECKOUT_LANDING,
	CHECKOUT_RETURN,
	type CheckoutOutcome,
	hasLanded,
	moneyFor,
	monthFootnote,
	type PlanStatus,
	packCredits,
	recipesRow,
	type UsageRow,
	usageRows,
} from "../plan"
import { useSignedInPerson } from "../status"
import { PlanCard } from "./PlanCard"
import { PlanLimit } from "./PlanLimit"
import { Purchases } from "./Purchases"
import { ActionLink, Group, Row } from "./parts"
import { Loaded } from "./states"

const money = () => moneyFor(Intl.DateTimeFormat().resolvedOptions().timeZone)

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

function Month({ status }: { status: PlanStatus }) {
	const pack = packCredits(status)
	return (
		<Group label="This month" footer={monthFootnote(status)}>
			{usageRows(status).map((row) =>
				row.kind === "meter" ? (
					<Meter key={row.id} row={row} />
				) : (
					<Row key={row.id} title={row.label} value={row.value} />
				),
			)}
			{pack ? (
				<Row
					title={pack.label}
					detail={pack.note}
					value={<span className="text-label-primary">{pack.amount}</span>}
				/>
			) : null}
		</Group>
	)
}

/** Apart from the month: it doesn't reset. */
function Library({ status }: { status: PlanStatus }) {
	const row = recipesRow(status)
	return row?.kind === "meter" ? (
		<Group label="Library">
			<Meter row={row} />
		</Group>
	) : null
}

/** Back from buying a pack: the note waits until the credits have landed, then says so. */
function PackReturn({ status }: { status: PlanStatus }) {
	const landed = hasLanded("pack_success", status, keptPackBalance())
	const copy = (landed ? CHECKOUT_RETURN : CHECKOUT_LANDING).pack_success
	const tone = landed ? "success" : "plain"
	return (
		<Callout
			tone={tone}
			role="status"
			title={copy.title}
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

/** What the page's address says was just bought, until it has landed and gone again (withdrawn from,
 *  or used up): then it is not on its way any more. */
function useJustBought(outcome: CheckoutOutcome | undefined, status: PlanStatus | null) {
	const [landed, setLanded] = useState(false)
	const here = Boolean(outcome && status && hasLanded(outcome, status, keptPackBalance()))
	if (here && !landed) setLanded(true)
	return landed && status && !here ? undefined : outcome
}

export function PlanSection({
	checkout: returned,
	limit,
}: {
	checkout?: CheckoutOutcome
	limit?: Limit
}) {
	const plan = usePlan()
	const checkout = useJustBought(returned, plan.status === "ready" ? plan.data : null)
	const { email } = useSignedInPerson()
	// The withdrawal dialog names the address its confirmation goes to.
	useScreenContext(SETTINGS_CONTEXT_KEY, "orient", { section: "plan", ...(email ? { email } : {}) })
	return (
		<Loaded value={plan} rows={4}>
			{(status) =>
				status ? (
					<>
						{checkout === "pack_success" ? (
							<PackReturn status={status} />
						) : limit && !checkout ? (
							<PlanLimit limit={limit} status={status} money={money()} />
						) : null}
						<PlanCard
							status={status}
							money={money()}
							bought={checkout === "success"}
							built={returned === "success"}
							offered={!checkout && limit !== undefined && capReached(limit, status) !== null}
						/>
						<Month status={status} />
						<Library status={status} />
						<Purchases status={status} />
					</>
				) : null
			}
		</Loaded>
	)
}

// "Next 3 days" (PLAN 1.7a): what the instance has decides the screen. Recipes or catalog dinners:
// the first plan's cards, each kept until left out, and "Plan my meals" adds the kept ones one by
// one. Nothing fits what the table keeps off: say so, and offer to bring recipes. Nothing at all:
// "Bring a few recipes". Loading shows a skeleton only after the grace; a failed read or ask shows
// the reason and Retry.
import { useState } from "react"
import { SkeletonGate, SkeletonRow } from "@/design-system/components/Skeleton"
import { Icon } from "@/design-system/icons/Icon"
import { type KeepOffPick, keepOffLines } from "../allergens"
import { firstPlanWindow } from "../rules"
import { BringStep } from "./BringStep"
import { FirstPlanCards } from "./FirstPlanCards"
import { Frame, PrimaryButton, SecondaryButton } from "./Frame"
import { cardStatus } from "./plan-ui"
import { type FirstPlanInput, useFirstPlan } from "./use-first-plan"

export interface PlanStepProps extends FirstPlanInput {
	onLeftOut: (ids: string[]) => void
	onBack: () => void
	onSkip: () => void
	skipping?: boolean
	/** Every kept card is planned: on to the list. */
	onPlanned: () => void
	/** Straight to Plan (nothing fits, or the person is done). */
	onFinish: () => void
	onChat: () => void
	onReview: (jobId: string) => void
}

function KeepLines({ picks }: { picks: KeepOffPick[] }) {
	const lines = keepOffLines(picks)
	if (lines.length === 0) return null
	return (
		<ul aria-label="Kept off" className="-mt-sm mb-lg flex flex-col gap-xs">
			{lines.map((line) => (
				<li key={line} className="flex items-start gap-xs text-subtitle text-label-secondary">
					<Icon name="removeCircle" size="xs" className="mt-0.5 shrink-0" />
					{line}
				</li>
			))}
		</ul>
	)
}

function Problem({ message, onRetry }: { message: string; onRetry: () => void }) {
	return (
		<div role="alert" className="flex flex-col items-start gap-md">
			<p className="text-body text-label-primary">{message}</p>
			<SecondaryButton className="w-auto bg-muted px-lg text-label-primary" onClick={onRetry}>
				Retry
			</SecondaryButton>
		</div>
	)
}

const SKELETON = (
	<div className="flex flex-col gap-md">
		<SkeletonRow />
		<SkeletonRow />
		<SkeletonRow />
	</div>
)

/** The step's one filled button: Plan my meals (Continue once all are in), or Bring a few recipes
 * when nothing fits. A failed plan says why above it. */
function PlanPrimary({
	flow,
	onPlanned,
	onBring,
}: {
	flow: ReturnType<typeof useFirstPlan>
	onPlanned: () => void
	onBring: () => void
}) {
	const { move, cards, pending } = flow
	const allPlanned = cards.length > 0 && pending.length === 0
	return (
		<>
			{flow.planError ? (
				<p role="alert" className="pb-sm text-center text-body text-error-ink">
					{flow.planError}
				</p>
			) : null}
			{move?.kind === "cards" ? (
				<PrimaryButton
					disabled={flow.planning}
					aria-busy={flow.planning || undefined}
					onClick={async () => {
						if (allPlanned || (await flow.planThese(pending))) onPlanned()
					}}
				>
					{allPlanned ? "Continue" : "Plan my meals"}
				</PrimaryButton>
			) : move?.kind === "none_fit" ? (
				<PrimaryButton onClick={onBring}>Bring a few recipes</PrimaryButton>
			) : null}
		</>
	)
}

/** Why "Bring a few recipes" is up: nothing to plan from, or the person chose it after nothing
 * fit. Once up it stays until they ask for the plan: a recipe saved meanwhile changes the move
 * (bring becomes none_fit) and must not swap the screen out from under them. */
type Bringing = null | "needed" | "chosen"

export function PlanStep(props: PlanStepProps) {
	const flow = useFirstPlan(props)
	const [bringing, setBringing] = useState<Bringing>(null)
	const [retrying, setRetrying] = useState<string | null>(null)
	const { move, cards } = flow
	const leftOut = props.leftOut
	if (move?.kind === "bring" && bringing === null) setBringing("needed")
	if (move?.kind === "bring" || bringing)
		return (
			<BringStep
				{...props}
				onBack={bringing === "chosen" ? () => setBringing(null) : props.onBack}
				onRecipes={() => {
					setBringing(null)
					props.onAsked(false)
				}}
			/>
		)
	const toggle = (id: string) =>
		props.onLeftOut(leftOut.includes(id) ? leftOut.filter((left) => left !== id) : [...leftOut, id])
	return (
		<Frame
			title="Next 3 days"
			step={{ at: 2, of: 3 }}
			onBack={props.onBack}
			onSkip={props.onSkip}
			skipping={props.skipping}
			primary={
				<PlanPrimary
					flow={flow}
					onPlanned={props.onPlanned}
					onBring={() => setBringing("chosen")}
				/>
			}
			secondary={
				move?.kind === "none_fit" ? (
					<SecondaryButton onClick={props.onFinish}>See my plan</SecondaryButton>
				) : null
			}
		>
			<KeepLines picks={props.picks} />
			{flow.ready.status === "error" ? (
				<Problem message="Couldn’t load your first plan." onRetry={flow.ready.retry} />
			) : flow.askError ? (
				<Problem message={flow.askError} onRetry={flow.retryAsk} />
			) : move?.kind === "none_fit" ? (
				<p className="text-body text-label-primary">
					Nothing here fits what the table keeps off yet. Bring a few recipes you love and your
					agent plans from them.
				</p>
			) : (
				<SkeletonGate loading={move === null || move.kind === "suggest"} skeleton={SKELETON}>
					<FirstPlanCards
						cards={cards}
						today={firstPlanWindow(new Date()).fromDate}
						status={(card) => cardStatus(card, leftOut, flow.failed)}
						retrying={retrying}
						onToggle={(card) => toggle(card.id)}
						onRetry={async (card) => {
							setRetrying(card.id)
							await flow.planThese([card.id])
							setRetrying(null)
						}}
					/>
				</SkeletonGate>
			)}
		</Frame>
	)
}

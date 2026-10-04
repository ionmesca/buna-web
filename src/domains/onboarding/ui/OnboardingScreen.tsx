// Onboarding for the signed-in owner: one screen per step, the step in the URL
// (`/onboarding/$step`), what was said kept in the draft, every write through an action. Skip is
// always there and lands on Plan; it writes a skipped answer only when nothing was answered yet,
// so the session gate lets the person go without wiping what the table keeps off.
import { useState } from "react"
import { useRunAction } from "@/actions"
import { useSession } from "@/backend"
import { useOnboardingState } from "../data"
import { type OnboardingStep, readHouse, toSetUpInput } from "../rules"
import { CookingStep, seatName } from "./CookingStep"
import { DraftProvider, type DraftStore, useDraft } from "./draft"
import { picksForTable } from "./keep-off-ui"
import { ListStep } from "./ListStep"
import { PlanStep } from "./PlanStep"
import { TableStep } from "./TableStep"
import { WelcomeStep } from "./WelcomeStep"

/** Where onboarding sends the person outside itself. */
export const ONBOARDING_EXITS = {
	plan: "/plan",
	chat: "/chat",
	imports: "/library/imports",
	invite: "/settings/household",
} as const

export interface OnboardingScreenProps {
	step: OnboardingStep
	/** The router's navigate, given a path. */
	onNavigate: (to: string) => void
	/** Tests and stories pass their own (in memory); the app keeps it in the tab's session. */
	draft?: DraftStore
}

function useSkip(onNavigate: (to: string) => void) {
	const state = useOnboardingState()
	const skip = useRunAction("skip_onboarding")
	const [error, setError] = useState<string | null>(null)
	const run = async () => {
		setError(null)
		const answered = state.status === "ready" && state.data.quickSet !== null
		if (!answered) {
			const result = await skip.run({})
			if (!result.ok) return setError(result.message)
		}
		onNavigate(ONBOARDING_EXITS.plan)
	}
	return { run, pending: skip.pending, error }
}

function useLooksRight(onDone: () => void) {
	const [draft, update] = useDraft()
	const session = useSession()
	const setUp = useRunAction("set_up_household")
	const suggest = useRunAction("suggest_first_meals")
	const [error, setError] = useState<string | null>(null)
	const owner = session.status === "signedIn" ? session.user.name : ""
	const run = async () => {
		setError(null)
		const house = readHouse(draft.text)
		const picks = picksForTable(draft.picks, house.people.map(seatName))
		const input = toSetUpInput(house, owner, picks)
		const saved = await setUp.run(input)
		if (!saved.ok) return setError(saved.message)
		// Always asked, even with nothing to plan from yet: the answer records the table, and an
		// empty one sends the next step to "Bring a few recipes".
		const asked = await suggest.run({ headcount: input.people.length, keepOff: input.keepOff })
		if (!asked.ok) return setError(asked.message)
		update({ picks, asked: true, leftOut: [] })
		onDone()
	}
	return { run, saving: setUp.pending || suggest.pending, error }
}

type Skip = ReturnType<typeof useSkip>

function StepView({
	step,
	onNavigate,
	skip,
}: Omit<OnboardingScreenProps, "draft"> & { skip: Skip }) {
	const [draft, update] = useDraft()
	const go = (to: OnboardingStep) => onNavigate(`/onboarding/${to}`)
	const looksRight = useLooksRight(() => go("plan"))
	const session = useSession()
	const me = session.status === "signedIn" ? session.user.name : undefined
	const house = readHouse(draft.text)
	const skipping = skip.pending
	switch (step) {
		case "welcome":
			return <WelcomeStep onStart={() => go("table")} onSkip={skip.run} skipping={skipping} />
		case "table":
			return (
				<TableStep
					text={draft.text}
					onText={(text) => update({ text })}
					onSend={() => go("cooking")}
					onBack={() => go("welcome")}
					onSkip={skip.run}
					skipping={skipping}
					me={me}
				/>
			)
		case "cooking":
			return (
				<CookingStep
					people={house.people}
					picks={draft.picks}
					onPicks={(picks) => update({ picks })}
					onConfirm={looksRight.run}
					onBack={() => go("table")}
					onSkip={skip.run}
					skipping={skipping}
					me={me}
					saving={looksRight.saving}
					error={looksRight.error}
				/>
			)
		case "plan":
			return (
				<PlanStep
					headcount={house.people.length}
					picks={draft.picks}
					leftOut={draft.leftOut}
					onLeftOut={(leftOut) => update({ leftOut })}
					asked={draft.asked}
					onAsked={(asked) => update({ asked })}
					onBack={() => go("cooking")}
					onSkip={skip.run}
					skipping={skipping}
					onPlanned={() => go("list")}
					onFinish={() => onNavigate(ONBOARDING_EXITS.plan)}
					onChat={() => onNavigate(ONBOARDING_EXITS.chat)}
					onReview={() => onNavigate(ONBOARDING_EXITS.imports)}
				/>
			)
		case "list":
			return (
				<ListStep
					invitee={house.people.find((person) => !person.you)?.name}
					onBack={() => go("plan")}
					onFinish={() => onNavigate(ONBOARDING_EXITS.plan)}
					onInvite={() => onNavigate(ONBOARDING_EXITS.invite)}
				/>
			)
	}
}

function Steps({ step, onNavigate }: Omit<OnboardingScreenProps, "draft">) {
	const skip = useSkip(onNavigate)
	return (
		<>
			{skip.error ? (
				<p
					role="alert"
					className="fixed inset-x-0 top-0 z-10 bg-error-surface px-xl py-sm text-center text-body text-error-ink"
				>
					{skip.error}
				</p>
			) : null}
			<StepView step={step} onNavigate={onNavigate} skip={skip} />
		</>
	)
}

export function OnboardingScreen({ step, onNavigate, draft }: OnboardingScreenProps) {
	return (
		<DraftProvider store={draft}>
			{/* Keyed by step: each step mounts fresh, so its title takes focus on arrival. */}
			<Steps key={step} step={step} onNavigate={onNavigate} />
		</DraftProvider>
	)
}

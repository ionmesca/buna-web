// Onboarding for the signed-in owner: one page per step, the step in the URL (`/onboarding/$step`),
// where they are kept in the draft, every write through an action, the moment something is said. Arriving at a step that can't be
// asked yet, or was answered elsewhere (the agent set the kitchen up from its own chat), leads to the
// right one; from then on only the person moves (AGENTS.md rule 9).
import { useEffect, useState } from "react"
import { type Loadable, useSession } from "@/backend"
import { type Kitchen, useKitchen } from "../data"
import { inFull } from "../people-changes"
import type { OnboardingStep } from "../status"
import { ChangesProvider, useChanges } from "./changes"
import { DraftProvider, type DraftStore, type OnboardingDraft, useDraft } from "./draft"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { PAGES } from "./pages"
import { type Navigate, pathOf, useLeave } from "./use-steps"
import { useWarnOnLeaving } from "./use-warn-on-leaving"

export interface OnboardingScreenProps {
	step: OnboardingStep
	/** The router's navigate, given a path. */
	onNavigate: Navigate
	/** Tests and stories pass their own (in memory); the app keeps it in the tab's session. */
	draft?: DraftStore
}

/** How long a page may stay blank for the kitchen's first answer. */
const GRACE_MS = 1200

const EMPTY_KITCHEN: Kitchen = {
	state: "empty",
	by: null,
	people: [],
	householdCantEat: [],
	householdRules: [],
	likes: [],
	dislikes: [],
	guesses: [],
	notLookedFor: [],
	assumedAllergies: [],
}

/** The pages that say, or save again, what the kitchen knows: without its answer they would be wrong. */
const NEEDS_KITCHEN: ReadonlySet<OnboardingStep> = new Set(["table", "food", "kitchen"])

function useGrace(): boolean {
	const [over, setOver] = useState(false)
	useEffect(() => {
		const timer = setTimeout(() => setOver(true), GRACE_MS)
		return () => clearTimeout(timer)
	}, [])
	return over
}

/** The step that has to come first, when this one can't be asked. */
export function insteadOf(
	step: OnboardingStep,
	draft: Pick<OnboardingDraft, "agent">,
	state: Kitchen["state"],
): OnboardingStep | null {
	const own = draft.agent === "buna"
	if (step === "who") {
		if (draft.agent || state === "empty") return null
		return state === "started" ? "food" : "choose"
	}
	if (step === "connect") return own ? "table" : draft.agent ? null : "who"
	if (step === "table") return draft.agent ? null : "who"
	// Who eats comes before what they can't.
	if (step === "food" && state === "empty") return draft.agent ? "table" : "who"
	// Somebody who eats here hasn't been asked about: an agent added them while the others were saved.
	if (step === "choose" && state === "started") return "food"
	return null
}

/** The kitchen can't be read, and this page is about nothing else. */
function Unread({
	kitchen,
	unsaved,
	onNavigate,
}: {
	kitchen: Extract<Loadable<Kitchen>, { status: "error" }>
	unsaved: string | null
	onNavigate: Navigate
}) {
	const leave = useLeave(onNavigate)
	return (
		<Frame
			title="Your kitchen"
			footer={
				<>
					<Failure>{inFull(unsaved, leave.error) ?? kitchen.error.message}</Failure>
					<MainButton onClick={kitchen.retry}>Retry</MainButton>
					<QuietButton onClick={leave.run} disabled={leave.pending}>
						Skip for now
					</QuietButton>
				</>
			}
		/>
	)
}

const Blank = () => <div className="min-h-dvh bg-background" />

function Steps({ step, onNavigate }: Omit<OnboardingScreenProps, "draft">) {
	const [draft] = useDraft()
	const changes = useChanges()
	const kitchen = useKitchen()
	const late = useGrace()
	/** Decided once: what the agent does while this page is open changes the page, not the step. */
	const [arrived, setArrived] = useState(false)
	const waiting = kitchen.status === "loading" && (NEEDS_KITCHEN.has(step) || !late)
	const data = kitchen.status === "ready" ? kitchen.data : EMPTY_KITCHEN
	const now = changes.on(data)
	const unsaved = changes.failure(kitchen.status === "ready" ? now : null)
	useWarnOnLeaving(changes.pending || unsaved !== null)
	const instead = arrived || waiting ? null : insteadOf(step, draft, data.state)
	if (!arrived && !waiting && !instead) setArrived(true)
	useEffect(() => {
		if (instead) onNavigate(pathOf(instead), { replace: true })
	}, [instead, onNavigate])
	if (instead || waiting) return <Blank />
	if (kitchen.status === "error" && NEEDS_KITCHEN.has(step))
		return <Unread kitchen={kitchen} unsaved={unsaved} onNavigate={onNavigate} />
	const Page = PAGES[step]
	return (
		<Page
			kitchen={now}
			unsaved={unsaved}
			go={(to) => onNavigate(pathOf(to))}
			onNavigate={onNavigate}
		/>
	)
}

export function OnboardingScreen({ step, onNavigate, draft }: OnboardingScreenProps) {
	const session = useSession()
	return (
		<DraftProvider store={draft} scope={session.status === "signedIn" ? session.user.id : ""}>
			<ChangesProvider>
				{/* Keyed by step: each step mounts fresh, so its title takes focus on arrival. */}
				<Steps key={step} step={step} onNavigate={onNavigate} />
			</ChangesProvider>
		</DraftProvider>
	)
}

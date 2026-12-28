// Onboarding for the signed-in owner: one page per step, the step in the URL (`/onboarding/$step`),
// what was said kept in the draft, every write through an action. A step that can't be asked yet, or
// was answered elsewhere (the agent set the kitchen up from its own chat), hands over to the right one.
import { type ReactNode, useEffect, useState } from "react"
import { agentAddress, useSession } from "@/backend"
import { type AgentKey, agentOf } from "../agents"
import { type BoardDish, type Kitchen, useBoard, useKitchen } from "../data"
import type { OnboardingStep } from "../status"
import { ChooseStep } from "./ChooseStep"
import { ConnectStep } from "./ConnectStep"
import { DraftProvider, type DraftStore, type OnboardingDraft, useDraft } from "./draft"
import { FoodStep } from "./FoodStep"
import { KitchenStep } from "./KitchenStep"
import { seatsFor, TableStep } from "./TableStep"
import {
	foodsFor,
	foodsSaid,
	type Navigate,
	pathOf,
	useChoose,
	useFinish,
	useKitchenChanges,
	useLeave,
	useSetUp,
} from "./use-steps"
import { WhoStep } from "./WhoStep"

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
	likes: [],
	guesses: [],
}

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
	draft: Pick<OnboardingDraft, "agent" | "people">,
	known: boolean,
): OnboardingStep | null {
	const own = draft.agent === "buna"
	if (step === "who") return known && !draft.agent ? "choose" : null
	if (step === "connect" && (!draft.agent || own)) return own ? "table" : "who"
	if (step !== "table" && step !== "food") return null
	if (!own) return "who"
	// The kitchen was set up before: asking again would forget what is known about everyone.
	if (known && draft.people === null) return "choose"
	return step === "food" && draft.people === null ? "table" : null
}

function useMe(kitchen: Kitchen) {
	const session = useSession()
	const name = session.status === "signedIn" ? session.user.name : ""
	const me = kitchen.people[0]
	const first = (me?.name ?? name).trim().split(/\s+/)[0] || "Me"
	return { name, seat: { key: "You", name: first, picture: me?.picture ?? "sheep" } }
}

interface StepProps {
	kitchen: Kitchen
	go: (step: OnboardingStep) => void
	onNavigate: Navigate
}

function Who({ go, onNavigate }: StepProps) {
	const [, update] = useDraft()
	const skip = useLeave(onNavigate)
	const pick = (agent: AgentKey) => {
		update({ agent, sent: false })
		go(agent === "buna" ? "table" : "connect")
	}
	return <WhoStep onPick={pick} onSkip={skip.run} skipping={skip.pending} error={skip.error} />
}

function Connect({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const skip = useLeave(onNavigate)
	return (
		<ConnectStep
			agent={agentOf(draft.agent ?? "claude")}
			address={agentAddress()}
			kitchen={kitchen}
			sent={draft.sent}
			onSent={() => update({ sent: true })}
			onBack={() => go("who")}
			onNext={() => go("choose")}
			onSkip={skip.run}
			skipping={skip.pending}
			error={skip.error}
		/>
	)
}

function Table({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const skip = useLeave(onNavigate)
	const { seat } = useMe(kitchen)
	const text = draft.people ?? ""
	return (
		<TableStep
			text={text}
			me={seat}
			onText={(people) => update({ people })}
			onNext={() => {
				update({ people: text })
				go("food")
			}}
			onBack={() => go("who")}
			onSkip={skip.run}
			skipping={skip.pending}
			error={skip.error}
		/>
	)
}

function Food({ kitchen, go }: StepProps) {
	const [draft, update] = useDraft()
	const { name, seat } = useMe(kitchen)
	const setUp = useSetUp(name, () => go("choose"))
	return (
		<FoodStep
			seats={seatsFor(draft.people ?? "", seat, foodsFor(draft.cantEat))}
			foodsOf={foodsSaid(draft.cantEat)}
			onFoods={(who, foods) => update({ cantEat: { ...draft.cantEat, [who]: foods } })}
			onNext={setUp.run}
			saving={setUp.pending}
			onBack={() => go("table")}
			error={setUp.error}
		/>
	)
}

/** The dishes chosen so far: what the agent already planned, until the person touches one. */
const chosenOf = (chosen: string[] | null, dishes: readonly BoardDish[]) =>
	chosen
		? chosen.filter((key) => dishes.some((dish) => dish.key === key))
		: dishes.filter((dish) => dish.plannedBy).map((dish) => dish.key)

function Choose({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const board = useBoard()
	const finish = useFinish(onNavigate)
	const leave = useLeave(onNavigate)
	const known = kitchen.state !== "empty"
	const choose = useChoose(() => (known ? go("kitchen") : finish()))
	const chosen = chosenOf(draft.chosen, board.status === "ready" ? board.data : [])
	const back: OnboardingStep | null =
		draft.agent === "buna" ? (draft.people === null ? null : "food") : draft.agent && "connect"
	return (
		<ChooseStep
			board={board}
			chosen={chosen}
			onChosen={(keys) => update({ chosen: keys })}
			onPlan={() => void choose.run(chosen)}
			onChooseForMe={() => {
				update({ chosen: [] })
				void choose.run([])
			}}
			onLeave={leave.run}
			busy={choose.pending || leave.pending}
			onBack={back ? () => go(back) : undefined}
			error={choose.error ?? leave.error}
		/>
	)
}

function KitchenPage({ kitchen, go, onNavigate }: StepProps) {
	const changes = useKitchenChanges(kitchen)
	const leave = useLeave(onNavigate)
	return (
		<KitchenStep
			kitchen={changes.kitchen}
			onPerson={(person, change) => void changes.changePerson(person.key, change)}
			onKeep={(key, keep) => void changes.keepHabit(key, keep)}
			onBack={() => go("choose")}
			onDone={leave.run}
			error={changes.error ?? leave.error}
		/>
	)
}

const PAGES: Record<OnboardingStep, (props: StepProps) => ReactNode> = {
	who: Who,
	connect: Connect,
	table: Table,
	food: Food,
	choose: Choose,
	kitchen: KitchenPage,
}

const Blank = () => <div className="min-h-dvh bg-background" />

function Steps({ step, onNavigate }: Omit<OnboardingScreenProps, "draft">) {
	const [draft] = useDraft()
	const kitchen = useKitchen()
	const late = useGrace()
	const data = kitchen.status === "ready" ? kitchen.data : EMPTY_KITCHEN
	const instead = insteadOf(step, draft, data.state !== "empty")
	useEffect(() => {
		if (instead) onNavigate(pathOf(instead), { replace: true })
	}, [instead, onNavigate])
	// Which page is right depends on the kitchen; a slow or failed answer must not keep anyone out.
	if (instead || (kitchen.status === "loading" && !late)) return <Blank />
	const Page = PAGES[step]
	return <Page kitchen={data} go={(to) => onNavigate(pathOf(to))} onNavigate={onNavigate} />
}

export function OnboardingScreen({ step, onNavigate, draft }: OnboardingScreenProps) {
	const session = useSession()
	return (
		<DraftProvider store={draft} scope={session.status === "signedIn" ? session.user.id : ""}>
			{/* Keyed by step: each step mounts fresh, so its title takes focus on arrival. */}
			<Steps key={step} step={step} onNavigate={onNavigate} />
		</DraftProvider>
	)
}

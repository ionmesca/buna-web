// Each step with what it reads and writes. The step itself draws only what it is given; which step comes
// first, and when, is OnboardingScreen's.
import { type ReactNode, useEffect, useMemo } from "react"
import { agentAddress } from "@/backend"
import { freeAnimal } from "@/design-system/art/people"
import { type AgentKey, agentOf } from "../agents"
import { openQuestions, type Question } from "../assumed"
import { chosenOf, ticked, turnedDown } from "../chosen"
import { type Kitchen, useBoard } from "../data"
import { rulesForAll, type Table, tableOf } from "../known"
import { EVERYONE, sharedFoods } from "../rules"
import type { OnboardingStep } from "../status"
import {
	added,
	NOTHING_SAID,
	removed,
	renamed,
	type Seat,
	seatsOf,
	sitting,
	withFoods,
} from "../table"
import { ChooseStep } from "./ChooseStep"
import { ConnectStep } from "./ConnectStep"
import { useDraft } from "./draft"
import { FoodStep } from "./FoodStep"
import { KitchenStep } from "./KitchenStep"
import type { RowPerson } from "./PeopleRow"
import { TableStep } from "./TableStep"
import {
	type Navigate,
	useChoose,
	useKitchenChanges,
	useLeave,
	useSetUp,
	useTastes,
} from "./use-steps"
import { WhoStep } from "./WhoStep"

export interface StepProps {
	kitchen: Kitchen
	/** The signed-in person's first name, for a kitchen that hasn't answered. */
	me: string
	go: (step: OnboardingStep) => void
	onNavigate: Navigate
}

/** What was said so far, and what the kitchen knows under it. */
function useAnswer(kitchen: Kitchen, me: string) {
	const [draft, update] = useDraft()
	const table = useMemo(() => tableOf(kitchen, me), [kitchen, me])
	return { draft, update, table }
}

/** Everyone at the table, with the pictures they have or will get. */
function pictured(seats: readonly Seat[], table: Table): RowPerson[] {
	const taken = table.known.flatMap((person) => person.picture ?? [])
	return seats.map(({ key, name, card, cantEat, rules }) => {
		const picture = card?.picture ?? freeAnimal(taken)
		taken.push(picture)
		return { key, name, cantEat, rules, picture }
	})
}

function Who({ kitchen, go, onNavigate }: StepProps) {
	const [, update] = useDraft()
	const skip = useLeave(onNavigate)
	const pick = (agent: AgentKey) => {
		update({ agent, before: kitchen.by?.key ?? null, sent: false })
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
			before={draft.before}
			sent={draft.sent}
			onSent={() => update({ sent: true })}
			onBack={() => go("who")}
			// It hasn't asked about allergies: Buna does.
			onNext={() => go(kitchen.state === "started" ? "food" : "choose")}
			onSkip={skip.run}
			skipping={skip.pending}
			error={skip.error}
		/>
	)
}

function Names({ kitchen, me, go, onNavigate }: StepProps) {
	const { draft, update, table } = useAnswer(kitchen, me)
	const skip = useLeave(onNavigate)
	// Whoever the sentence names sits there already.
	const now = sitting(draft, table)
	const goTo = (step: OnboardingStep) => {
		update({ ...now, seated: true })
		go(step)
	}
	return (
		<TableStep
			text={draft.names}
			// What they can't eat is the next page's.
			seats={pictured(seatsOf(now, table), table).map(({ key, name, picture }) => ({
				key,
				name,
				picture,
			}))}
			onText={(names) => update({ names })}
			onName={(key, name) => update(renamed(now, table, key, name))}
			onRemove={(key) => update(removed(now, table, key))}
			onNext={() => goTo("food")}
			saving={draft.saving}
			onBack={() => goTo("who")}
			onSkip={skip.run}
			skipping={skip.pending}
			error={skip.error}
		/>
	)
}

function Food({ kitchen, me, go, onNavigate }: StepProps) {
	const { draft, update, table } = useAnswer(kitchen, me)
	const setUp = useSetUp(draft, table, () => go("choose"))
	const skip = useLeave(onNavigate)
	// What stands in a field here or on the page before counts, however that page was left.
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
	useEffect(() => update(added(sitting(draft, table))), [])
	const seats = seatsOf(draft, table)
	const settled = seatsOf({ ...draft, typed: null }, table)
	const back: OnboardingStep | null = draft.agent === "buna" ? "table" : draft.agent && "connect"
	const foodsOf = (who: string) =>
		who === EVERYONE
			? sharedFoods(settled)
			: (settled.find((seat) => seat.key === who)?.cantEat ?? [])
	const say = (who: string, foods: string[]) =>
		update({ cantEat: withFoods(draft, table, who, foods) })
	const answer = ({ key, seat, food, cant }: Question, said: "yes" | "no") => {
		update({ answered: [...draft.answered, key] })
		if (said === cant) say(seat, [...foodsOf(seat), food])
	}
	return (
		<FoodStep
			seats={pictured(seats, table)}
			rules={rulesForAll(kitchen.householdRules, seats)}
			questions={openQuestions(kitchen.assumedAllergies, settled, kitchen.people, draft.answered)}
			onAnswer={answer}
			foodsOf={foodsOf}
			onFoods={say}
			onTyped={(who, foods) => update({ typed: { who, foods } })}
			onSettle={() => update(added(draft))}
			onNext={setUp.run}
			saving={draft.saving || skip.pending}
			onBack={back ? () => go(back) : undefined}
			onSkip={skip.run}
			error={setUp.error ?? skip.error}
		/>
	)
}

function Choose({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const tastes = useTastes()
	const board = useBoard()
	const leave = useLeave(onNavigate)
	const choose = useChoose(() => go("kitchen"))
	const dishes = board.status === "ready" ? board.data.dishes : []
	const chosen = chosenOf(draft, dishes)
	const leaveOut = turnedDown(draft, dishes)
	const back: OnboardingStep | null = draft.agent === "buna" ? "food" : draft.agent && "connect"
	const plan = (choice: Parameters<typeof choose.run>[0]) =>
		tastes.afterTyping(() => {
			// Decided, whoever chooses the rest: a dinner that was turned down isn't ticked on the way back.
			update({ chosen })
			void choose.run(choice)
		})
	return (
		<ChooseStep
			board={board}
			chosen={chosen}
			onChosen={(keys) => {
				tastes.chooseAgain()
				update(ticked(draft, dishes, keys))
			}}
			onPlan={plan({ keys: chosen, leaveOut: [] })}
			onChooseForMe={plan({ keys: [], leaveOut })}
			// The kinds of the dishes they chose are on this page already.
			likes={kitchen.likes.filter((like) => !(like.cutoutUrl || like.imageUrl))}
			onKeep={tastes.keepHabit}
			onLike={tastes.onLike}
			onLeave={leave.run}
			busy={choose.pending || leave.pending}
			onBack={back ? () => go(back) : undefined}
			error={choose.error ?? leave.error}
		/>
	)
}

function KitchenPage({ kitchen, me, go, onNavigate }: StepProps) {
	const changes = useKitchenChanges(kitchen)
	const leave = useLeave(onNavigate)
	return (
		<KitchenStep
			kitchen={changes.kitchen}
			onPerson={(key, change) => void changes.changePerson(key, change)}
			onKeep={changes.keepHabit}
			onLike={changes.onLike}
			onDislike={changes.onDislike}
			questions={openQuestions(
				kitchen.assumedAllergies,
				seatsOf(NOTHING_SAID, tableOf(kitchen, me)),
				kitchen.people,
				[],
			)}
			onFoods={() => go("food")}
			onBack={changes.afterTyping(() => go("choose"))}
			onDone={changes.afterTyping(leave.run)}
			error={leave.error}
		/>
	)
}

export const PAGES: Record<OnboardingStep, (props: StepProps) => ReactNode> = {
	who: Who,
	connect: Connect,
	table: Names,
	food: Food,
	choose: Choose,
	kitchen: KitchenPage,
}

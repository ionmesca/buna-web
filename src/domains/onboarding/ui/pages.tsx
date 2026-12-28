// Each step with what it reads and writes. The step itself draws only what it is given; which step comes
// first, and when, is OnboardingScreen's.
import { type ReactNode, useEffect, useMemo, useState } from "react"
import { agentAddress } from "@/backend"
import { freeAnimal } from "@/design-system/art/people"
import { type AgentKey, agentOf } from "../agents"
import { openQuestions, type Question } from "../assumed"
import { type BoardDish, type Kitchen, useBoard } from "../data"
import { EVERYONE, sharedFoods } from "../rules"
import type { OnboardingStep } from "../status"
import {
	added,
	knownAs,
	namesSettled,
	rulesForAll,
	seatsOf,
	tableOf,
	typedPeople,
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

/** Everyone at the table as the draft and the kitchen have it, with the pictures they have or will get. */
function useSeats(kitchen: Kitchen, name: string) {
	const [draft, update] = useDraft()
	const table = useMemo(() => tableOf(kitchen, name), [kitchen, name])
	const seats = useMemo(() => seatsOf(draft, table), [draft, table])
	const pictured = useMemo(() => {
		const taken = table.known.flatMap((person) => person.picture ?? [])
		return seats.map((seat): RowPerson => {
			const person = knownAs(table, seat)
			const picture = person?.picture ?? freeAnimal(taken)
			taken.push(picture)
			const { key, name: called, cantEat } = seat
			return { key, name: called, cantEat, rules: person?.rules, picture }
		})
	}, [seats, table])
	return { draft, update, table, seats, pictured }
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

function Table({ kitchen, me, go, onNavigate }: StepProps) {
	const { draft, update, table, seats, pictured } = useSeats(kitchen, me)
	const [before] = useState(seats)
	const skip = useLeave(onNavigate)
	const text = typedPeople(draft, table)
	const knew =
		draft.people === null
			? table.known.filter(({ noCard }) => !noCard).map((each) => each.name)
			: draft.knew
	const goTo = (step: OnboardingStep) => {
		update({ people: text, knew, ...namesSettled(draft, table, before, seats) })
		go(step)
	}
	return (
		<TableStep
			text={text}
			seats={pictured.map(({ key, name, picture }) => ({ key, name, picture }))}
			onText={(people) => update({ people, knew })}
			onNext={() => goTo("food")}
			onBack={() => goTo("who")}
			onSkip={skip.run}
			skipping={skip.pending}
			error={skip.error}
		/>
	)
}

function Food({ kitchen, me, go, onNavigate }: StepProps) {
	const { draft, update, table, seats, pictured } = useSeats(kitchen, me)
	const setUp = useSetUp(seats, () => go("choose"))
	const skip = useLeave(onNavigate)
	const settled = seatsOf({ ...draft, typed: null }, table)
	const settle = () => {
		const { cantEat, typed } = added(draft)
		update({ cantEat, typed })
	}
	// Left standing in the field when this page was left before.
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, on arrival
	useEffect(settle, [])
	const back: OnboardingStep | null = draft.agent === "buna" ? "table" : draft.agent && "connect"
	const foodsOf = (who: string) =>
		who === EVERYONE
			? sharedFoods(settled)
			: (settled.find((seat) => seat.key === who)?.cantEat ?? [])
	const say = (who: string, foods: string[]) =>
		update({ cantEat: withFoods(draft, table, who, foods) })
	const answer = ({ key, seat, food, cant }: Question, said: "yes" | "no") =>
		said === cant ? say(seat, [...foodsOf(seat), food]) : update({ can: [...draft.can, key] })
	return (
		<FoodStep
			seats={pictured}
			rules={rulesForAll(kitchen.householdRules, seats)}
			questions={openQuestions(kitchen.assumedAllergies, settled, kitchen.people, draft.can)}
			onAnswer={answer}
			foodsOf={foodsOf}
			onFoods={say}
			onTyped={(who, foods) => update({ typed: { who, foods } })}
			onSettle={settle}
			onNext={setUp.run}
			saving={setUp.pending || skip.pending}
			onBack={back ? () => go(back) : undefined}
			onSkip={skip.run}
			error={setUp.error ?? skip.error}
		/>
	)
}

/** The dishes chosen so far: what the agent already planned, but for what somebody can't eat, until the
 *  person touches one. */
const chosenOf = (chosen: string[] | null, dishes: readonly BoardDish[]) =>
	chosen
		? chosen.filter((key) => dishes.some((dish) => dish.key === key))
		: dishes.filter((dish) => dish.plannedBy && dish.clashes.length === 0).map((dish) => dish.key)

function Choose({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const tastes = useTastes()
	const board = useBoard()
	const leave = useLeave(onNavigate)
	const choose = useChoose(() => go("kitchen"))
	const dishes = board.status === "ready" ? board.data.dishes : []
	const chosen = chosenOf(draft.chosen, dishes)
	/** What the agent planned and the person took off again. */
	const leaveOut = draft.chosen
		? dishes.filter((dish) => dish.plannedBy && !chosen.includes(dish.key)).map((dish) => dish.key)
		: []
	const back: OnboardingStep | null = draft.agent === "buna" ? "food" : draft.agent && "connect"
	return (
		<ChooseStep
			board={board}
			chosen={chosen}
			onChosen={(keys) => {
				tastes.afresh()
				update({ chosen: keys })
			}}
			onPlan={tastes.afterTyping(() => void choose.run({ keys: chosen, leaveOut: [] }))}
			onChooseForMe={tastes.afterTyping(() => void choose.run({ keys: [], leaveOut }))}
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

const NOTHING_SAID = { people: null, knew: [], was: {}, cantEat: {}, typed: null }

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
	table: Table,
	food: Food,
	choose: Choose,
	kitchen: KitchenPage,
}

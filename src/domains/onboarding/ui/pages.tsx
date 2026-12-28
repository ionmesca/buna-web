// Each step with what it reads and writes. The step itself draws only what it is given; which step comes
// first, and when, is OnboardingScreen's.
import type { ReactNode } from "react"
import { agentAddress } from "@/backend"
import { freeAnimal } from "@/design-system/art/people"
import { type AgentKey, agentOf } from "../agents"
import { inParts, openQuestions, type Question } from "../assumed"
import { chosenOf, ticked, turnedDown } from "../chosen"
import { type Kitchen, useBoard } from "../data"
import { EVERYONE, sharedFoods } from "../rules"
import type { OnboardingStep } from "../status"
import {
	foodChange,
	forEveryone,
	idOf,
	joining,
	keepsTo,
	personOf,
	saidApart,
	seatsOf,
} from "../table"
import { ChooseStep } from "./ChooseStep"
import { ConnectStep } from "./ConnectStep"
import { useChanges } from "./changes"
import { useDraft } from "./draft"
import { FoodStep } from "./FoodStep"
import { KitchenStep } from "./KitchenStep"
import { TableStep } from "./TableStep"
import {
	type Navigate,
	useAsked,
	useChoose,
	useJoin,
	useLeave,
	useOnceSaved,
	useTastes,
} from "./use-steps"
import { WhoStep } from "./WhoStep"

export interface StepProps {
	/** What it knows, and what was said here and is on its way there. */
	kitchen: Kitchen
	go: (step: OnboardingStep) => void
	onNavigate: Navigate
}

function Who({ kitchen, go, onNavigate }: StepProps) {
	const [, update] = useDraft()
	const changes = useChanges()
	const skip = useLeave(onNavigate)
	const pick = (agent: AgentKey) => {
		update({ agent, before: kitchen.by?.key ?? null, sent: false })
		go(agent === "buna" ? "table" : "connect")
	}
	return (
		<WhoStep
			onPick={pick}
			onSkip={skip.run}
			skipping={skip.pending}
			error={changes.failure(kitchen) ?? skip.error}
		/>
	)
}

function Connect({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const changes = useChanges()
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
			error={changes.failure(kitchen) ?? skip.error}
		/>
	)
}

/** Those the sentence names, with the pictures they will get. */
function pictured(names: readonly string[], { people }: Kitchen) {
	const taken = people.map((person) => person.picture)
	return names.map((name) => {
		const picture = freeAnimal(taken)
		taken.push(picture)
		return { key: `new: ${name}`, name, picture }
	})
}

function Names({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const changes = useChanges()
	const join = useJoin(kitchen, () => go("food"))
	const skip = useLeave(onNavigate)
	return (
		<TableStep
			text={draft.names}
			// What they can't eat is the next page's.
			people={kitchen.people.map(({ key, name, picture, you }) => ({ key, name, picture, you }))}
			joining={pictured(joining(draft.names, kitchen), kitchen)}
			onText={(names) => update({ names })}
			onName={(key, name) => changes.changePerson(key, { name })}
			onRemove={changes.removePerson}
			onNext={join.run}
			saving={join.pending}
			onBack={() => go("who")}
			onSkip={skip.run}
			skipping={skip.pending}
			error={join.error ?? changes.failure(kitchen) ?? skip.error}
		/>
	)
}

function Food({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const changes = useChanges()
	const asked = useAsked(kitchen, () => go("choose"))
	const skip = useLeave(onNavigate)
	const seats = seatsOf(kitchen)
	const back: OnboardingStep | null = draft.agent === "buna" ? "table" : draft.agent && "connect"
	const foodsOf = (who: string) =>
		who === EVERYONE ? sharedFoods(seats) : (personOf(seats, who)?.cantEat ?? [])
	const say = (who: string, foods: string[]) => {
		if (who === EVERYONE) {
			const all = forEveryone(seats, draft.given, foods)
			update({ given: all.given })
			for (const { key, now } of all.changes) if (now) changes.changePerson(key, now)
			return
		}
		const seat = personOf(seats, who)
		const now = seat && foodChange(seat.cantEat, foods)
		if (!now) return
		update({ given: saidApart(draft.given, seat, now) })
		changes.changePerson(idOf(seat), now)
	}
	const answer = ({ key, seat, food, cant }: Question, said: "yes" | "no") => {
		if (said === cant) say(seat, [...foodsOf(seat), ...inParts(food)])
		// Either way: in the kitchen's own words it may read differently.
		update((now) => ({ answered: [...now.answered, key] }))
	}
	return (
		<FoodStep
			seats={seats}
			rules={kitchen.householdRules}
			questions={openQuestions(kitchen.assumedAllergies, seats, draft.answered)}
			onAnswer={answer}
			foodsOf={foodsOf}
			onFoods={say}
			onNext={asked.run}
			saving={asked.pending || skip.pending}
			onBack={back ? () => go(back) : undefined}
			onSkip={skip.run}
			error={asked.error ?? changes.failure(kitchen) ?? skip.error}
		/>
	)
}

function Choose({ kitchen, go, onNavigate }: StepProps) {
	const [draft, update] = useDraft()
	const changes = useChanges()
	const tastes = useTastes()
	const board = useBoard()
	const leave = useLeave(onNavigate)
	const choose = useChoose(keepsTo(kitchen), () => go("kitchen"))
	const dishes = board.status === "ready" ? board.data.dishes : []
	const chosen = chosenOf(draft, dishes)
	const leaveOut = turnedDown(draft, dishes)
	const back: OnboardingStep | null = draft.agent === "buna" ? "food" : draft.agent && "connect"
	const plan = (choice: Parameters<typeof choose.run>[0]) =>
		tastes.afterTyping(async () => {
			// These dishes were chosen without what is saved only now: they are to be looked at again.
			const isNew = changes.failure(kitchen) !== null
			if (!(await changes.saved()) || isNew) return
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
				update(ticked(dishes, keys))
			}}
			onPlan={plan({ keys: chosen, leaveOut: [] })}
			onChooseForMe={plan({ keys: [], leaveOut })}
			// The kinds of the dishes they chose are on this page already.
			likes={kitchen.likes.filter((like) => !(like.cutoutUrl || like.imageUrl))}
			onKeep={tastes.keepHabit}
			onLike={tastes.onLike}
			onLeave={leave.run}
			// An allergy that is on its way comes first: the dishes follow it.
			busy={choose.pending || leave.pending || changes.pending}
			onBack={back ? () => go(back) : undefined}
			error={choose.error ?? changes.failure(kitchen) ?? leave.error}
		/>
	)
}

function KitchenPage({ kitchen, go, onNavigate }: StepProps) {
	const changes = useChanges()
	const tastes = useTastes()
	const leave = useLeave(onNavigate)
	const done = useOnceSaved(leave.run)
	return (
		<KitchenStep
			kitchen={kitchen}
			onPerson={(key, now) => {
				const person = personOf(kitchen.people, key)
				changes.changePerson(person ? idOf(person) : key, now)
			}}
			onKeep={tastes.keepHabit}
			onLike={tastes.onLike}
			onDislike={tastes.onDislike}
			questions={openQuestions(kitchen.assumedAllergies, seatsOf(kitchen), [])}
			onFoods={() => go("food")}
			onBack={tastes.afterTyping(() => go("choose"))}
			onDone={tastes.afterTyping(done.run)}
			leaving={done.pending || leave.pending}
			unsaved={changes.failure(kitchen)}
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

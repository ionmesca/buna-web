// Everything known about this household on one page, for the person to put right: who eats here, what
// they like, and what the agent only guessed.
import { useState } from "react"
import { Button } from "@/design-system/primitives/button"
import { isDiet } from "@/lib/food-lines"
import type { Question } from "../assumed"
import type { Kitchen } from "../data"
import { inFull, type PersonChange } from "../people-changes"
import { toCheck } from "../rules"
import { personOf, seatsOf } from "../table"
import { Failure, Frame, MainButton } from "./Frame"
import { Habits } from "./Habits"
import { PeopleRow } from "./PeopleRow"
import { PersonSheet } from "./PersonSheet"
import type { SaveTyped } from "./SomethingElse"

export interface KitchenStepProps {
	kitchen: Kitchen
	/** What an agent assumed and nobody has answered: not a fact, so it isn't with the people. */
	questions: readonly Question[]
	/** To the page about foods. */
	onFoods: () => void
	onPerson: (key: string, change: PersonChange) => void
	onKeep: (key: string, keep: boolean) => void
	/** Typed in their own words. */
	onLike: SaveTyped
	onDislike: SaveTyped
	onBack: () => void
	onDone: () => void
	/** Going, once everything is saved. */
	leaving: boolean
	/** Foods the kitchen couldn't take, and why: said here, and on the sheet they were tapped on. */
	unsaved: string | null
	error: string | null
}

/** What counts for everybody, which leads to where it is changed; what counts for somebody without a card;
 *  and then what Buna can't look for in a recipe, or not all of it. */
function Rules({ kitchen, onFoods }: { kitchen: Kitchen; onFoods: () => void }) {
	const diets = kitchen.householdCantEat.filter(isDiet)
	const foods = kitchen.householdCantEat.filter((food) => !isDiet(food))
	const check = toCheck(kitchen)
	const all = [
		...(foods.length > 0 ? [`Nobody eats ${foods.join(", ").toLowerCase()}`] : []),
		...(diets.length > 0 ? [`Everyone: ${diets.join(", ").toLowerCase()}`] : []),
	]
	const rules = [
		...kitchen.householdRules.filter((rule) => !check.includes(rule)),
		...(check.length > 0 ? [`Check yourself: ${check.join(", ")}`] : []),
	]
	return (
		<div className="flex flex-col items-start pt-md empty:hidden desktop:items-center">
			{all.map((rule) => (
				<button
					key={rule}
					type="button"
					onClick={onFoods}
					className="press-scale min-h-(--touch-target) rounded-chip py-xs text-left text-row-title text-warning-ink outline-offset-4"
				>
					{rule}
				</button>
			))}
			{rules.map((rule) => (
				<p key={rule} className="py-sm text-row-title text-warning-ink desktop:text-center">
					{rule}
				</p>
			))}
		</div>
	)
}

export function KitchenStep({
	kitchen,
	questions,
	onFoods,
	onPerson,
	onKeep,
	onLike,
	onDislike,
	onBack,
	onDone,
	leaving,
	unsaved,
	error,
}: KitchenStepProps) {
	const [open, setOpen] = useState<string>()
	// What counts for the whole household counts for each of them: on their sheet it is theirs to change.
	const person = personOf(seatsOf(kitchen), open)
	return (
		<Frame
			title="Your kitchen"
			sub="Tap anything to change it"
			onBack={onBack}
			footer={
				<>
					<Failure>{inFull(unsaved, error)}</Failure>
					<MainButton onClick={onDone} busy={leaving}>
						See your plan
					</MainButton>
				</>
			}
		>
			<PeopleRow
				people={kitchen.people}
				onOpen={setOpen}
				className="mx-0 justify-start pt-xxl desktop:mx-auto desktop:justify-center"
			/>
			{questions.map(({ key, ask }) => (
				<Button
					key={key}
					size="block"
					onClick={onFoods}
					className="mt-lg h-auto min-h-12 py-sm whitespace-normal"
				>
					{ask}
				</Button>
			))}
			<Rules kitchen={kitchen} onFoods={onFoods} />
			<Habits
				title="You like"
				habits={kitchen.likes}
				onKeep={onKeep}
				onAdd={onLike}
				placeholder="Sushi"
			/>
			<Habits
				title="You don't like"
				habits={kitchen.dislikes}
				onKeep={onKeep}
				onAdd={onDislike}
				placeholder="Mushrooms"
			/>
			<Habits
				title={`${kitchen.by?.name ?? "Buna"} guessed`}
				habits={kitchen.guesses.map(({ key, text }) => ({ key, label: text }))}
				onKeep={onKeep}
			/>
			{person ? (
				<PersonSheet
					key={open}
					person={person}
					others={kitchen.people.filter((each) => each.key !== person.key)}
					unsaved={unsaved}
					onSave={(change) => onPerson(person.key, change)}
					onClose={() => setOpen(undefined)}
				/>
			) : null}
		</Frame>
	)
}

// Everything known about this household on one page, for the person to put right: who eats here, what
// they like, and what the agent only guessed. A chip that is dropped stays, crossed out, until the
// page is left: one more tap brings it back.
import { useState } from "react"
import { cn } from "@/design-system/cn"
import { Icon } from "@/design-system/icons/Icon"
import { Button } from "@/design-system/primitives/button"
import type { Question } from "../assumed"
import type { Kitchen } from "../data"
import { Failure, Frame, MainButton } from "./Frame"
import { PeopleRow } from "./PeopleRow"
import { type PersonChange, PersonSheet } from "./PersonSheet"

interface Habit {
	key: string
	label: string
	cutoutUrl?: string | null
	/** A photo, where there is no cut-out. */
	imageUrl?: string | null
}

/** The live chips, with the ones dropped on this visit still in their places. */
function useHabits(live: readonly Habit[]) {
	const [gone, setGone] = useState<ReadonlyArray<Habit & { at: number }>>([])
	const away = gone.filter((habit) => !live.some((each) => each.key === habit.key))
	const all = [...live]
	for (const habit of [...away].sort((a, b) => a.at - b.at)) all.splice(habit.at, 0, habit)
	return {
		all,
		dropped: (key: string) => away.some((habit) => habit.key === key),
		drop: (habit: Habit) =>
			setGone([
				...gone.filter((each) => each.key !== habit.key),
				{ ...habit, at: all.findIndex((each) => each.key === habit.key) },
			]),
	}
}

function Habits({
	title,
	habits,
	onKeep,
}: {
	title: string
	habits: readonly Habit[]
	onKeep: (key: string, keep: boolean) => void
}) {
	const { all, dropped, drop } = useHabits(habits)
	if (all.length === 0) return null
	return (
		<section aria-label={title} className="flex flex-col gap-md pt-xxl desktop:items-center">
			<h2 className="text-row-title text-label-secondary">{title}</h2>
			<ul className="flex flex-wrap gap-sm desktop:justify-center">
				{all.map((habit) => {
					const off = dropped(habit.key)
					return (
						<li key={habit.key}>
							<button
								type="button"
								aria-pressed={!off}
								onClick={() => {
									if (!off) drop(habit)
									onKeep(habit.key, off)
								}}
								className={cn(
									"press-scale inline-flex min-h-12 items-center gap-sm rounded-capsule bg-card px-lg text-left text-row-title text-label-primary shadow-hairline outline-offset-2 transition-colors duration-(--dur-color)",
									off && "text-label-secondary line-through",
								)}
							>
								{habit.cutoutUrl || habit.imageUrl ? (
									<img
										src={habit.cutoutUrl || habit.imageUrl || undefined}
										alt=""
										className={cn(
											"-ml-sm size-9",
											habit.cutoutUrl ? "object-contain" : "rounded-full object-cover",
										)}
									/>
								) : null}
								{habit.label}
								<Icon name={off ? "undo" : "close"} size="xs" className="text-label-secondary" />
							</button>
						</li>
					)
				})}
			</ul>
		</section>
	)
}

export function KitchenStep({
	kitchen,
	questions,
	onAsk,
	onPerson,
	onKeep,
	onBack,
	onDone,
	error,
}: {
	kitchen: Kitchen
	/** What an agent assumed and nobody has answered: not a fact, so it isn't with the people. */
	questions: readonly Question[]
	onAsk: () => void
	onPerson: (key: string, change: PersonChange) => void
	onKeep: (key: string, keep: boolean) => void
	onBack: () => void
	onDone: () => void
	error: string | null
}) {
	const [open, setOpen] = useState<string>()
	const person = kitchen.people.find((each) => each.key === open)
	return (
		<Frame
			title="Your kitchen"
			sub="Tap anything to change it"
			onBack={onBack}
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onDone}>See your plan</MainButton>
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
					onClick={onAsk}
					className="mt-lg h-auto min-h-12 py-sm whitespace-normal"
				>
					{ask}
				</Button>
			))}
			{kitchen.householdCantEat.length > 0 ? (
				<p className="pt-lg text-row-title text-warning-ink desktop:text-center">
					{`Nobody eats ${kitchen.householdCantEat.join(", ").toLowerCase()}`}
				</p>
			) : null}
			{kitchen.householdRules.map((rule) => (
				<p key={rule} className="pt-lg text-row-title text-warning-ink desktop:text-center">
					{rule}
				</p>
			))}
			<Habits title="You like" habits={kitchen.likes} onKeep={onKeep} />
			<Habits title="You don't like" habits={kitchen.dislikes} onKeep={onKeep} />
			<Habits
				title={`${kitchen.by?.name ?? "Buna"} guessed`}
				habits={kitchen.guesses.map(({ key, text }) => ({ key, label: text }))}
				onKeep={onKeep}
			/>
			{person ? (
				<PersonSheet
					key={person.key}
					person={person}
					others={kitchen.people.filter((each) => each.key !== person.key)}
					onSave={(change) => onPerson(person.key, change)}
					onClose={() => setOpen(undefined)}
				/>
			) : null}
		</Frame>
	)
}

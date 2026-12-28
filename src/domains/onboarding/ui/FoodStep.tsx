// Buna's own second question, the one it never guesses: what somebody can't eat. It is about everyone
// until one of them is picked. What an agent only assumed is asked first, and waits for an answer.
import { useRef, useState } from "react"
import { Button } from "@/design-system/primitives/button"
import type { Question } from "../assumed"
import { EVERYONE } from "../rules"
import { FoodChips } from "./FoodChips"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { PeopleRow, type RowPerson } from "./PeopleRow"

const ANSWERS = [
	{ label: "Yes", said: "yes" },
	{ label: "No", said: "no" },
] as const

function Ask({
	question,
	onAnswer,
}: {
	question: Question
	onAnswer: (question: Question, said: "yes" | "no") => void
}) {
	return (
		<fieldset className="flex flex-col gap-md rounded-panel bg-card p-lg shadow-hairline">
			<legend className="contents">
				<span className="text-balance text-title text-label-primary">{question.ask}</span>
			</legend>
			<div className="grid grid-cols-2 gap-sm">
				{ANSWERS.map(({ label, said }) => (
					<Button key={said} size="block" onClick={() => onAnswer(question, said)}>
						{label}
					</Button>
				))}
			</div>
		</fieldset>
	)
}

export function FoodStep({
	seats,
	questions,
	onAnswer,
	foodsOf,
	onFoods,
	onTyped,
	onSettle,
	onNext,
	saving,
	onBack,
	onSkip,
	error,
}: {
	/** Everyone, each with all they can't eat. */
	seats: readonly RowPerson[]
	/** What an agent assumed and nobody has answered. */
	questions: readonly Question[]
	onAnswer: (question: Question, said: "yes" | "no") => void
	/** All that one of them can't eat, or that none of them can, without what is still being typed. */
	foodsOf: (seat: string) => readonly string[]
	onFoods: (seat: string, foods: string[]) => void
	/** What stands in the field, and goes again as the word goes on. */
	onTyped: (seat: string, foods: string[]) => void
	/** Somebody else is meant from now on: what stands in the field stays with this one. */
	onSettle: () => void
	onNext: () => void
	saving: boolean
	onBack?: () => void
	onSkip: () => void
	error: string | null
}) {
	const [seat, setSeat] = useState(EVERYONE)
	const name = seats.find((person) => person.key === seat)?.name ?? EVERYONE
	const rest = useRef<HTMLDivElement>(null)
	const nothing = seats.every((person) => !person.cantEat?.length)
	return (
		<Frame
			title="Is there anything someone can't eat?"
			onBack={onBack}
			picture={
				<div className="flex min-h-56 flex-col justify-center rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl">
					{seats.length > 1 ? (
						<PeopleRow
							people={[{ key: EVERYONE, name: EVERYONE }, ...seats]}
							chosen={seat}
							onOpen={(key) => {
								onSettle()
								setSeat(key)
							}}
						/>
					) : (
						<PeopleRow people={seats} />
					)}
				</div>
			}
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onNext} disabled={saving || questions.length > 0}>
						{nothing ? "Nothing" : "Next"}
					</MainButton>
					{error ? <QuietButton onClick={onSkip}>Skip for now</QuietButton> : null}
				</>
			}
		>
			<div ref={rest} tabIndex={-1} className="flex flex-col gap-md outline-none">
				{questions.map((question) => (
					<Ask
						key={question.key}
						question={question}
						onAnswer={(one, said) => {
							// The question goes: focus stays with what is left.
							rest.current?.focus({ preventScroll: true })
							onAnswer(one, said)
						}}
					/>
				))}
				{seats.length > 1 ? (
					<p aria-live="polite" className="text-row-title text-label-secondary">
						{name}
					</p>
				) : null}
				<FoodChips
					key={seat}
					label={`${name} can't eat`}
					foods={foodsOf(seat)}
					onFoods={(foods) => onFoods(seat, foods)}
					onTyped={(foods) => onTyped(seat, foods)}
				/>
			</div>
		</Frame>
	)
}

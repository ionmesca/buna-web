// Buna's own second question, the one it never guesses: what somebody can't eat. It is about everyone
// until one of them is picked. What an agent only assumed is asked first, and waits for an answer.
import { useEffect, useRef, useState } from "react"
import { Button } from "@/design-system/primitives/button"
import type { Question } from "../assumed"
import type { KitchenPerson } from "../data"
import { EVERYONE } from "../rules"
import { personOf } from "../table"
import { FoodChips, RuleChips } from "./FoodChips"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { cannot, PeopleRow, type RowPerson } from "./PeopleRow"

const ANSWERS = [
	{ label: "Yes", said: "yes" },
	{ label: "No", said: "no" },
] as const

type OnAnswer = (question: Question, said: "yes" | "no") => void

const Asks = ({ questions, onAnswer }: { questions: readonly Question[]; onAnswer: OnAnswer }) =>
	questions.map((question) => (
		<fieldset
			key={question.key}
			tabIndex={-1}
			className="flex flex-col gap-md rounded-panel bg-card p-lg shadow-hairline outline-none"
		>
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
	))

/** Everyone at the table; with one person there is nobody to pick. */
function Table({
	seats,
	rules,
	chosen,
	onOpen,
}: {
	seats: readonly RowPerson[]
	rules: readonly string[]
	chosen: string
	onOpen: (key: string) => void
}) {
	return (
		<div className="flex min-h-56 flex-col justify-center rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl">
			{seats.length > 1 ? (
				<PeopleRow
					people={[{ key: EVERYONE, name: EVERYONE, rules }, ...seats]}
					chosen={chosen}
					onOpen={onOpen}
				/>
			) : (
				<PeopleRow people={seats} />
			)}
		</div>
	)
}

interface OwnWords {
	rulesOf: (seat: string) => readonly string[]
	goneOf: (seat: string) => readonly string[]
	onRule: (seat: string, rule: string) => void
}

const Rules = ({ who, own }: { who: string; own: OwnWords }) => (
	<RuleChips
		rules={own.rulesOf(who)}
		gone={own.goneOf(who)}
		onTap={(rule) => own.onRule(who, rule)}
	/>
)

export interface FoodStepProps {
	/** Everyone, each with all they can't eat. */
	seats: readonly KitchenPerson[]
	/** What is known about everyone together, in somebody's own words. */
	rules: readonly string[]
	/** What one of them, or each of them, has in their own words, those tapped off among them. */
	own: OwnWords
	/** What an agent assumed and nobody has answered. */
	questions: readonly Question[]
	onAnswer: OnAnswer
	/** All that one of them can't eat, or that none of them can. */
	foodsOf: (seat: string) => readonly string[]
	/** All of these are saved at once, whoever they are about. */
	onFoods: (seat: string, foods: string[]) => void
	onNext: () => void
	saving: boolean
	onBack?: () => void
	onSkip: () => void
	error: string | null
}

export function FoodStep({
	seats,
	rules,
	own,
	questions,
	onAnswer,
	foodsOf,
	onFoods,
	onNext,
	saving,
	onBack,
	onSkip,
	error,
}: FoodStepProps) {
	// With one person there is nobody else to mean, also when an agent adds somebody in the meantime.
	const [picked, setPicked] = useState(() => (seats.length === 1 && seats[0]?.key) || EVERYONE)
	/** What stands in the field and is not among the foods yet. */
	const [typed, setTyped] = useState<readonly string[]>([])
	const person = personOf(seats, picked)
	const who = person ? picked : EVERYONE
	const name = person?.name ?? EVERYONE
	const rest = useRef<HTMLDivElement>(null)
	const asks = questions.length > 0
	const asked = useRef(asks)
	useEffect(() => {
		// An agent assumed something while Next was being pressed: the button waits, and the focus goes to the
		// question. Not to an answer: a second Enter would be one.
		const { activeElement, body } = document
		const isLost = activeElement === body || activeElement?.matches(":disabled")
		if (asks && !asked.current && isLost) rest.current?.querySelector("fieldset")?.focus()
		asked.current = asks
	}, [asks])
	const nothing =
		typed.length === 0 && [{ rules }, ...seats].every((each) => cannot(each).length === 0)
	return (
		<Frame
			title="Is there anything someone can't eat?"
			onBack={onBack}
			picture={
				<Table seats={seats} rules={rules} chosen={person?.key ?? EVERYONE} onOpen={setPicked} />
			}
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onNext} busy={saving} disabled={asks}>
						{nothing ? "Nothing" : "Next"}
					</MainButton>
					{error ? <QuietButton onClick={onSkip}>Skip for now</QuietButton> : null}
				</>
			}
		>
			<div ref={rest} tabIndex={-1} className="flex flex-col gap-md outline-none">
				<Asks
					questions={questions}
					onAnswer={(question, said) => {
						// The question goes: focus stays with what is left.
						rest.current?.focus({ preventScroll: true })
						onAnswer(question, said)
					}}
				/>
				{seats.length > 1 ? (
					<p aria-live="polite" className="text-row-title text-label-secondary">
						{name}
					</p>
				) : null}
				<FoodChips
					key={who}
					label={`${name} can't eat`}
					foods={foodsOf(who)}
					onFoods={(foods) => onFoods(who, foods)}
					onTyped={setTyped}
				>
					<Rules who={who} own={own} />
				</FoodChips>
			</div>
		</Frame>
	)
}

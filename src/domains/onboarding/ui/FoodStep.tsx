// Buna's own second question, the one it never guesses: what somebody can't eat. It is about everyone
// until one of them is picked.
import { useState } from "react"
import { EVERYONE } from "../rules"
import { FoodChips } from "./FoodChips"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { PeopleRow, type RowPerson } from "./PeopleRow"

export function FoodStep({
	seats,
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
					<MainButton onClick={onNext} disabled={saving}>
						{nothing ? "Nothing" : "Next"}
					</MainButton>
					{error ? <QuietButton onClick={onSkip}>Skip for now</QuietButton> : null}
				</>
			}
		>
			<div className="flex flex-col gap-md">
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

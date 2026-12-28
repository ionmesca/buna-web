// Buna's own first question: who eats here. One sentence, and everyone it names joins the kitchen as
// it is typed.
import { useMemo } from "react"
import { freeAnimal } from "@/design-system/art/people"
import { cn } from "@/design-system/cn"
import { FIELD } from "@/design-system/primitives/input"
import { readPeople } from "../rules"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { PeopleRow, type RowPerson } from "./PeopleRow"

type Me = RowPerson & { picture: string }

/** Everyone the sentence names, with the pictures they will get. `me` is the signed-in person. */
export function seatsFor(text: string, me: Me, foods?: (name: string) => readonly string[]) {
	const taken = [me.picture]
	return readPeople(text).map((person): RowPerson => {
		if (person.you) return { ...me, cantEat: foods?.("You") }
		const picture = freeAnimal(taken)
		taken.push(picture)
		return { key: person.name, name: person.name, picture, cantEat: foods?.(person.name) }
	})
}

export function TableStep({
	text,
	me,
	onText,
	onNext,
	onBack,
	onSkip,
	skipping,
	error,
}: {
	text: string
	me: Me
	onText: (text: string) => void
	onNext: () => void
	onBack: () => void
	onSkip: () => void
	skipping: boolean
	error: string | null
}) {
	const seats = useMemo(() => seatsFor(text, me), [text, me])
	return (
		<Frame
			title="Who eats with you?"
			onBack={onBack}
			picture={
				<div className="flex min-h-56 flex-col justify-center rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl">
					<PeopleRow people={seats} />
				</div>
			}
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onNext}>{seats.length > 1 ? "Next" : "Just me"}</MainButton>
					<QuietButton onClick={onSkip} disabled={skipping}>
						Skip for now
					</QuietButton>
				</>
			}
		>
			<textarea
				value={text}
				onChange={(event) => onText(event.target.value)}
				onKeyDown={(event) => {
					if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
					event.preventDefault()
					onNext()
				}}
				aria-label="Who eats with you?"
				placeholder="Tom and the kids, Noah and Ida"
				rows={2}
				maxLength={300}
				enterKeyHint="next"
				className={cn(FIELD, "resize-none rounded-card py-md")}
			/>
		</Frame>
	)
}

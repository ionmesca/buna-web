// Buna's own first question: who eats here. One sentence, and everyone it names joins the kitchen as
// it is typed.
import { cn } from "@/design-system/cn"
import { FIELD } from "@/design-system/primitives/input"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { PeopleRow, type RowPerson } from "./PeopleRow"

export function TableStep({
	text,
	seats,
	onText,
	onNext,
	onBack,
	onSkip,
	skipping,
	error,
}: {
	text: string
	/** Everyone the sentence names, the signed-in person first. */
	seats: readonly RowPerson[]
	onText: (text: string) => void
	onNext: () => void
	onBack: () => void
	onSkip: () => void
	skipping: boolean
	error: string | null
}) {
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
					<MainButton onClick={onNext}>
						{seats.length > 1 || text.trim() ? "Next" : "Just me"}
					</MainButton>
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

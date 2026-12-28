// Buna's own first question: who eats here. One sentence, and everyone it names joins the table as it is
// typed. Whoever sits there is tapped to put their name right, or to leave.
import { useRef, useState } from "react"
import { cn } from "@/design-system/cn"
import { FIELD } from "@/design-system/primitives/input"
import { YOU } from "../table"
import { Failure, Frame, MainButton, QuietButton } from "./Frame"
import { NameSheet } from "./NameSheet"
import { PeopleRow, type RowPerson } from "./PeopleRow"

interface TableStepProps {
	text: string
	/** Everyone at the table, the signed-in person first, and those the sentence names last. */
	seats: readonly RowPerson[]
	onText: (text: string) => void
	onName: (key: string, name: string) => void
	onRemove: (key: string) => void
	onNext: () => void
	/** What was said before is on its way. */
	saving: boolean
	onBack: () => void
	onSkip: () => void
	skipping: boolean
	error: string | null
}

/** The table, and the sheet of whoever is tapped. */
function Seats({
	seats,
	onName,
	onRemove,
	saving,
}: Pick<TableStepProps, "seats" | "onName" | "onRemove" | "saving">) {
	const [open, setOpen] = useState<string>()
	const person = seats.find((seat) => seat.key === open)
	return (
		<>
			<div
				inert={saving}
				className="flex min-h-56 flex-col justify-center rounded-panel bg-surface p-lg split:min-h-[27rem] split:p-xxl"
			>
				<PeopleRow people={seats} onOpen={setOpen} />
			</div>
			{person ? (
				<NameSheet
					key={person.key}
					person={person}
					people={seats}
					onName={(name) => onName(person.key, name)}
					onRemove={person.key === YOU ? undefined : () => onRemove(person.key)}
					onClose={() => setOpen(undefined)}
				/>
			) : null}
		</>
	)
}

export function TableStep({
	text,
	seats,
	onText,
	onName,
	onRemove,
	onNext,
	saving,
	onBack,
	onSkip,
	skipping,
	error,
}: TableStepProps) {
	const field = useRef<HTMLTextAreaElement>(null)
	return (
		<Frame
			title="Who eats with you?"
			onBack={onBack}
			picture={
				<Seats
					seats={seats}
					onName={onName}
					onRemove={(key) => {
						onRemove(key)
						field.current?.focus()
					}}
					saving={saving}
				/>
			}
			footer={
				<>
					<Failure>{error}</Failure>
					<MainButton onClick={onNext} busy={saving}>
						{seats.length > 1 || text.trim() ? "Next" : "Just me"}
					</MainButton>
					<QuietButton onClick={onSkip} disabled={skipping}>
						Skip for now
					</QuietButton>
				</>
			}
		>
			<textarea
				ref={field}
				value={text}
				readOnly={saving}
				onChange={(event) => onText(event.target.value)}
				onKeyDown={(event) => {
					if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return
					event.preventDefault()
					onNext()
				}}
				aria-label="Who eats with you?"
				placeholder={seats.length > 1 && !text ? "Someone else" : "Tom and the kids, Noah and Ida"}
				rows={2}
				maxLength={300}
				enterKeyHint="next"
				className={cn(FIELD, "resize-none rounded-card py-md")}
			/>
		</Frame>
	)
}
